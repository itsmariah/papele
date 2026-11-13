-- =============================================================================
-- Estrutura de segurança: protege contra esquecimentos em migrations futuras.
--   * toda tabela de public com RLS habilitado;
--   * toda função security definer com search_path fixo;
--   * o visitante (anon) só executa as funções liberadas de propósito.
-- Roda com `npm run db:test` (Supabase local) e no GitHub Actions.
-- =============================================================================
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

select is_empty(
  $$
    select c.relname::text
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind in ('r', 'p') and not c.relrowsecurity
  $$,
  'Toda tabela do schema public tem RLS habilitado'
);

select is_empty(
  $$
    select p.oid::regprocedure::text
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.prosecdef
      and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) cfg where cfg like 'search_path=%')
  $$,
  'Toda função security definer fixa o search_path'
);

-- has_store_role: usada pelas políticas (devolve false para o visitante).
-- available_stock: disponibilidade exibida na vitrine e no carrinho.
select is_empty(
  $$
    select p.oid::regprocedure::text
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.prosecdef
      and p.prorettype <> 'trigger'::regtype
      and has_function_privilege('anon', p.oid, 'execute')
      and p.proname not in ('has_store_role', 'available_stock')
  $$,
  'Visitante só executa as funções security definer liberadas de propósito'
);

-- Funções internas: nem o usuário logado chama direto.
select ok(
  not has_function_privilege('authenticated', 'public.expire_reservations()', 'execute'),
  'Usuário logado não executa expire_reservations (só o pg_cron)'
);
select ok(
  not has_function_privilege('authenticated', 'public.reserved_quantity(uuid, uuid)', 'execute'),
  'Usuário logado não executa reserved_quantity'
);
select ok(
  not has_function_privilege('authenticated', 'public.refresh_product_subcategory_ids(uuid)', 'execute'),
  'Usuário logado não executa refresh_product_subcategory_ids'
);

select * from finish();
rollback;
