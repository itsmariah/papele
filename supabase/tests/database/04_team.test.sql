-- =============================================================================
-- Equipe e papéis: sem auto-elevação, gestão só pelo proprietário, último
-- proprietário protegido, auditoria e consultas do painel.
--
-- Usuários (sufixo do UUID 00000000-0000-4000-a000-0000000000NN):
--   01 proprietário A · 02 gerente A · 03 atendente A · 04 cliente
--   07 developer A · 08 proprietário B
-- Lojas: A = a0000000-…-00000000000a · B = b0000000-…-00000000000b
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

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-4000-a000-000000000001', 'dono-a@teste.local', '{"full_name":"Dono A"}'),
  ('00000000-0000-4000-a000-000000000002', 'gerente-a@teste.local', '{"full_name":"Gerente A"}'),
  ('00000000-0000-4000-a000-000000000003', 'atendente-a@teste.local', '{"full_name":"Atendente A"}'),
  ('00000000-0000-4000-a000-000000000004', 'cliente-1@teste.local', '{"full_name":"Cliente 1"}'),
  ('00000000-0000-4000-a000-000000000007', 'dev-a@teste.local', '{"full_name":"Dev A"}'),
  ('00000000-0000-4000-a000-000000000008', 'dono-b@teste.local', '{"full_name":"Dono B"}');

insert into public.store_members (store_id, user_id, role) values
  ('a0000000-0000-4000-8000-00000000000a', '00000000-0000-4000-a000-000000000001', 'owner'),
  ('a0000000-0000-4000-8000-00000000000a', '00000000-0000-4000-a000-000000000002', 'manager'),
  ('a0000000-0000-4000-8000-00000000000a', '00000000-0000-4000-a000-000000000003', 'operator'),
  ('a0000000-0000-4000-8000-00000000000a', '00000000-0000-4000-a000-000000000007', 'developer'),
  ('b0000000-0000-4000-8000-00000000000b', '00000000-0000-4000-a000-000000000008', 'owner');

insert into public.audit_logs (store_id, actor_id, action, entity) values
  ('a0000000-0000-4000-8000-00000000000a', '00000000-0000-4000-a000-000000000001', 'teste', 'store');

-- ===========================================================================
-- Visitante
-- ===========================================================================
set local role anon;
set local request.jwt.claims to '{"role":"anon"}';

select is((select count(*)::int from public.store_members), 0, 'Visitante: não vê a equipe');
select throws_ok(
  $$ select * from public.staff_customers('a0000000-0000-4000-8000-00000000000a') $$,
  '42501', null, 'Visitante: não executa staff_customers');

-- ===========================================================================
-- Cliente: não se promove
-- ===========================================================================
set local role authenticated;
set local request.jwt.claims to '{"sub":"00000000-0000-4000-a000-000000000004","role":"authenticated"}';

select is((select count(*)::int from public.store_members), 0, 'Cliente: não vê a equipe');
select throws_ok(
  $$ insert into public.store_members (store_id, user_id, role)
     values ('a0000000-0000-4000-8000-00000000000a', '00000000-0000-4000-a000-000000000004', 'owner') $$,
  '42501', null, 'Cliente: não se torna proprietário');
select throws_ok(
  $$ select * from public.staff_customers('a0000000-0000-4000-8000-00000000000a') $$,
  '42501', 'forbidden', 'Cliente: não lista clientes da loja');
select throws_ok(
  $$ select public.save_store_member('a0000000-0000-4000-8000-00000000000a', 'cliente-1@teste.local', 'owner', true) $$,
  '42501', 'forbidden', 'Cliente: save_store_member é negado');

-- ===========================================================================
-- Atendente e gerente: veem só o próprio vínculo e não mexem em papéis
-- ===========================================================================
set local request.jwt.claims to '{"sub":"00000000-0000-4000-a000-000000000003","role":"authenticated"}';

select is((select count(*)::int from public.store_members), 1, 'Atendente: vê só o próprio vínculo');
select results_eq(
  $$ with u as (update public.store_members set role = 'owner'
                where user_id = '00000000-0000-4000-a000-000000000003' returning 1)
     select count(*)::int from u $$,
  $$ values (0) $$, 'Atendente: não se promove');
select lives_ok(
  $$ select * from public.staff_customers('a0000000-0000-4000-8000-00000000000a') $$,
  'Atendente: lista os clientes da loja');
select is((select count(*)::int from public.audit_logs), 0, 'Atendente: não vê a auditoria');

set local request.jwt.claims to '{"sub":"00000000-0000-4000-a000-000000000002","role":"authenticated"}';

select results_eq(
  $$ with u as (update public.store_members set role = 'owner'
                where user_id = '00000000-0000-4000-a000-000000000002' returning 1)
     select count(*)::int from u $$,
  $$ values (0) $$, 'Gerente: não se promove');
select throws_ok(
  $$ insert into public.store_members (store_id, user_id, role)
     values ('a0000000-0000-4000-8000-00000000000a', '00000000-0000-4000-a000-000000000004', 'operator') $$,
  '42501', null, 'Gerente: não adiciona pessoas à equipe');
select results_eq(
  $$ with d as (delete from public.store_members where user_id = '00000000-0000-4000-a000-000000000003' returning 1)
     select count(*)::int from d $$,
  $$ values (0) $$, 'Gerente: não remove pessoas da equipe');
select throws_ok(
  $$ select * from public.staff_team('a0000000-0000-4000-8000-00000000000a') $$,
  '42501', 'forbidden', 'Gerente: não lista a equipe');
select throws_ok(
  $$ select public.save_store_member('a0000000-0000-4000-8000-00000000000a', 'cliente-1@teste.local', 'operator', true) $$,
  '42501', 'forbidden', 'Gerente: save_store_member é negado');
select throws_ok(
  $$ select public.remove_store_member('a0000000-0000-4000-8000-00000000000a', '00000000-0000-4000-a000-000000000003') $$,
  '42501', 'forbidden', 'Gerente: remove_store_member é negado');
select is((select count(*)::int from public.audit_logs), 0, 'Gerente: não vê a auditoria');

-- ===========================================================================
-- Proprietário: gerencia a equipe da própria loja
-- ===========================================================================
set local request.jwt.claims to '{"sub":"00000000-0000-4000-a000-000000000001","role":"authenticated"}';

select is((select count(*)::int from public.staff_team('a0000000-0000-4000-8000-00000000000a')), 4,
  'Proprietário: lista a equipe');
select lives_ok(
  $$ select public.save_store_member('a0000000-0000-4000-8000-00000000000a', 'cliente-1@teste.local', 'operator', true) $$,
  'Proprietário: adiciona atendente');
select throws_ok(
  $$ select public.save_store_member('a0000000-0000-4000-8000-00000000000a', 'dono-a@teste.local', 'manager', true) $$,
  'P0001', 'cannot_edit_self', 'Proprietário: não altera o próprio acesso');
select throws_ok(
  $$ select public.remove_store_member('a0000000-0000-4000-8000-00000000000a', '00000000-0000-4000-a000-000000000001') $$,
  'P0001', 'cannot_edit_self', 'Proprietário: não se remove');
select is((select count(*)::int from public.audit_logs where action = 'team.add'), 1,
  'Proprietário: a inclusão ficou na auditoria');
select throws_ok(
  $$ select * from public.staff_team('b0000000-0000-4000-8000-00000000000b') $$,
  '42501', 'forbidden', 'Proprietário A: não lista a equipe da loja B');
select throws_ok(
  $$ select public.save_store_member('b0000000-0000-4000-8000-00000000000b', 'gerente-a@teste.local', 'owner', true) $$,
  '42501', 'forbidden', 'Proprietário A: não mexe na equipe da loja B');

-- O cliente promovido agora tem acesso de atendente.
set local request.jwt.claims to '{"sub":"00000000-0000-4000-a000-000000000004","role":"authenticated"}';
select is((select count(*)::int from public.store_members), 1, 'Novo atendente: vê o próprio vínculo');
select lives_ok(
  $$ select * from public.staff_customers('a0000000-0000-4000-8000-00000000000a') $$,
  'Novo atendente: lista os clientes da loja');

-- ===========================================================================
-- Developer: nível de proprietário, mas não conta como proprietário real
-- ===========================================================================
set local request.jwt.claims to '{"sub":"00000000-0000-4000-a000-000000000007","role":"authenticated"}';

select throws_ok(
  $$ select public.save_store_member('a0000000-0000-4000-8000-00000000000a', 'dono-a@teste.local', 'manager', true) $$,
  'P0001', 'last_owner', 'Developer: não rebaixa o único proprietário');
select throws_ok(
  $$ select public.remove_store_member('a0000000-0000-4000-8000-00000000000a', '00000000-0000-4000-a000-000000000001') $$,
  'P0001', 'last_owner', 'Developer: não remove o único proprietário');
select lives_ok(
  $$ select public.save_store_member('a0000000-0000-4000-8000-00000000000a', 'gerente-a@teste.local', 'operator', true) $$,
  'Developer: altera papel de outra pessoa');

-- ===========================================================================
-- Conferência final (como postgres)
-- ===========================================================================
reset role;
select is(
  (select role from public.store_members
   where store_id = 'a0000000-0000-4000-8000-00000000000a' and user_id = '00000000-0000-4000-a000-000000000001'),
  'owner'::public.store_role, 'Proprietário A continua proprietário');
select is(
  (select count(*)::int from public.store_members where store_id = 'b0000000-0000-4000-8000-00000000000b'), 1,
  'Equipe da loja B continua intacta');
select is(
  (select role from public.store_members
   where store_id = 'a0000000-0000-4000-8000-00000000000a' and user_id = '00000000-0000-4000-a000-000000000003'),
  'operator'::public.store_role, 'Atendente continua atendente');

select * from finish();
rollback;
