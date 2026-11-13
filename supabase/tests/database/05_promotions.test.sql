-- =============================================================================
-- Promoção por produto: o pedido cobra o preço vigente, calculado no banco.
--
-- Usuários (sufixo do UUID 00000000-0000-4000-a000-0000000000NN): 04 cliente
-- Loja A = a0000000-…-00000000000a · Produtos (preço normal R$ 10,00):
--   p…01 promoção R$ 8,00 sem datas · p…02 começa amanhã (R$ 7,00)
--   p…03 terminou ontem (R$ 6,00)   · p…04 dentro do período (R$ 5,00)
-- Obs.: create_order usa a sequência real de números de pedido — rodar só no
-- banco descartável (local/CI).
-- =============================================================================
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

insert into public.stores (id, slug, name) values
  ('a0000000-0000-4000-8000-00000000000a', 'teste-a', 'Loja A');

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-4000-a000-000000000004', 'cliente-1@teste.local', '{"full_name":"Cliente 1","phone":"83999990001"}');

insert into public.products
  (id, store_id, name, slug, price_cents, stock_quantity, status, sale_price_cents, sale_starts_at, sale_ends_at)
values
  ('d0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-00000000000a', 'Sem datas', 'sem-datas',
   1000, 10, 'active', 800, null, null),
  ('d0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-00000000000a', 'Futura', 'futura',
   1000, 10, 'active', 700, now() + interval '1 day', null),
  ('d0000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-00000000000a', 'Encerrada', 'encerrada',
   1000, 10, 'active', 600, null, now() - interval '1 day'),
  ('d0000000-0000-4000-8000-000000000004', 'a0000000-0000-4000-8000-00000000000a', 'Vigente', 'vigente',
   1000, 10, 'active', 500, now() - interval '1 day', now() + interval '1 day');

-- ---------------------------------------------------------------------------
-- Regras do banco
-- ---------------------------------------------------------------------------
select throws_ok(
  $$ update public.products set sale_price_cents = 1000 where id = 'd0000000-0000-4000-8000-000000000001' $$,
  '23514', null, 'Promoção igual ao preço normal é recusada');
select throws_ok(
  $$ update public.products set price_cents = 700 where id = 'd0000000-0000-4000-8000-000000000001' $$,
  '23514', null, 'Baixar o preço normal abaixo da promoção é recusado');
select throws_ok(
  $$ update public.products set sale_price_cents = null where id = 'd0000000-0000-4000-8000-000000000004' $$,
  '23514', null, 'Datas sem preço promocional são recusadas');
select throws_ok(
  $$ update public.products set sale_ends_at = sale_starts_at - interval '1 hour'
     where id = 'd0000000-0000-4000-8000-000000000004' $$,
  '23514', null, 'Fim antes do início é recusado');

select results_eq(
  $$ select p.slug, public.current_price_cents(p) from public.products p
     where p.store_id = 'a0000000-0000-4000-8000-00000000000a' order by p.slug $$,
  $$ values ('encerrada', 1000), ('futura', 1000), ('sem-datas', 800), ('vigente', 500) $$,
  'current_price_cents aplica a promoção só dentro do período');

-- ---------------------------------------------------------------------------
-- Pedido feito pelo cliente cobra o preço vigente
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims to '{"sub":"00000000-0000-4000-a000-000000000004","role":"authenticated"}';

select lives_ok(
  $$ select public.create_order(
       'a0000000-0000-4000-8000-00000000000a',
       '[{"product_id":"d0000000-0000-4000-8000-000000000001","quantity":2},
         {"product_id":"d0000000-0000-4000-8000-000000000002","quantity":1},
         {"product_id":"d0000000-0000-4000-8000-000000000003","quantity":1},
         {"product_id":"d0000000-0000-4000-8000-000000000004","quantity":1}]'::jsonb,
       'pickup', null, null) $$,
  'Cliente: cria o pedido');

reset role;
select results_eq(
  $$ select i.product_name, i.unit_price_cents from public.order_items i
     join public.orders o on o.id = i.order_id
     where o.user_id = '00000000-0000-4000-a000-000000000004' order by i.product_name $$,
  $$ values ('Encerrada', 1000), ('Futura', 1000), ('Sem datas', 800), ('Vigente', 500) $$,
  'Itens do pedido guardam o preço vigente');
select is(
  (select subtotal_cents from public.orders where user_id = '00000000-0000-4000-a000-000000000004'),
  2 * 800 + 1000 + 1000 + 500,
  'Subtotal soma os preços vigentes');

select * from finish();
rollback;
