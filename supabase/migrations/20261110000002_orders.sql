-- =============================================================================
-- Papelê — Carrinho e pedidos (Fase 5)
-- Frete por bairro, pedidos com snapshot e criação transacional via função.
-- =============================================================================

create type public.fulfillment_method as enum ('delivery', 'pickup');

-- Fluxo: awaiting_confirmation → confirmed → preparing →
--        ready_for_pickup | out_for_delivery → completed; cancelled antes de completed.
create type public.order_status as enum (
  'awaiting_confirmation',
  'confirmed',
  'preparing',
  'ready_for_pickup',
  'out_for_delivery',
  'completed',
  'cancelled'
);

-- "  Manaíra " e "manaira" viram a mesma chave (bairros digitados de formas diferentes).
create or replace function public.normalize_place(value text)
returns text
language sql
immutable
parallel safe
strict
set search_path = ''
as $$
  select regexp_replace(lower(public.immutable_unaccent(trim(value))), '\s+', ' ', 'g')
$$;

-- ---------------------------------------------------------------------------
-- Zonas de entrega: bairros atendidos e taxa. Fora da lista = sem entrega.
-- Regras extras (frete grátis acima de X etc.) entram na Fase 8.
-- ---------------------------------------------------------------------------
create table public.delivery_zones (
  id                uuid primary key default gen_random_uuid(),
  store_id          uuid not null references public.stores (id) on delete cascade,
  city              text not null check (char_length(trim(city)) > 0),
  neighborhood      text not null check (char_length(trim(neighborhood)) > 0),
  city_key          text generated always as (public.normalize_place(city)) stored,
  neighborhood_key  text generated always as (public.normalize_place(neighborhood)) stored,
  fee_cents         int not null check (fee_cents >= 0),
  active            boolean not null default true,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  unique (store_id, city_key, neighborhood_key)
);
create trigger delivery_zones_updated_at before update on public.delivery_zones
  for each row execute function public.set_updated_at();

alter table public.delivery_zones enable row level security;

create policy "delivery_zones: público vê ativas" on public.delivery_zones
  for select using (active or public.has_store_role(store_id, 'operator'));
create policy "delivery_zones: gerente insere" on public.delivery_zones
  for insert with check (public.has_store_role(store_id, 'manager'));
create policy "delivery_zones: gerente altera" on public.delivery_zones
  for update using (public.has_store_role(store_id, 'manager'))
  with check (public.has_store_role(store_id, 'manager'));
create policy "delivery_zones: gerente remove" on public.delivery_zones
  for delete using (public.has_store_role(store_id, 'manager'));

-- ---------------------------------------------------------------------------
-- Pedidos. Dados do cliente, endereço e itens são SNAPSHOTS: editar o perfil
-- ou o produto depois não altera pedidos antigos.
-- ---------------------------------------------------------------------------
create table public.orders (
  id                  uuid primary key default gen_random_uuid(),
  number              bigint generated always as identity (start with 1001) unique,
  store_id            uuid not null references public.stores (id) on delete restrict,
  user_id             uuid references auth.users (id) on delete set null,
  status              public.order_status not null default 'awaiting_confirmation',
  fulfillment         public.fulfillment_method not null,
  customer_name       text not null,
  customer_phone      text not null,
  customer_email      text not null,
  delivery_address    jsonb,
  delivery_zone_id    uuid references public.delivery_zones (id) on delete set null,
  subtotal_cents      int not null check (subtotal_cents >= 0),
  delivery_fee_cents  int not null default 0 check (delivery_fee_cents >= 0),
  discount_cents      int not null default 0 check (discount_cents >= 0),
  total_cents         int not null check (total_cents >= 0),
  customer_notes      text check (customer_notes is null or char_length(customer_notes) <= 500),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  check (total_cents = subtotal_cents + delivery_fee_cents - discount_cents),
  check ((fulfillment = 'delivery') = (delivery_address is not null))
);
create index orders_store_status_idx on public.orders (store_id, status, created_at desc);
create index orders_user_idx on public.orders (user_id, created_at desc);
create trigger orders_updated_at before update on public.orders
  for each row execute function public.set_updated_at();

create table public.order_items (
  id                uuid primary key default gen_random_uuid(),
  order_id          uuid not null references public.orders (id) on delete cascade,
  product_id        uuid references public.products (id) on delete set null,
  product_name      text not null,
  product_sku       text,
  unit_price_cents  int not null check (unit_price_cents >= 0),
  quantity          int not null check (quantity between 1 and 99),
  line_total_cents  int generated always as (unit_price_cents * quantity) stored
);
create index order_items_order_idx on public.order_items (order_id);
create index order_items_product_idx on public.order_items (product_id);

create table public.order_status_history (
  id          bigint generated always as identity primary key,
  order_id    uuid not null references public.orders (id) on delete cascade,
  status      public.order_status not null,
  changed_by  uuid references auth.users (id) on delete set null,
  note        text,
  created_at  timestamptz not null default now()
);
create index order_status_history_order_idx on public.order_status_history (order_id, created_at);

-- Leitura: o cliente vê os próprios pedidos; a equipe vê os da loja.
-- Escrita: nenhuma política — só pelas funções abaixo (security definer).
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.order_status_history enable row level security;

create policy "orders: dono ou equipe lê" on public.orders
  for select using (user_id = (select auth.uid()) or public.has_store_role(store_id, 'operator'));

create policy "order_items: quem vê o pedido lê" on public.order_items
  for select using (exists (
    select 1 from public.orders o
    where o.id = order_id
      and (o.user_id = (select auth.uid()) or public.has_store_role(o.store_id, 'operator'))
  ));

create policy "order_status_history: quem vê o pedido lê" on public.order_status_history
  for select using (exists (
    select 1 from public.orders o
    where o.id = order_id
      and (o.user_id = (select auth.uid()) or public.has_store_role(o.store_id, 'operator'))
  ));

-- ---------------------------------------------------------------------------
-- create_order: cria o pedido em uma transação, recalculando tudo no servidor.
-- p_items: [{"product_id": "<uuid>", "quantity": 2}, ...]
-- Erros (campo message) tratados no app: not_authenticated, store_not_found,
-- empty_cart, too_many_items, invalid_items, notes_too_long, missing_contact,
-- address_not_found, delivery_unavailable, product_unavailable (detail = nome),
-- out_of_stock (detail = nome, hint = quantidade disponível).
-- Fase 6: inserir a reserva de estoque aqui, na mesma transação.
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
  v_user      uuid := (select auth.uid());
  v_name      text;
  v_phone     text;
  v_email     text;
  v_address   public.customer_addresses%rowtype;
  v_zone_id   uuid;
  v_fee       int := 0;
  v_subtotal  int := 0;
  v_expected  int;
  v_found     int := 0;
  v_notes     text := nullif(trim(coalesce(p_notes, '')), '');
  v_item      record;
  v_order_id  uuid;
  v_number    bigint;
begin
  if v_user is null then
    raise exception using errcode = '42501', message = 'not_authenticated';
  end if;
  if not exists (select 1 from public.stores s where s.id = p_store_id) then
    raise exception using message = 'store_not_found';
  end if;

  -- Itens: array de 1 a 50 objetos {product_id: uuid, quantity: inteiro 1..99}.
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

  -- Contato do cliente (snapshot).
  select p.full_name, p.phone into v_name, v_phone from public.profiles p where p.id = v_user;
  select u.email into v_email from auth.users u where u.id = v_user;
  if coalesce(trim(v_name), '') = '' or coalesce(v_phone, '') = '' or v_email is null then
    raise exception using message = 'missing_contact';
  end if;

  -- Entrega: endereço do próprio cliente, num bairro atendido.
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

  -- Trava os produtos (ordem fixa evita deadlock) e confere preço/estoque atuais.
  select count(distinct lower(e ->> 'product_id')) into v_expected from jsonb_array_elements(p_items) e;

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
    -- Fase 6: descontar as reservas ativas de outros pedidos.
    if v_item.stock_quantity < v_item.qty then
      raise exception using message = 'out_of_stock', detail = v_item.name, hint = v_item.stock_quantity::text;
    end if;
    v_subtotal := v_subtotal + v_item.price_cents * v_item.qty;
  end loop;

  if v_found <> v_expected then
    raise exception using message = 'product_unavailable';
  end if;

  insert into public.orders (
    store_id, user_id, fulfillment, customer_name, customer_phone, customer_email,
    delivery_address, delivery_zone_id, subtotal_cents, delivery_fee_cents, total_cents, customer_notes
  ) values (
    p_store_id, v_user, p_fulfillment, trim(v_name), v_phone, v_email,
    case when p_fulfillment = 'delivery' then jsonb_build_object(
      'label', v_address.label, 'cep', v_address.cep, 'street', v_address.street,
      'number', v_address.number, 'complement', v_address.complement,
      'neighborhood', v_address.neighborhood, 'city', v_address.city,
      'state', v_address.state, 'reference', v_address.reference
    ) end,
    v_zone_id, v_subtotal, v_fee, v_subtotal + v_fee, v_notes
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

  insert into public.order_status_history (order_id, status, changed_by)
  values (v_order_id, 'awaiting_confirmation', v_user);

  return query select v_order_id, v_number;
end;
$$;

revoke execute on function public.create_order(uuid, jsonb, public.fulfillment_method, uuid, text) from public, anon;
grant execute on function public.create_order(uuid, jsonb, public.fulfillment_method, uuid, text) to authenticated;
