-- =============================================================================
-- Pedidos, itens, histórico, reservas e observações internas.
--
-- Usuários (sufixo do UUID 00000000-0000-4000-a000-0000000000NN):
--   02 gerente A · 03 atendente A · 04 cliente 1 · 05 cliente 2 · 06 gerente A INATIVO
-- Lojas: A = a0000000-…-00000000000a · B = b0000000-…-00000000000b
-- Pedidos (número fixo para não consumir a sequência real):
--   f…01 cliente 1 na loja A · f…02 cliente 2 na loja A · f…0b cliente 2 na loja B
-- =============================================================================
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- ---------------------------------------------------------------------------
-- Dados de teste (como postgres: ignora RLS)
-- ---------------------------------------------------------------------------
insert into public.stores (id, slug, name) values
  ('a0000000-0000-4000-8000-00000000000a', 'teste-a', 'Loja A'),
  ('b0000000-0000-4000-8000-00000000000b', 'teste-b', 'Loja B');
insert into public.store_settings (store_id) values
  ('a0000000-0000-4000-8000-00000000000a'),
  ('b0000000-0000-4000-8000-00000000000b')
on conflict (store_id) do nothing;

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-4000-a000-000000000002', 'gerente-a@teste.local', '{"full_name":"Gerente A"}'),
  ('00000000-0000-4000-a000-000000000003', 'atendente-a@teste.local', '{"full_name":"Atendente A"}'),
  ('00000000-0000-4000-a000-000000000004', 'cliente-1@teste.local', '{"full_name":"Cliente 1"}'),
  ('00000000-0000-4000-a000-000000000005', 'cliente-2@teste.local', '{"full_name":"Cliente 2"}'),
  ('00000000-0000-4000-a000-000000000006', 'inativo-a@teste.local', '{"full_name":"Gerente inativo"}');

insert into public.store_members (store_id, user_id, role, active) values
  ('a0000000-0000-4000-8000-00000000000a', '00000000-0000-4000-a000-000000000002', 'manager', true),
  ('a0000000-0000-4000-8000-00000000000a', '00000000-0000-4000-a000-000000000003', 'operator', true),
  ('a0000000-0000-4000-8000-00000000000a', '00000000-0000-4000-a000-000000000006', 'manager', false);

insert into public.products (id, store_id, name, slug, price_cents, stock_quantity, status) values
  ('d0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-00000000000a', 'Caderno', 'caderno', 1000, 10, 'active'),
  ('d0000000-0000-4000-8000-00000000000b', 'b0000000-0000-4000-8000-00000000000b', 'Produto B', 'produto-b', 700, 4, 'active');

insert into public.orders
  (id, number, store_id, user_id, fulfillment, customer_name, customer_phone, customer_email, subtotal_cents, total_cents)
overriding system value
values
  ('f0000000-0000-4000-8000-000000000001', 900001, 'a0000000-0000-4000-8000-00000000000a',
   '00000000-0000-4000-a000-000000000004', 'pickup', 'Cliente 1', '83999990001', 'cliente-1@teste.local', 2000, 2000),
  ('f0000000-0000-4000-8000-000000000002', 900002, 'a0000000-0000-4000-8000-00000000000a',
   '00000000-0000-4000-a000-000000000005', 'pickup', 'Cliente 2', '83999990002', 'cliente-2@teste.local', 1000, 1000),
  ('f0000000-0000-4000-8000-00000000000b', 900003, 'b0000000-0000-4000-8000-00000000000b',
   '00000000-0000-4000-a000-000000000005', 'pickup', 'Cliente 2', '83999990002', 'cliente-2@teste.local', 700, 700);

insert into public.order_items (order_id, product_id, product_name, unit_price_cents, quantity) values
  ('f0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000001', 'Caderno', 1000, 2),
  ('f0000000-0000-4000-8000-000000000002', 'd0000000-0000-4000-8000-000000000001', 'Caderno', 1000, 1),
  ('f0000000-0000-4000-8000-00000000000b', 'd0000000-0000-4000-8000-00000000000b', 'Produto B', 700, 1);

insert into public.order_status_history (order_id, status) values
  ('f0000000-0000-4000-8000-000000000001', 'awaiting_confirmation'),
  ('f0000000-0000-4000-8000-000000000002', 'awaiting_confirmation'),
  ('f0000000-0000-4000-8000-00000000000b', 'awaiting_confirmation');

insert into public.inventory_reservations (store_id, order_id, product_id, quantity, expires_at) values
  ('a0000000-0000-4000-8000-00000000000a', 'f0000000-0000-4000-8000-000000000001',
   'd0000000-0000-4000-8000-000000000001', 2, now() + interval '20 minutes'),
  ('a0000000-0000-4000-8000-00000000000a', 'f0000000-0000-4000-8000-000000000002',
   'd0000000-0000-4000-8000-000000000001', 1, now() + interval '20 minutes');

insert into public.order_internal_notes (order_id, author_id, body) values
  ('f0000000-0000-4000-8000-000000000001', '00000000-0000-4000-a000-000000000003', 'Cliente pediu embrulho');

-- ===========================================================================
-- Visitante
-- ===========================================================================
set local role anon;
set local request.jwt.claims to '{"role":"anon"}';

select is((select count(*)::int from public.orders), 0, 'Visitante: não vê pedidos');
select is((select count(*)::int from public.order_items), 0, 'Visitante: não vê itens de pedido');
select throws_ok(
  $$ select public.create_order('a0000000-0000-4000-8000-00000000000a', '[]'::jsonb, 'pickup', null, null) $$,
  '42501', null, 'Visitante: não executa create_order');

-- ===========================================================================
-- Cliente 1: só o próprio pedido, sem escrever direto nas tabelas
-- ===========================================================================
set local role authenticated;
set local request.jwt.claims to '{"sub":"00000000-0000-4000-a000-000000000004","role":"authenticated"}';

select is((select count(*)::int from public.orders), 1, 'Cliente: vê só o próprio pedido');
select is((select count(*)::int from public.order_items), 1, 'Cliente: vê só os itens do próprio pedido');
select is((select count(*)::int from public.order_status_history), 1, 'Cliente: vê só o histórico do próprio pedido');
select is((select count(*)::int from public.inventory_reservations), 1, 'Cliente: vê só a reserva do próprio pedido');
select is((select count(*)::int from public.order_internal_notes), 0, 'Cliente: não vê observações internas');
select is((select count(*)::int from public.inventory_movements), 0, 'Cliente: não vê movimentações de estoque');

select throws_ok(
  $$ insert into public.orders (store_id, user_id, fulfillment, customer_name, customer_phone, customer_email,
                                subtotal_cents, total_cents)
     values ('a0000000-0000-4000-8000-00000000000a', '00000000-0000-4000-a000-000000000004', 'pickup',
             'Eu', '83999990001', 'cliente-1@teste.local', 0, 0) $$,
  '42501', null, 'Cliente: não cria pedido direto na tabela (só via create_order)');
select throws_ok(
  $$ insert into public.order_items (order_id, product_name, unit_price_cents, quantity)
     values ('f0000000-0000-4000-8000-000000000001', 'Brinde', 0, 1) $$,
  '42501', null, 'Cliente: não adiciona item ao próprio pedido');
select results_eq(
  $$ with u as (update public.orders set total_cents = 0, subtotal_cents = 0
                where id = 'f0000000-0000-4000-8000-000000000001' returning 1)
     select count(*)::int from u $$,
  $$ values (0) $$, 'Cliente: não altera o valor do próprio pedido');
select results_eq(
  $$ with u as (update public.orders set status = 'completed'
                where id = 'f0000000-0000-4000-8000-000000000001' returning 1)
     select count(*)::int from u $$,
  $$ values (0) $$, 'Cliente: não muda o status do próprio pedido');
select results_eq(
  $$ with d as (delete from public.orders where id = 'f0000000-0000-4000-8000-000000000001' returning 1)
     select count(*)::int from d $$,
  $$ values (0) $$, 'Cliente: não apaga o próprio pedido');
select throws_ok(
  $$ select public.confirm_order('f0000000-0000-4000-8000-000000000001') $$,
  '42501', 'forbidden', 'Cliente: não confirma pedido');
select throws_ok(
  $$ select public.cancel_order('f0000000-0000-4000-8000-000000000001', null) $$,
  '42501', 'forbidden', 'Cliente: não cancela pedido pelo painel');
select throws_ok(
  $$ select public.advance_order('f0000000-0000-4000-8000-000000000001', 'preparing', null) $$,
  '42501', 'forbidden', 'Cliente: não avança o status');
select throws_ok(
  $$ insert into public.order_internal_notes (order_id, body)
     values ('f0000000-0000-4000-8000-000000000001', 'Nota do cliente') $$,
  '42501', null, 'Cliente: não escreve observação interna');

-- ===========================================================================
-- Atendente: opera os pedidos da própria loja
-- ===========================================================================
set local request.jwt.claims to '{"sub":"00000000-0000-4000-a000-000000000003","role":"authenticated"}';

select is((select count(*)::int from public.orders where store_id = 'a0000000-0000-4000-8000-00000000000a'), 2,
  'Atendente: vê todos os pedidos da loja');
select is((select count(*)::int from public.orders where id = 'f0000000-0000-4000-8000-00000000000b'), 0,
  'Atendente: não vê pedido de outra loja');
select is((select count(*)::int from public.order_internal_notes), 1, 'Atendente: vê as observações internas');
select lives_ok(
  $$ insert into public.order_internal_notes (order_id, body)
     values ('f0000000-0000-4000-8000-000000000002', 'Ligar antes') $$,
  'Atendente: escreve observação interna (autor = quem está logado)');
select throws_ok(
  $$ insert into public.order_internal_notes (order_id, author_id, body)
     values ('f0000000-0000-4000-8000-000000000002', '00000000-0000-4000-a000-000000000002', 'Assinada por outro') $$,
  '42501', null, 'Atendente: não assina observação em nome de outra pessoa');
select throws_ok(
  $$ insert into public.order_internal_notes (order_id, body)
     values ('f0000000-0000-4000-8000-00000000000b', 'Outra loja') $$,
  '42501', null, 'Atendente: não escreve observação em pedido de outra loja');
select results_eq(
  $$ with d as (delete from public.order_internal_notes returning 1) select count(*)::int from d $$,
  $$ values (0) $$, 'Atendente: não apaga observações (histórico)');
select results_eq(
  $$ with u as (update public.orders set total_cents = 0, subtotal_cents = 0
                where id = 'f0000000-0000-4000-8000-000000000002' returning 1)
     select count(*)::int from u $$,
  $$ values (0) $$, 'Atendente: não altera pedido direto na tabela');

select is(public.confirm_order('f0000000-0000-4000-8000-000000000001'), 'confirmed'::public.order_status,
  'Atendente: confirma pedido da loja');
select is(public.advance_order('f0000000-0000-4000-8000-000000000001', 'preparing', null), 'preparing'::public.order_status,
  'Atendente: avança o status');
select throws_ok(
  $$ select public.confirm_order('f0000000-0000-4000-8000-00000000000b') $$,
  '42501', 'forbidden', 'Atendente: não confirma pedido de outra loja');
select throws_ok(
  $$ select public.cancel_order('f0000000-0000-4000-8000-00000000000b', null) $$,
  '42501', 'forbidden', 'Atendente: não cancela pedido de outra loja');

-- ===========================================================================
-- Gerente inativo: sem acesso aos pedidos
-- ===========================================================================
set local request.jwt.claims to '{"sub":"00000000-0000-4000-a000-000000000006","role":"authenticated"}';

select is((select count(*)::int from public.orders), 0, 'Gerente inativo: não vê pedidos');
select throws_ok(
  $$ select public.cancel_order('f0000000-0000-4000-8000-000000000002', null) $$,
  '42501', 'forbidden', 'Gerente inativo: não cancela pedido');

-- ===========================================================================
-- Conferência final (como postgres)
-- ===========================================================================
reset role;
select is((select total_cents from public.orders where id = 'f0000000-0000-4000-8000-000000000002'), 1000,
  'Valor do pedido 2 continua intacto');
select is((select status from public.orders where id = 'f0000000-0000-4000-8000-00000000000b'), 'awaiting_confirmation'::public.order_status,
  'Pedido da loja B continua aguardando');
select is((select stock_quantity from public.products where id = 'd0000000-0000-4000-8000-000000000001'), 8,
  'Confirmação baixou o estoque físico pelas unidades do pedido');
select is((select status from public.inventory_reservations where order_id = 'f0000000-0000-4000-8000-000000000001'),
  'consumed'::public.reservation_status, 'Confirmação consumiu a reserva do pedido');
select is((select author_id from public.order_internal_notes where body = 'Ligar antes'),
  '00000000-0000-4000-a000-000000000003'::uuid, 'Autor da observação é o atendente logado');

select * from finish();
rollback;
