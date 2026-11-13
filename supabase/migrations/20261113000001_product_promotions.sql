-- =============================================================================
-- Papelê — Promoção por produto (Fase 8, parte 1)
-- Preço promocional com período opcional (início/fim). O preço cobrado é sempre
-- o de public.current_price_cents(), calculado no banco na hora do pedido.
-- Cupons e descontos gerais entram depois (falta decidir a acumulação).
-- =============================================================================

alter table public.products
  add column sale_price_cents int,
  add column sale_starts_at   timestamptz,
  add column sale_ends_at     timestamptz,
  -- Promoção precisa ser MENOR que o preço normal.
  add constraint products_sale_price_check
    check (sale_price_cents is null or (sale_price_cents >= 0 and sale_price_cents < price_cents)),
  add constraint products_sale_period_check
    check (sale_starts_at is null or sale_ends_at is null or sale_ends_at > sale_starts_at),
  -- Período sem preço promocional não faz sentido.
  add constraint products_sale_dates_need_price
    check (sale_price_cents is not null or (sale_starts_at is null and sale_ends_at is null));

-- ---------------------------------------------------------------------------
-- Preço vigente agora. Fonte da verdade do preço cobrado (create_order) e
-- campo calculado no PostgREST (select=current_price_cents).
-- Espelho em TypeScript, só para exibir: src/lib/catalog/pricing.ts.
-- ---------------------------------------------------------------------------
create or replace function public.current_price_cents(p public.products)
returns int
language sql
stable
set search_path = ''
as $$
  select case
    when p.sale_price_cents is not null
     and (p.sale_starts_at is null or p.sale_starts_at <= now())
     and (p.sale_ends_at is null or p.sale_ends_at > now())
    then p.sale_price_cents
    else p.price_cents
  end;
$$;

-- ---------------------------------------------------------------------------
-- create_order: igual à versão da Fase 6 (20261110000003_inventory.sql), mas o
-- subtotal e o snapshot dos itens usam o preço vigente (com promoção).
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
    select p.id, p.name, public.current_price_cents(p) as price_cents, p.stock_quantity, p.status, p.store_id, r.qty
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
  select v_order_id, p.id, p.name, p.sku, public.current_price_cents(p), r.qty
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
