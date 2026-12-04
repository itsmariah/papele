-- =============================================================================
-- Catálogo, estoque e configurações da loja, por papel.
--
-- Usuários (sufixo do UUID 00000000-0000-4000-a000-0000000000NN):
--   01 proprietário A · 02 gerente A · 03 atendente A · 04 cliente
--   06 gerente A INATIVO · 07 developer A · 08 proprietário B
-- Lojas: A = a0000000-…-00000000000a · B = b0000000-…-00000000000b
-- Produtos A: p…01 ativo (estoque 10) · p…02 rascunho · Produto B: p…0b ativo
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
  ('00000000-0000-4000-a000-000000000001', 'dono-a@teste.local', '{"full_name":"Dono A"}'),
  ('00000000-0000-4000-a000-000000000002', 'gerente-a@teste.local', '{"full_name":"Gerente A"}'),
  ('00000000-0000-4000-a000-000000000003', 'atendente-a@teste.local', '{"full_name":"Atendente A"}'),
  ('00000000-0000-4000-a000-000000000004', 'cliente-1@teste.local', '{"full_name":"Cliente 1"}'),
  ('00000000-0000-4000-a000-000000000006', 'inativo-a@teste.local', '{"full_name":"Gerente inativo"}'),
  ('00000000-0000-4000-a000-000000000007', 'dev-a@teste.local', '{"full_name":"Dev A"}'),
  ('00000000-0000-4000-a000-000000000008', 'dono-b@teste.local', '{"full_name":"Dono B"}');

insert into public.store_members (store_id, user_id, role, active) values
  ('a0000000-0000-4000-8000-00000000000a', '00000000-0000-4000-a000-000000000001', 'owner', true),
  ('a0000000-0000-4000-8000-00000000000a', '00000000-0000-4000-a000-000000000002', 'manager', true),
  ('a0000000-0000-4000-8000-00000000000a', '00000000-0000-4000-a000-000000000003', 'operator', true),
  ('a0000000-0000-4000-8000-00000000000a', '00000000-0000-4000-a000-000000000006', 'manager', false),
  ('a0000000-0000-4000-8000-00000000000a', '00000000-0000-4000-a000-000000000007', 'developer', true),
  ('b0000000-0000-4000-8000-00000000000b', '00000000-0000-4000-a000-000000000008', 'owner', true);

insert into public.categories (id, store_id, name, slug, active) values
  ('c0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-00000000000a', 'Cadernos', 'cadernos', true),
  ('c0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-00000000000a', 'Oculta', 'oculta', false);

insert into public.subcategories (id, store_id, category_id, name, slug, active) values
  ('5c000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-00000000000a',
   'c0000000-0000-4000-8000-000000000001', 'Pautado', 'pautado', true),
  ('5c000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-00000000000a',
   'c0000000-0000-4000-8000-000000000001', 'Inativa', 'inativa', false);

insert into public.products (id, store_id, category_id, name, slug, price_cents, stock_quantity, status) values
  ('d0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-00000000000a',
   'c0000000-0000-4000-8000-000000000001', 'Caderno', 'caderno', 1000, 10, 'active'),
  ('d0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-00000000000a',
   'c0000000-0000-4000-8000-000000000001', 'Rascunho', 'rascunho', 500, 3, 'draft'),
  ('d0000000-0000-4000-8000-00000000000b', 'b0000000-0000-4000-8000-00000000000b',
   null, 'Produto B', 'produto-b', 700, 4, 'active');

insert into public.product_images (store_id, product_id, storage_path) values
  ('a0000000-0000-4000-8000-00000000000a', 'd0000000-0000-4000-8000-000000000001',
   'a0000000-0000-4000-8000-00000000000a/d0000000-0000-4000-8000-000000000001/capa.webp'),
  ('a0000000-0000-4000-8000-00000000000a', 'd0000000-0000-4000-8000-000000000002',
   'a0000000-0000-4000-8000-00000000000a/d0000000-0000-4000-8000-000000000002/capa.webp');

insert into public.delivery_zones (store_id, city, neighborhood, fee_cents, active) values
  ('a0000000-0000-4000-8000-00000000000a', 'João Pessoa', 'Centro', 800, true),
  ('a0000000-0000-4000-8000-00000000000a', 'João Pessoa', 'Desativado', 900, false);

-- ===========================================================================
-- Visitante (anon)
-- ===========================================================================
set local role anon;
set local request.jwt.claims to '{"role":"anon"}';

select is((select count(*)::int from public.products where store_id = 'a0000000-0000-4000-8000-00000000000a'), 1,
  'Visitante: vê só o produto ativo');
select is((select count(*)::int from public.categories where store_id = 'a0000000-0000-4000-8000-00000000000a'), 1,
  'Visitante: vê só a categoria ativa');
select is((select count(*)::int from public.subcategories where store_id = 'a0000000-0000-4000-8000-00000000000a'), 1,
  'Visitante: vê só a subcategoria ativa');
select is((select count(*)::int from public.product_images where store_id = 'a0000000-0000-4000-8000-00000000000a'), 1,
  'Visitante: vê só as fotos de produtos ativos');
select is((select count(*)::int from public.delivery_zones where store_id = 'a0000000-0000-4000-8000-00000000000a'), 1,
  'Visitante: vê só os bairros de entrega ativos');
select is((select count(*)::int from public.inventory_movements), 0,
  'Visitante: não vê movimentações de estoque');
select is((select count(*)::int from public.audit_logs), 0,
  'Visitante: não vê a auditoria');

select throws_ok(
  $$ insert into public.products (store_id, name, slug, price_cents)
     values ('a0000000-0000-4000-8000-00000000000a', 'Invasor', 'invasor', 1) $$,
  '42501', null, 'Visitante: não cadastra produto');
select results_eq(
  $$ with u as (update public.products set price_cents = 1 where id = 'd0000000-0000-4000-8000-000000000001' returning 1)
     select count(*)::int from u $$,
  $$ values (0) $$, 'Visitante: não altera preço');
select results_eq(
  $$ with u as (update public.store_settings set address = 'invadido' returning 1) select count(*)::int from u $$,
  $$ values (0) $$, 'Visitante: não altera as configurações da loja');
select throws_ok(
  $$ select public.adjust_stock('d0000000-0000-4000-8000-000000000001', 5, null) $$,
  '42501', null, 'Visitante: não executa adjust_stock');

-- ===========================================================================
-- Cliente (sem vínculo com a loja)
-- ===========================================================================
set local role authenticated;
set local request.jwt.claims to '{"sub":"00000000-0000-4000-a000-000000000004","role":"authenticated"}';

select is((select count(*)::int from public.products where store_id = 'a0000000-0000-4000-8000-00000000000a'), 1,
  'Cliente: vê só o produto ativo');
select throws_ok(
  $$ insert into public.categories (store_id, name, slug) values ('a0000000-0000-4000-8000-00000000000a', 'X', 'x') $$,
  '42501', null, 'Cliente: não cria categoria');
select results_eq(
  $$ with d as (delete from public.products where id = 'd0000000-0000-4000-8000-000000000001' returning 1)
     select count(*)::int from d $$,
  $$ values (0) $$, 'Cliente: não remove produto');
select results_eq(
  $$ with u as (update public.stores set name = 'Invadida' returning 1) select count(*)::int from u $$,
  $$ values (0) $$, 'Cliente: não renomeia a loja');
select throws_ok(
  $$ select public.adjust_stock('d0000000-0000-4000-8000-000000000001', 5, null) $$,
  '42501', 'forbidden', 'Cliente: adjust_stock é negado');

-- ===========================================================================
-- Atendente (operator): vê tudo da loja, não escreve no catálogo
-- ===========================================================================
set local request.jwt.claims to '{"sub":"00000000-0000-4000-a000-000000000003","role":"authenticated"}';

select is((select count(*)::int from public.products where store_id = 'a0000000-0000-4000-8000-00000000000a'), 2,
  'Atendente: vê produtos ativos e rascunhos');
select is((select count(*)::int from public.categories where store_id = 'a0000000-0000-4000-8000-00000000000a'), 2,
  'Atendente: vê categorias ocultas');
select is((select count(*)::int from public.inventory_movements where store_id = 'a0000000-0000-4000-8000-00000000000a'), 2,
  'Atendente: vê as movimentações de estoque da loja');
select is((select count(*)::int from public.inventory_movements where store_id = 'b0000000-0000-4000-8000-00000000000b'), 0,
  'Atendente: não vê movimentações de outra loja');
select throws_ok(
  $$ insert into public.products (store_id, name, slug, price_cents)
     values ('a0000000-0000-4000-8000-00000000000a', 'Novo', 'novo', 100) $$,
  '42501', null, 'Atendente: não cadastra produto');
select results_eq(
  $$ with u as (update public.products set price_cents = 1 where id = 'd0000000-0000-4000-8000-000000000001' returning 1)
     select count(*)::int from u $$,
  $$ values (0) $$, 'Atendente: não altera preço');
select results_eq(
  $$ with d as (delete from public.categories where id = 'c0000000-0000-4000-8000-000000000002' returning 1)
     select count(*)::int from d $$,
  $$ values (0) $$, 'Atendente: não remove categoria');
select throws_ok(
  $$ select public.adjust_stock('d0000000-0000-4000-8000-000000000001', 5, null) $$,
  '42501', 'forbidden', 'Atendente: adjust_stock é negado');
select throws_ok(
  $$ select public.set_product_subcategories('d0000000-0000-4000-8000-000000000001',
       array['5c000000-0000-4000-8000-000000000001']::uuid[]) $$,
  '42501', 'forbidden', 'Atendente: não altera subcategorias do produto');
select results_eq(
  $$ with u as (update public.store_settings set address = 'outro'
                where store_id = 'a0000000-0000-4000-8000-00000000000a' returning 1)
     select count(*)::int from u $$,
  $$ values (0) $$, 'Atendente: não altera o endereço da loja');

-- ===========================================================================
-- Gerente (manager): escreve no catálogo e ajusta estoque, só da própria loja
-- ===========================================================================
set local request.jwt.claims to '{"sub":"00000000-0000-4000-a000-000000000002","role":"authenticated"}';

select lives_ok(
  $$ insert into public.categories (store_id, name, slug) values ('a0000000-0000-4000-8000-00000000000a', 'Canetas', 'canetas') $$,
  'Gerente: cria categoria');
select results_eq(
  $$ with u as (update public.products set price_cents = 1200 where id = 'd0000000-0000-4000-8000-000000000001' returning 1)
     select count(*)::int from u $$,
  $$ values (1) $$, 'Gerente: altera preço');
select throws_ok(
  $$ update public.products set stock_quantity = 99 where id = 'd0000000-0000-4000-8000-000000000001' $$,
  '42501', 'stock_change_requires_function', 'Gerente: não muda o estoque direto na tabela');
select is(public.adjust_stock('d0000000-0000-4000-8000-000000000001', 5, 'entrada'), 15,
  'Gerente: ajusta estoque pela função');
select lives_ok(
  $$ select public.set_product_subcategories('d0000000-0000-4000-8000-000000000001',
       array['5c000000-0000-4000-8000-000000000001']::uuid[]) $$,
  'Gerente: altera subcategorias do produto');
select results_eq(
  $$ with u as (update public.store_settings set address = 'outro'
                where store_id = 'a0000000-0000-4000-8000-00000000000a' returning 1)
     select count(*)::int from u $$,
  $$ values (0) $$, 'Gerente: não altera o endereço da loja (só proprietário)');

-- Isolamento entre lojas
select results_eq(
  $$ with u as (update public.products set price_cents = 1 where id = 'd0000000-0000-4000-8000-00000000000b' returning 1)
     select count(*)::int from u $$,
  $$ values (0) $$, 'Gerente A: não altera produto da loja B');
select throws_ok(
  $$ insert into public.products (store_id, name, slug, price_cents)
     values ('b0000000-0000-4000-8000-00000000000b', 'Intruso', 'intruso', 100) $$,
  '42501', null, 'Gerente A: não cadastra produto na loja B');
select throws_ok(
  $$ select public.adjust_stock('d0000000-0000-4000-8000-00000000000b', 5, null) $$,
  '42501', 'forbidden', 'Gerente A: não ajusta estoque da loja B');

-- ===========================================================================
-- Gerente inativo: perde todo acesso da equipe
-- ===========================================================================
set local request.jwt.claims to '{"sub":"00000000-0000-4000-a000-000000000006","role":"authenticated"}';

select is((select count(*)::int from public.products where store_id = 'a0000000-0000-4000-8000-00000000000a'), 1,
  'Gerente inativo: vê só o que o público vê');
select results_eq(
  $$ with u as (update public.products set price_cents = 1 where id = 'd0000000-0000-4000-8000-000000000001' returning 1)
     select count(*)::int from u $$,
  $$ values (0) $$, 'Gerente inativo: não altera preço');
select throws_ok(
  $$ select public.adjust_stock('d0000000-0000-4000-8000-000000000001', 1, null) $$,
  '42501', 'forbidden', 'Gerente inativo: adjust_stock é negado');

-- ===========================================================================
-- Proprietário e developer: alteram as configurações da loja
-- ===========================================================================
set local request.jwt.claims to '{"sub":"00000000-0000-4000-a000-000000000001","role":"authenticated"}';
select results_eq(
  $$ with u as (update public.store_settings set address = 'Rua Nova, 1'
                where store_id = 'a0000000-0000-4000-8000-00000000000a' returning 1)
     select count(*)::int from u $$,
  $$ values (1) $$, 'Proprietário: altera o endereço da loja');

set local request.jwt.claims to '{"sub":"00000000-0000-4000-a000-000000000007","role":"authenticated"}';
select results_eq(
  $$ with u as (update public.store_settings set address = 'Rua Nova, 2'
                where store_id = 'a0000000-0000-4000-8000-00000000000a' returning 1)
     select count(*)::int from u $$,
  $$ values (1) $$, 'Developer: tem nível de proprietário');

set local request.jwt.claims to '{"sub":"00000000-0000-4000-a000-000000000008","role":"authenticated"}';
select results_eq(
  $$ with u as (update public.store_settings set address = 'Invadido'
                where store_id = 'a0000000-0000-4000-8000-00000000000a' returning 1)
     select count(*)::int from u $$,
  $$ values (0) $$, 'Proprietário B: não altera a loja A');

-- ===========================================================================
-- Conferência final (como postgres)
-- ===========================================================================
reset role;
select is((select price_cents from public.products where id = 'd0000000-0000-4000-8000-00000000000b'), 700,
  'Produto da loja B continua intacto');
select is((select stock_quantity from public.products where id = 'd0000000-0000-4000-8000-000000000001'), 15,
  'Estoque só mudou pelo ajuste do gerente');
select is((select address from public.store_settings where store_id = 'a0000000-0000-4000-8000-00000000000a'), 'Rua Nova, 2',
  'Endereço só mudou pelo proprietário/developer');

-- Contato da loja: o banco recusa formatos que quebrariam os links da vitrine.
select lives_ok(
  $$ update public.store_settings
     set whatsapp_number = '5583999998888', phone_number = '8332221234', contact_email = 'contato@papele.com.br',
         instagram_url = 'https://www.instagram.com/papele', business_hours = 'Segunda a sexta: 08:00–18:00'
     where store_id = 'a0000000-0000-4000-8000-00000000000a' $$,
  'Contato da loja: aceita valores válidos');
select throws_ok(
  $$ update public.store_settings set phone_number = '(83) 3222-1234' where store_id = 'a0000000-0000-4000-8000-00000000000a' $$,
  '23514', null, 'Telefone fixo: só dígitos (DDD + número)');
select throws_ok(
  $$ update public.store_settings set contact_email = 'sem-arroba' where store_id = 'a0000000-0000-4000-8000-00000000000a' $$,
  '23514', null, 'E-mail da loja: formato inválido é recusado');
select throws_ok(
  $$ update public.store_settings set instagram_url = 'https://exemplo.com/papele' where store_id = 'a0000000-0000-4000-8000-00000000000a' $$,
  '23514', null, 'Instagram: só link de perfil do instagram.com');
select throws_ok(
  $$ update public.store_settings set business_hours = repeat('x', 301) where store_id = 'a0000000-0000-4000-8000-00000000000a' $$,
  '23514', null, 'Horário: no máximo 300 caracteres');

select * from finish();
rollback;
