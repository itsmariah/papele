-- =============================================================================
-- Papelê — Estoque (Fase 6)
-- Reserva ao criar o pedido, baixa na confirmação, devolução no cancelamento,
-- expiração da reserva e histórico de movimentações. Tudo transacional e idempotente.
--
-- Estoque disponível = stock_quantity − reservas ativas e ainda no prazo.
-- Reserva expirada: o estoque volta a ficar disponível, mas o pedido continua
-- "aguardando confirmação" e a equipe ainda pode confirmar se houver estoque.
-- =============================================================================

create type public.reservation_status as enum ('active', 'consumed', 'released', 'expired');
create type public.inventory_reason as enum ('initial', 'order_confirmed', 'order_cancelled', 'adjustment');

create table public.inventory_reservations (
  id           uuid primary key default gen_random_uuid(),
  store_id     uuid not null references public.stores (id) on delete cascade,
  order_id     uuid not null references public.orders (id) on delete cascade,
  product_id   uuid not null references public.products (id) on delete cascade,
  quantity     int not null check (quantity between 1 and 99),
  status       public.reservation_status not null default 'active',
  expires_at   timestamptz not null,
  created_at   timestamptz not null default now(),
  resolved_at  timestamptz,
  unique (order_id, product_id)
);
-- Soma das reservas ativas por produto (consulta mais frequente).
create index inventory_reservations_active_idx on public.inventory_reservations (product_id, expires_at)
  where status = 'active';

create table public.inventory_movements (
  id              bigint generated always as identity primary key,
  store_id        uuid not null references public.stores (id) on delete cascade,
  product_id      uuid not null references public.products (id) on delete cascade,
  quantity_delta  int not null check (quantity_delta <> 0),
  stock_after     int not null check (stock_after >= 0),
  reason          public.inventory_reason not null,
  order_id        uuid references public.orders (id) on delete set null,
  actor_id        uuid references auth.users (id) on delete set null,
  note            text check (note is null or char_length(note) <= 300),
  created_at      timestamptz not null default now()
);
create index inventory_movements_product_idx on public.inventory_movements (product_id, created_at desc);

-- O cliente vê o prazo da reserva no próprio pedido (sem ler a tabela de reservas).
alter table public.orders add column reserved_until timestamptz;

alter table public.inventory_reservations enable row level security;
alter table public.inventory_movements enable row level security;

-- Somente leitura; escrita só pelas funções abaixo.
create policy "inventory_reservations: dono do pedido ou equipe lê" on public.inventory_reservations
  for select using (
    public.has_store_role(store_id, 'operator')
    or exists (select 1 from public.orders o where o.id = order_id and o.user_id = (select auth.uid()))
  );
create policy "inventory_movements: equipe lê" on public.inventory_movements
  for select using (public.has_store_role(store_id, 'operator'));

-- ---------------------------------------------------------------------------
-- stock_quantity só muda pelas funções de estoque (que registram a movimentação).
-- As funções ligam a flag "papele.inventory_write" só dentro da própria transação.
-- ---------------------------------------------------------------------------
create or replace function public.guard_stock_quantity()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.stock_quantity is distinct from old.stock_quantity
     and coalesce(current_setting('papele.inventory_write', true), '') <> 'on' then
    raise exception using errcode = '42501', message = 'stock_change_requires_function',
      hint = 'Use public.adjust_stock() para alterar o estoque.';
  end if;
  return new;
end;
$$;
create trigger products_guard_stock before update of stock_quantity on public.products
  for each row execute function public.guard_stock_quantity();

-- Estoque inicial do cadastro também entra no histórico.
create or replace function public.log_initial_stock()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.stock_quantity > 0 then
    insert into public.inventory_movements (store_id, product_id, quantity_delta, stock_after, reason, actor_id)
    values (new.store_id, new.id, new.stock_quantity, new.stock_quantity, 'initial', (select auth.uid()));
  end if;
  return new;
end;
$$;
create trigger products_log_initial_stock after insert on public.products
  for each row execute function public.log_initial_stock();

-- Quantidade reservada por outros pedidos (ativas e no prazo).
create or replace function public.reserved_quantity(p_product_id uuid, p_except_order uuid default null)
returns int
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(sum(r.quantity), 0)::int
  from public.inventory_reservations r
  where r.product_id = p_product_id
    and r.status = 'active'
    and r.expires_at > now()
    and (p_except_order is null or r.order_id <> p_except_order)
$$;
revoke execute on function public.reserved_quantity(uuid, uuid) from public, anon, authenticated;

-- Disponível para venda (vitrine/carrinho). Só produtos ativos; no máximo 100 por chamada.
create or replace function public.available_stock(p_product_ids uuid[])
returns table (product_id uuid, available int)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, greatest(p.stock_quantity - public.reserved_quantity(p.id), 0)::int
  from public.products p
  where p.id = any (p_product_ids)
    and p.status = 'active'
    and cardinality(p_product_ids) <= 100
$$;
revoke execute on function public.available_stock(uuid[]) from public;
grant execute on function public.available_stock(uuid[]) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- create_order (substitui a versão da Fase 5): agora reserva o estoque.
-- Novo comportamento de out_of_stock: hint = quantidade DISPONÍVEL (descontadas reservas).
-- ---------------------------------------------------------------------------
create or replace function public.create_order(
  p_store_id    uuid,
  p_items       jsonb,
  p_fulfillment public.fulfillment_method,
  p_address_id  uuid default null,
  p_notes       text default null
)
returns table (new_order_id uuid, new_order_number bigint)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user       uuid := (select auth.uid());
  v_name       text;
  v_phone      text;
  v_email      text;
  v_address    public.customer_addresses%rowtype;
  v_zone_id    uuid;
  v_fee        int := 0;
  v_subtotal   int := 0;
  v_expected   int;
  v_found      int := 0;
  v_available  int;
  v_expires    timestamptz;
  v_notes      text := nullif(trim(coalesce(p_notes, '')), '');
  v_item       record;
  v_order_id   uuid;
  v_number     bigint;
begin
  if v_user is null then
    raise exception using errcode = '42501', message = 'not_authenticated';
  end if;
  if not exists (select 1 from public.stores s where s.id = p_store_id) then
    raise exception using message = 'store_not_found';
  end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception using message = 'empty_cart';
  end if;
  if jsonb_array_length(p_items) > 50 then
    raise exception using message = 'too_many_items';
  end if;
  if exists (
    select 1 from jsonb_array_elements(p_items) e
    where jsonb_typeof(e) <> 'object'
       or coalesce(e ->> 'product_id', '') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
       or jsonb_typeof(e -> 'quantity') <> 'number'
       or (e ->> 'quantity') !~ '^[0-9]{1,2}$'
       or (e ->> 'quantity')::int < 1
  ) then
    raise exception using message = 'invalid_items';
  end if;
  if char_length(v_notes) > 500 then
    raise exception using message = 'notes_too_long';
  end if;

  select p.full_name, p.phone into v_name, v_phone from public.profiles p where p.id = v_user;
  select u.email into v_email from auth.users u where u.id = v_user;
  if coalesce(trim(v_name), '') = '' or coalesce(v_phone, '') = '' or v_email is null then
    raise exception using message = 'missing_contact';
  end if;

  if p_fulfillment = 'delivery' then
    select * into v_address from public.customer_addresses a
    where a.id = p_address_id and a.user_id = v_user;
    if not found then
      raise exception using message = 'address_not_found';
    end if;
    select z.id, z.fee_cents into v_zone_id, v_fee from public.delivery_zones z
    where z.store_id = p_store_id and z.active
      and z.city_key = public.normalize_place(v_address.city)
      and z.neighborhood_key = public.normalize_place(v_address.neighborhood);
    if v_zone_id is null then
      raise exception using message = 'delivery_unavailable', detail = v_address.neighborhood;
    end if;
  end if;

  select count(distinct lower(e ->> 'product_id')) into v_expected from jsonb_array_elements(p_items) e;

  -- Trava os produtos em ordem fixa: pedidos simultâneos do mesmo item esperam
  -- um pelo outro, e a soma de reservas abaixo já enxerga a reserva do anterior.
  for v_item in
    select p.id, p.name, p.price_cents, p.stock_quantity, p.status, p.store_id, r.qty
    from (
      select (e ->> 'product_id')::uuid as product_id, sum((e ->> 'quantity')::int)::int as qty
      from jsonb_array_elements(p_items) e
      group by 1
    ) r
    join public.products p on p.id = r.product_id
    order by p.id
    for update of p
  loop
    v_found := v_found + 1;
    if v_item.store_id <> p_store_id or v_item.status <> 'active' then
      raise exception using message = 'product_unavailable', detail = v_item.name;
    end if;
    if v_item.qty > 99 then
      raise exception using message = 'invalid_items';
    end if;
    v_available := greatest(v_item.stock_quantity - public.reserved_quantity(v_item.id), 0);
    if v_available < v_item.qty then
      raise exception using message = 'out_of_stock', detail = v_item.name, hint = v_available::text;
    end if;
    v_subtotal := v_subtotal + v_item.price_cents * v_item.qty;
  end loop;

  if v_found <> v_expected then
    raise exception using message = 'product_unavailable';
  end if;

  v_expires := now() + make_interval(mins => coalesce(
    (select s.reservation_minutes from public.store_settings s where s.store_id = p_store_id), 20));

  insert into public.orders (
    store_id, user_id, fulfillment, customer_name, customer_phone, customer_email,
    delivery_address, delivery_zone_id, subtotal_cents, delivery_fee_cents, total_cents,
    customer_notes, reserved_until
  ) values (
    p_store_id, v_user, p_fulfillment, trim(v_name), v_phone, v_email,
    case when p_fulfillment = 'delivery' then jsonb_build_object(
      'label', v_address.label, 'cep', v_address.cep, 'street', v_address.street,
      'number', v_address.number, 'complement', v_address.complement,
      'neighborhood', v_address.neighborhood, 'city', v_address.city,
      'state', v_address.state, 'reference', v_address.reference
    ) end,
    v_zone_id, v_subtotal, v_fee, v_subtotal + v_fee, v_notes, v_expires
  )
  returning id, number into v_order_id, v_number;

  insert into public.order_items (order_id, product_id, product_name, product_sku, unit_price_cents, quantity)
  select v_order_id, p.id, p.name, p.sku, p.price_cents, r.qty
  from (
    select (e ->> 'product_id')::uuid as product_id, sum((e ->> 'quantity')::int)::int as qty
    from jsonb_array_elements(p_items) e
    group by 1
  ) r
  join public.products p on p.id = r.product_id;

  insert into public.inventory_reservations (store_id, order_id, product_id, quantity, expires_at)
  select p_store_id, v_order_id, i.product_id, i.quantity, v_expires
  from public.order_items i
  where i.order_id = v_order_id;

  insert into public.order_status_history (order_id, status, changed_by)
  values (v_order_id, 'awaiting_confirmation', v_user);

  return query select v_order_id, v_number;
end;
$$;

revoke execute on function public.create_order(uuid, jsonb, public.fulfillment_method, uuid, text) from public, anon;
grant execute on function public.create_order(uuid, jsonb, public.fulfillment_method, uuid, text) to authenticated;

-- ---------------------------------------------------------------------------
-- confirm_order: a equipe confirma → baixa o estoque e consome a reserva.
-- Idempotente: confirmar de novo um pedido já confirmado (ou adiante) não faz nada.
-- Se a reserva expirou, confirma mesmo assim desde que haja estoque disponível.
-- Erros: order_not_found, forbidden, invalid_transition, out_of_stock (detail/hint).
-- ---------------------------------------------------------------------------
create or replace function public.confirm_order(p_order_id uuid)
returns public.order_status
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user       uuid := (select auth.uid());
  v_order      public.orders%rowtype;
  v_item       record;
  v_available  int;
begin
  select * into v_order from public.orders o where o.id = p_order_id for update;
  if not found then
    raise exception using message = 'order_not_found';
  end if;
  if not public.has_store_role(v_order.store_id, 'operator') then
    raise exception using errcode = '42501', message = 'forbidden';
  end if;
  if v_order.status = 'cancelled' then
    raise exception using message = 'invalid_transition';
  end if;
  if v_order.status <> 'awaiting_confirmation' then
    return v_order.status;
  end if;

  perform set_config('papele.inventory_write', 'on', true);

  for v_item in
    select p.id, p.name, p.stock_quantity, i.qty
    from (
      select oi.product_id, sum(oi.quantity)::int as qty
      from public.order_items oi
      where oi.order_id = p_order_id and oi.product_id is not null
      group by 1
    ) i
    join public.products p on p.id = i.product_id
    order by p.id
    for update of p
  loop
    -- A reserva deste pedido não conta contra ele mesmo.
    v_available := greatest(v_item.stock_quantity - public.reserved_quantity(v_item.id, p_order_id), 0);
    if v_available < v_item.qty then
      raise exception using message = 'out_of_stock', detail = v_item.name, hint = v_available::text;
    end if;
    update public.products set stock_quantity = stock_quantity - v_item.qty where id = v_item.id;
    insert into public.inventory_movements (store_id, product_id, quantity_delta, stock_after, reason, order_id, actor_id)
    values (v_order.store_id, v_item.id, -v_item.qty, v_item.stock_quantity - v_item.qty, 'order_confirmed', p_order_id, v_user);
  end loop;

  update public.inventory_reservations
  set status = 'consumed', resolved_at = now()
  where order_id = p_order_id and status in ('active', 'expired');

  update public.orders set status = 'confirmed' where id = p_order_id;
  insert into public.order_status_history (order_id, status, changed_by)
  values (p_order_id, 'confirmed', v_user);

  return 'confirmed';
end;
$$;
revoke execute on function public.confirm_order(uuid) from public, anon;
grant execute on function public.confirm_order(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- cancel_order: a equipe cancela. Antes da confirmação libera a reserva;
-- depois dela devolve as unidades ao estoque. Idempotente.
-- Erros: order_not_found, forbidden, invalid_transition (pedido concluído).
-- ---------------------------------------------------------------------------
create or replace function public.cancel_order(p_order_id uuid, p_note text default null)
returns public.order_status
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user   uuid := (select auth.uid());
  v_order  public.orders%rowtype;
  v_item   record;
  v_note   text := nullif(trim(coalesce(p_note, '')), '');
begin
  select * into v_order from public.orders o where o.id = p_order_id for update;
  if not found then
    raise exception using message = 'order_not_found';
  end if;
  if not public.has_store_role(v_order.store_id, 'operator') then
    raise exception using errcode = '42501', message = 'forbidden';
  end if;
  if v_order.status = 'cancelled' then
    return 'cancelled';
  end if;
  if v_order.status = 'completed' then
    raise exception using message = 'invalid_transition';
  end if;

  if v_order.status = 'awaiting_confirmation' then
    update public.inventory_reservations
    set status = 'released', resolved_at = now()
    where order_id = p_order_id and status in ('active', 'expired');
  else
    -- Estoque já foi baixado na confirmação: devolve.
    perform set_config('papele.inventory_write', 'on', true);
    for v_item in
      select p.id, p.stock_quantity, i.qty
      from (
        select oi.product_id, sum(oi.quantity)::int as qty
        from public.order_items oi
        where oi.order_id = p_order_id and oi.product_id is not null
        group by 1
      ) i
      join public.products p on p.id = i.product_id
      order by p.id
      for update of p
    loop
      update public.products set stock_quantity = stock_quantity + v_item.qty where id = v_item.id;
      insert into public.inventory_movements (store_id, product_id, quantity_delta, stock_after, reason, order_id, actor_id)
      values (v_order.store_id, v_item.id, v_item.qty, v_item.stock_quantity + v_item.qty, 'order_cancelled', p_order_id, v_user);
    end loop;
  end if;

  update public.orders set status = 'cancelled' where id = p_order_id;
  insert into public.order_status_history (order_id, status, changed_by, note)
  values (p_order_id, 'cancelled', v_user, left(v_note, 300));

  return 'cancelled';
end;
$$;
revoke execute on function public.cancel_order(uuid, text) from public, anon;
grant execute on function public.cancel_order(uuid, text) to authenticated;

-- ---------------------------------------------------------------------------
-- adjust_stock: entrada de mercadoria, perda, contagem (gerente+).
-- Erros: product_not_found, forbidden, invalid_delta, negative_stock.
-- ---------------------------------------------------------------------------
create or replace function public.adjust_stock(p_product_id uuid, p_delta int, p_note text default null)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_product  public.products%rowtype;
  v_new      int;
begin
  select * into v_product from public.products p where p.id = p_product_id for update;
  if not found then
    raise exception using message = 'product_not_found';
  end if;
  if not public.has_store_role(v_product.store_id, 'manager') then
    raise exception using errcode = '42501', message = 'forbidden';
  end if;
  if p_delta is null or p_delta = 0 or abs(p_delta) > 100000 then
    raise exception using message = 'invalid_delta';
  end if;
  v_new := v_product.stock_quantity + p_delta;
  if v_new < 0 then
    raise exception using message = 'negative_stock', hint = v_product.stock_quantity::text;
  end if;

  perform set_config('papele.inventory_write', 'on', true);
  update public.products set stock_quantity = v_new where id = p_product_id;
  insert into public.inventory_movements (store_id, product_id, quantity_delta, stock_after, reason, actor_id, note)
  values (v_product.store_id, p_product_id, p_delta, v_new, 'adjustment', (select auth.uid()),
          left(nullif(trim(coalesce(p_note, '')), ''), 300));
  return v_new;
end;
$$;
revoke execute on function public.adjust_stock(uuid, int, text) from public, anon;
grant execute on function public.adjust_stock(uuid, int, text) to authenticated;

-- ---------------------------------------------------------------------------
-- expire_reservations: marca como expiradas as reservas vencidas. Idempotente.
-- A disponibilidade já ignora reservas vencidas pelo horário; o job só organiza
-- o status. O pedido continua "aguardando confirmação" (decisão da loja).
-- ---------------------------------------------------------------------------
create or replace function public.expire_reservations()
returns int
language sql
security definer
set search_path = ''
as $$
  with expired as (
    update public.inventory_reservations
    set status = 'expired', resolved_at = now()
    where status = 'active' and expires_at <= now()
    returning 1
  )
  select count(*)::int from expired
$$;
revoke execute on function public.expire_reservations() from public, anon, authenticated;

-- Job a cada minuto (pg_cron do Supabase).
create extension if not exists pg_cron with schema pg_catalog;
grant usage on schema cron to postgres;
select cron.schedule('papele-expire-reservations', '* * * * *', 'select public.expire_reservations()');
