-- =============================================================================
-- Dados pessoais do cliente: perfil, endereços e favoritos.
--
-- Usuários (sufixo do UUID 00000000-0000-4000-a000-0000000000NN):
--   03 atendente A · 04 cliente 1 · 05 cliente 2
-- Loja A = a0000000-…-00000000000a · Produtos: p…01 e p…03 ativos · p…02 rascunho
-- Endereços: e…04 do cliente 1 · e…05 do cliente 2
-- =============================================================================
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- ---------------------------------------------------------------------------
-- Dados de teste (como postgres: ignora RLS)
-- ---------------------------------------------------------------------------
insert into public.stores (id, slug, name) values
  ('a0000000-0000-4000-8000-00000000000a', 'teste-a', 'Loja A');

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-4000-a000-000000000003', 'atendente-a@teste.local', '{"full_name":"Atendente A"}'),
  ('00000000-0000-4000-a000-000000000004', 'cliente-1@teste.local', '{"full_name":"Cliente 1"}'),
  ('00000000-0000-4000-a000-000000000005', 'cliente-2@teste.local', '{"full_name":"Cliente 2"}');

insert into public.store_members (store_id, user_id, role) values
  ('a0000000-0000-4000-8000-00000000000a', '00000000-0000-4000-a000-000000000003', 'operator');

insert into public.products (id, store_id, name, slug, price_cents, status) values
  ('d0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-00000000000a', 'Caderno', 'caderno', 1000, 'active'),
  ('d0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-00000000000a', 'Rascunho', 'rascunho', 500, 'draft'),
  ('d0000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-00000000000a', 'Caneta', 'caneta', 300, 'active');

insert into public.customer_addresses
  (id, user_id, cep, street, number, complement, neighborhood, city, state, reference, is_default)
values
  ('e0000000-0000-4000-8000-000000000004', '00000000-0000-4000-a000-000000000004',
   '58000000', 'Rua A', '1', 'Casa', 'Centro', 'João Pessoa', 'PB', 'Perto da praça', true),
  ('e0000000-0000-4000-8000-000000000005', '00000000-0000-4000-a000-000000000005',
   '58000000', 'Rua B', '2', 'Apto 3', 'Centro', 'João Pessoa', 'PB', 'Em frente à escola', true);

insert into public.favorites (user_id, product_id) values
  ('00000000-0000-4000-a000-000000000005', 'd0000000-0000-4000-8000-000000000001');

-- ===========================================================================
-- Visitante
-- ===========================================================================
set local role anon;
set local request.jwt.claims to '{"role":"anon"}';

select is((select count(*)::int from public.profiles), 0, 'Visitante: não vê perfis');
select is((select count(*)::int from public.customer_addresses), 0, 'Visitante: não vê endereços');
select is((select count(*)::int from public.favorites), 0, 'Visitante: não vê favoritos');

-- ===========================================================================
-- Cliente 1
-- ===========================================================================
set local role authenticated;
set local request.jwt.claims to '{"sub":"00000000-0000-4000-a000-000000000004","role":"authenticated"}';

-- Perfil
select is((select count(*)::int from public.profiles), 1, 'Cliente: vê só o próprio perfil');
select results_eq(
  $$ with u as (update public.profiles set full_name = 'Novo nome'
                where id = '00000000-0000-4000-a000-000000000004' returning 1)
     select count(*)::int from u $$,
  $$ values (1) $$, 'Cliente: edita o próprio perfil');
select results_eq(
  $$ with u as (update public.profiles set full_name = 'Invadido'
                where id = '00000000-0000-4000-a000-000000000005' returning 1)
     select count(*)::int from u $$,
  $$ values (0) $$, 'Cliente: não edita o perfil de outro cliente');

-- Endereços
select is((select count(*)::int from public.customer_addresses), 1, 'Cliente: vê só os próprios endereços');
select throws_ok(
  $$ insert into public.customer_addresses
       (user_id, cep, street, number, complement, neighborhood, city, state, reference)
     values ('00000000-0000-4000-a000-000000000005', '58000000', 'Rua X', '9', 'Casa', 'Centro',
             'João Pessoa', 'PB', 'Ref') $$,
  '42501', null, 'Cliente: não cadastra endereço em nome de outro cliente');
select lives_ok(
  $$ insert into public.customer_addresses
       (user_id, cep, street, number, complement, neighborhood, city, state, reference)
     values ('00000000-0000-4000-a000-000000000004', '58000000', 'Rua Y', '10', 'Casa', 'Centro',
             'João Pessoa', 'PB', 'Ref') $$,
  'Cliente: cadastra o próprio endereço');
select results_eq(
  $$ with u as (update public.customer_addresses set street = 'Invadida'
                where id = 'e0000000-0000-4000-8000-000000000005' returning 1)
     select count(*)::int from u $$,
  $$ values (0) $$, 'Cliente: não altera endereço de outro cliente');
select results_eq(
  $$ with u as (update public.customer_addresses set user_id = '00000000-0000-4000-a000-000000000004'
                where id = 'e0000000-0000-4000-8000-000000000005' returning 1)
     select count(*)::int from u $$,
  $$ values (0) $$, 'Cliente: não toma para si o endereço de outro cliente');
select results_eq(
  $$ with d as (delete from public.customer_addresses where id = 'e0000000-0000-4000-8000-000000000005' returning 1)
     select count(*)::int from d $$,
  $$ values (0) $$, 'Cliente: não remove endereço de outro cliente');
select throws_ok(
  $$ select public.set_default_address('e0000000-0000-4000-8000-000000000005') $$,
  'P0001', 'Endereço não encontrado.', 'Cliente: não marca como padrão o endereço de outro cliente');

-- Favoritos
select is((select count(*)::int from public.favorites), 0, 'Cliente: não vê favoritos de outro cliente');
select lives_ok(
  $$ insert into public.favorites (user_id, product_id)
     values ('00000000-0000-4000-a000-000000000004', 'd0000000-0000-4000-8000-000000000001') $$,
  'Cliente: favorita produto ativo');
select throws_ok(
  $$ insert into public.favorites (user_id, product_id)
     values ('00000000-0000-4000-a000-000000000004', 'd0000000-0000-4000-8000-000000000002') $$,
  '42501', null, 'Cliente: não favorita produto em rascunho');
select throws_ok(
  $$ insert into public.favorites (user_id, product_id)
     values ('00000000-0000-4000-a000-000000000005', 'd0000000-0000-4000-8000-000000000003') $$,
  '42501', null, 'Cliente: não adiciona favorito em nome de outro cliente');
select results_eq(
  $$ with d as (delete from public.favorites where user_id = '00000000-0000-4000-a000-000000000005' returning 1)
     select count(*)::int from d $$,
  $$ values (0) $$, 'Cliente: não remove favorito de outro cliente');

-- ===========================================================================
-- Atendente: consulta contato e endereço (entregas), não edita
-- ===========================================================================
set local request.jwt.claims to '{"sub":"00000000-0000-4000-a000-000000000003","role":"authenticated"}';

select is(
  (select count(*)::int from public.profiles where id in
     ('00000000-0000-4000-a000-000000000004', '00000000-0000-4000-a000-000000000005')), 2,
  'Atendente: vê o perfil dos clientes');
select is(
  (select count(*)::int from public.customer_addresses where id = 'e0000000-0000-4000-8000-000000000005'), 1,
  'Atendente: vê o endereço dos clientes');
select results_eq(
  $$ with u as (update public.profiles set full_name = 'Alterado'
                where id = '00000000-0000-4000-a000-000000000005' returning 1)
     select count(*)::int from u $$,
  $$ values (0) $$, 'Atendente: não edita perfil de cliente');
select results_eq(
  $$ with u as (update public.customer_addresses set street = 'Alterada'
                where id = 'e0000000-0000-4000-8000-000000000005' returning 1)
     select count(*)::int from u $$,
  $$ values (0) $$, 'Atendente: não edita endereço de cliente');
select is((select count(*)::int from public.favorites), 0, 'Atendente: não vê favoritos dos clientes');

-- ===========================================================================
-- Conferência final (como postgres)
-- ===========================================================================
reset role;
select is((select full_name from public.profiles where id = '00000000-0000-4000-a000-000000000005'), 'Cliente 2',
  'Perfil do cliente 2 continua intacto');
select is((select street from public.customer_addresses where id = 'e0000000-0000-4000-8000-000000000005'), 'Rua B',
  'Endereço do cliente 2 continua intacto');
select is((select count(*)::int from public.favorites where user_id = '00000000-0000-4000-a000-000000000005'), 1,
  'Favorito do cliente 2 continua lá');

select * from finish();
rollback;
