-- =============================================================================
-- Papelê — Painel: clientes e equipe (Fase 7, parte 3)
-- E-mails ficam em auth.users (fora do alcance do app); estas funções conferem
-- o papel de quem chama antes de devolver ou alterar qualquer coisa.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- staff_customers: clientes da loja com resumo de pedidos (atendente+).
-- p_user_id filtra um cliente só (página de detalhe).
-- ---------------------------------------------------------------------------
create or replace function public.staff_customers(
  p_store_id uuid,
  p_search   text default null,
  p_user_id  uuid default null,
  p_limit    int default 30,
  p_offset   int default 0
)
returns table (
  user_id        uuid,
  full_name      text,
  phone          text,
  email          text,
  created_at     timestamptz,
  orders_count   int,
  spent_cents    bigint,
  last_order_at  timestamptz,
  is_staff       boolean,
  total_count    bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_term text := nullif(trim(coalesce(p_search, '')), '');
begin
  if not public.has_store_role(p_store_id, 'operator') then
    raise exception using errcode = '42501', message = 'forbidden';
  end if;

  return query
  with stats as (
    select o.user_id as uid,
           count(*)::int as orders_count,
           coalesce(sum(o.total_cents) filter (where o.status <> 'cancelled'), 0)::bigint as spent_cents,
           max(o.created_at) as last_order_at
    from public.orders o
    where o.store_id = p_store_id and o.user_id is not null
    group by o.user_id
  ),
  base as (
    select p.id, p.full_name, p.phone, u.email::text as email, p.created_at,
           coalesce(s.orders_count, 0) as orders_count,
           coalesce(s.spent_cents, 0) as spent_cents,
           s.last_order_at,
           exists (select 1 from public.store_members m where m.store_id = p_store_id and m.user_id = p.id and m.active) as is_staff
    from public.profiles p
    join auth.users u on u.id = p.id
    left join stats s on s.uid = p.id
    where (p_user_id is null or p.id = p_user_id)
      and (
        v_term is null
        or public.immutable_unaccent(p.full_name) ilike '%' || public.immutable_unaccent(v_term) || '%'
        or u.email ilike '%' || v_term || '%'
        or coalesce(p.phone, '') like '%' || regexp_replace(v_term, '\D', '', 'g') || '%' and regexp_replace(v_term, '\D', '', 'g') <> ''
      )
  )
  select b.id, b.full_name, b.phone, b.email, b.created_at, b.orders_count, b.spent_cents, b.last_order_at, b.is_staff,
         count(*) over ()
  from base b
  order by b.last_order_at desc nulls last, b.created_at desc
  limit least(greatest(p_limit, 1), 100)
  offset greatest(p_offset, 0);
end;
$$;
revoke execute on function public.staff_customers(uuid, text, uuid, int, int) from public, anon;
grant execute on function public.staff_customers(uuid, text, uuid, int, int) to authenticated;

-- ---------------------------------------------------------------------------
-- Equipe (proprietário). Ninguém altera o próprio vínculo por aqui — evita
-- perder o acesso sem querer; o último proprietário já é protegido por trigger.
-- Todas as mudanças vão para audit_logs.
-- Erros: forbidden, user_not_found, cannot_edit_self, member_not_found, last_owner.
-- ---------------------------------------------------------------------------
create or replace function public.staff_team(p_store_id uuid)
returns table (user_id uuid, full_name text, email text, role public.store_role, active boolean, created_at timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
begin
  if not public.has_store_role(p_store_id, 'owner') then
    raise exception using errcode = '42501', message = 'forbidden';
  end if;
  return query
  select m.user_id, coalesce(p.full_name, ''), u.email::text, m.role, m.active, m.created_at
  from public.store_members m
  join auth.users u on u.id = m.user_id
  left join public.profiles p on p.id = m.user_id
  where m.store_id = p_store_id
  order by m.active desc, public.role_rank(m.role) desc, p.full_name;
end;
$$;
revoke execute on function public.staff_team(uuid) from public, anon;
grant execute on function public.staff_team(uuid) to authenticated;

create or replace function public.save_store_member(
  p_store_id uuid,
  p_email    text,
  p_role     public.store_role,
  p_active   boolean default true
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor  uuid := (select auth.uid());
  v_user   uuid;
  v_before jsonb;
begin
  if not public.has_store_role(p_store_id, 'owner') then
    raise exception using errcode = '42501', message = 'forbidden';
  end if;

  select u.id into v_user from auth.users u where lower(u.email) = lower(trim(p_email));
  if v_user is null then
    raise exception using message = 'user_not_found';
  end if;
  if v_user = v_actor then
    raise exception using message = 'cannot_edit_self';
  end if;

  select jsonb_build_object('role', m.role, 'active', m.active) into v_before
  from public.store_members m where m.store_id = p_store_id and m.user_id = v_user;

  begin
    insert into public.store_members (store_id, user_id, role, active)
    values (p_store_id, v_user, p_role, coalesce(p_active, true))
    on conflict (store_id, user_id) do update set role = excluded.role, active = excluded.active;
  exception when raise_exception then
    -- protect_last_owner()
    raise exception using message = 'last_owner';
  end;

  insert into public.audit_logs (store_id, actor_id, action, entity, entity_id, details)
  values (p_store_id, v_actor, case when v_before is null then 'team.add' else 'team.update' end,
          'store_member', v_user::text,
          jsonb_build_object('before', v_before, 'after', jsonb_build_object('role', p_role, 'active', coalesce(p_active, true))));
  return v_user;
end;
$$;
revoke execute on function public.save_store_member(uuid, text, public.store_role, boolean) from public, anon;
grant execute on function public.save_store_member(uuid, text, public.store_role, boolean) to authenticated;

create or replace function public.remove_store_member(p_store_id uuid, p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := (select auth.uid());
  v_role  public.store_role;
begin
  if not public.has_store_role(p_store_id, 'owner') then
    raise exception using errcode = '42501', message = 'forbidden';
  end if;
  if p_user_id = v_actor then
    raise exception using message = 'cannot_edit_self';
  end if;

  begin
    delete from public.store_members m
    where m.store_id = p_store_id and m.user_id = p_user_id
    returning m.role into v_role;
  exception when raise_exception then
    raise exception using message = 'last_owner';
  end;
  if v_role is null then
    raise exception using message = 'member_not_found';
  end if;

  insert into public.audit_logs (store_id, actor_id, action, entity, entity_id, details)
  values (p_store_id, v_actor, 'team.remove', 'store_member', p_user_id::text, jsonb_build_object('role', v_role));
end;
$$;
revoke execute on function public.remove_store_member(uuid, uuid) from public, anon;
grant execute on function public.remove_store_member(uuid, uuid) to authenticated;
