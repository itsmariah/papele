-- =============================================================================
-- Escala de folgas: equipe ativa lê, só o proprietário monta, só membros da
-- equipe da própria loja entram na escala, e lojas não se enxergam.
--
-- Usuários (sufixo do UUID 00000000-0000-4000-a000-0000000000NN):
--   01 proprietário A · 02 gerente A · 03 atendente A · 04 cliente
--   05 atendente A inativo · 07 developer A · 08 proprietário B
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
  ('00000000-0000-4000-a000-000000000005', 'inativo-a@teste.local', '{"full_name":"Inativo A"}'),
  ('00000000-0000-4000-a000-000000000007', 'dev-a@teste.local', '{"full_name":"Dev A"}'),
  ('00000000-0000-4000-a000-000000000008', 'dono-b@teste.local', '{"full_name":"Dono B"}');

insert into public.store_members (store_id, user_id, role, active) values
  ('a0000000-0000-4000-8000-00000000000a', '00000000-0000-4000-a000-000000000001', 'owner', true),
  ('a0000000-0000-4000-8000-00000000000a', '00000000-0000-4000-a000-000000000002', 'manager', true),
  ('a0000000-0000-4000-8000-00000000000a', '00000000-0000-4000-a000-000000000003', 'operator', true),
  ('a0000000-0000-4000-8000-00000000000a', '00000000-0000-4000-a000-000000000005', 'operator', false),
  ('a0000000-0000-4000-8000-00000000000a', '00000000-0000-4000-a000-000000000007', 'developer', true),
  ('b0000000-0000-4000-8000-00000000000b', '00000000-0000-4000-a000-000000000008', 'owner', true);

insert into public.staff_days_off (store_id, user_id, day) values
  ('a0000000-0000-4000-8000-00000000000a', '00000000-0000-4000-a000-000000000003', '2026-12-07'),
  ('a0000000-0000-4000-8000-00000000000a', '00000000-0000-4000-a000-000000000002', '2026-12-08'),
  ('b0000000-0000-4000-8000-00000000000b', '00000000-0000-4000-a000-000000000008', '2026-12-07');

-- ===========================================================================
-- Visitante e cliente: não veem nem mexem
-- ===========================================================================
set local role anon;
set local request.jwt.claims to '{"role":"anon"}';

select is((select count(*)::int from public.staff_days_off), 0, 'Visitante: não vê a escala');

set local role authenticated;
set local request.jwt.claims to '{"sub":"00000000-0000-4000-a000-000000000004","role":"authenticated"}';

select is((select count(*)::int from public.staff_days_off), 0, 'Cliente: não vê a escala');
select throws_ok(
  $$ insert into public.staff_days_off (store_id, user_id, day)
     values ('a0000000-0000-4000-8000-00000000000a', '00000000-0000-4000-a000-000000000003', '2026-12-09') $$,
  '42501', null, 'Cliente: não inclui folga');

-- ===========================================================================
-- Atendente e gerente: veem a escala da loja, mas não alteram
-- ===========================================================================
set local request.jwt.claims to '{"sub":"00000000-0000-4000-a000-000000000003","role":"authenticated"}';

select is((select count(*)::int from public.staff_days_off), 2, 'Atendente: vê a escala inteira da própria loja');
select throws_ok(
  $$ insert into public.staff_days_off (store_id, user_id, day)
     values ('a0000000-0000-4000-8000-00000000000a', '00000000-0000-4000-a000-000000000003', '2026-12-09') $$,
  '42501', null, 'Atendente: não marca a própria folga');
select results_eq(
  $$ with d as (delete from public.staff_days_off returning 1) select count(*)::int from d $$,
  $$ values (0) $$, 'Atendente: não remove folgas');

set local request.jwt.claims to '{"sub":"00000000-0000-4000-a000-000000000002","role":"authenticated"}';

select is((select count(*)::int from public.staff_days_off), 2, 'Gerente: vê a escala da própria loja');
select throws_ok(
  $$ insert into public.staff_days_off (store_id, user_id, day)
     values ('a0000000-0000-4000-8000-00000000000a', '00000000-0000-4000-a000-000000000003', '2026-12-09') $$,
  '42501', null, 'Gerente: não monta a escala');
select results_eq(
  $$ with d as (delete from public.staff_days_off returning 1) select count(*)::int from d $$,
  $$ values (0) $$, 'Gerente: não remove folgas');

-- Membro inativo perde o acesso à escala.
set local request.jwt.claims to '{"sub":"00000000-0000-4000-a000-000000000005","role":"authenticated"}';
select is((select count(*)::int from public.staff_days_off), 0, 'Membro inativo: não vê a escala');

-- ===========================================================================
-- Proprietário: monta a escala da própria loja
-- ===========================================================================
set local request.jwt.claims to '{"sub":"00000000-0000-4000-a000-000000000001","role":"authenticated"}';

select is((select count(*)::int from public.staff_days_off), 2, 'Proprietário A: não vê a escala da loja B');
select lives_ok(
  $$ insert into public.staff_days_off (store_id, user_id, day)
     values ('a0000000-0000-4000-8000-00000000000a', '00000000-0000-4000-a000-000000000003', '2026-12-09') $$,
  'Proprietário: marca folga de atendente');
select is(
  (select created_by from public.staff_days_off
   where user_id = '00000000-0000-4000-a000-000000000003' and day = '2026-12-09'),
  '00000000-0000-4000-a000-000000000001'::uuid, 'Proprietário: a folga registra quem marcou');
select throws_ok(
  $$ insert into public.staff_days_off (store_id, user_id, day)
     values ('a0000000-0000-4000-8000-00000000000a', '00000000-0000-4000-a000-000000000003', '2026-12-09') $$,
  '23505', null, 'Proprietário: a mesma folga não entra duas vezes');
select throws_ok(
  $$ insert into public.staff_days_off (store_id, user_id, day)
     values ('a0000000-0000-4000-8000-00000000000a', '00000000-0000-4000-a000-000000000004', '2026-12-09') $$,
  '23503', null, 'Proprietário: cliente (fora da equipe) não entra na escala');
select throws_ok(
  $$ insert into public.staff_days_off (store_id, user_id, day)
     values ('b0000000-0000-4000-8000-00000000000b', '00000000-0000-4000-a000-000000000008', '2026-12-09') $$,
  '42501', null, 'Proprietário A: não mexe na escala da loja B');
select results_eq(
  $$ with d as (delete from public.staff_days_off
                where user_id = '00000000-0000-4000-a000-000000000002' returning 1)
     select count(*)::int from d $$,
  $$ values (1) $$, 'Proprietário: remove folga');

-- Developer tem nível de proprietário.
set local request.jwt.claims to '{"sub":"00000000-0000-4000-a000-000000000007","role":"authenticated"}';
select lives_ok(
  $$ insert into public.staff_days_off (store_id, user_id, day)
     values ('a0000000-0000-4000-8000-00000000000a', '00000000-0000-4000-a000-000000000001', '2026-12-10') $$,
  'Developer: monta a escala');

-- ===========================================================================
-- Conferência final (como postgres)
-- ===========================================================================
reset role;
select is(
  (select count(*)::int from public.staff_days_off where store_id = 'b0000000-0000-4000-8000-00000000000b'), 1,
  'Escala da loja B continua intacta');

delete from public.store_members
where store_id = 'a0000000-0000-4000-8000-00000000000a' and user_id = '00000000-0000-4000-a000-000000000003';
select is(
  (select count(*)::int from public.staff_days_off where user_id = '00000000-0000-4000-a000-000000000003'), 0,
  'Quem sai da equipe sai da escala');

select * from finish();
rollback;
