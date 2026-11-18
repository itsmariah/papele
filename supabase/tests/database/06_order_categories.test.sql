-- =============================================================================
-- Categoria no item do pedido: create_order grava o nome e a posição da
-- categoria no momento da compra (usados para agrupar a mensagem do WhatsApp).
--
-- Usuários (sufixo do UUID 00000000-0000-4000-a000-0000000000NN): 04 cliente
-- Loja A = a0000000-…-00000000000a · Categoria c…01 "Cadernos" (posição 2)
-- Produtos: d…01 com categoria · d…02 sem categoria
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

insert into public.categories (id, store_id, name, slug, position) values
  ('c0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-00000000000a', 'Cadernos', 'cadernos', 2);

insert into public.products (id, store_id, category_id, name, slug, price_cents, stock_quantity, status) values
  ('d0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-00000000000a',
   'c0000000-0000-4000-8000-000000000001', 'Caderno 10 matérias', 'caderno-10', 1000, 10, 'active'),
  ('d0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-00000000000a',
   null, 'Sacola de presente', 'sacola', 300, 10, 'active');

set local role authenticated;
set local request.jwt.claims to '{"sub":"00000000-0000-4000-a000-000000000004","role":"authenticated"}';

select lives_ok(
  $$ select public.create_order(
       'a0000000-0000-4000-8000-00000000000a',
       '[{"product_id":"d0000000-0000-4000-8000-000000000001","quantity":1},
         {"product_id":"d0000000-0000-4000-8000-000000000002","quantity":1}]'::jsonb,
       'pickup', null, null) $$,
  'Cliente: cria o pedido');

reset role;
select results_eq(
  $$ select i.product_name, i.category_name, i.category_position from public.order_items i
     join public.orders o on o.id = i.order_id
     where o.user_id = '00000000-0000-4000-a000-000000000004' order by i.product_name $$,
  $$ values ('Caderno 10 matérias'::text, 'Cadernos'::text, 2), ('Sacola de presente', null, null) $$,
  'Itens do pedido guardam a categoria do momento da compra (ou nenhuma)');

-- Renomear a categoria depois não muda o pedido já feito.
update public.categories set name = 'Cadernos e agendas' where id = 'c0000000-0000-4000-8000-000000000001';
select is(
  (select i.category_name from public.order_items i where i.product_id = 'd0000000-0000-4000-8000-000000000001'),
  'Cadernos', 'Pedido mantém o nome da categoria da época');

select * from finish();
rollback;
