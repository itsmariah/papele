-- =============================================================================
-- Papelê — Conta do cliente (Fase 4)
-- Endereço criado junto com o cadastro, endereço padrão e favoritos.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Cadastro: o endereço completo é obrigatório (spec §4.1). Como o usuário ainda
-- não tem sessão antes de confirmar o e-mail, o endereço viaja no metadata do
-- signUp e é gravado aqui. As constraints da tabela continuam valendo.
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_addr jsonb := v_meta -> 'address';
begin
  insert into public.profiles (id, full_name, phone)
  values (
    new.id,
    coalesce(v_meta ->> 'full_name', ''),
    nullif(regexp_replace(coalesce(v_meta ->> 'phone', ''), '[^0-9+]', '', 'g'), '')
  );

  if jsonb_typeof(v_addr) = 'object' then
    insert into public.customer_addresses
      (user_id, label, cep, street, number, complement, neighborhood, city, state, reference, is_default)
    values (
      new.id,
      coalesce(nullif(v_addr ->> 'label', ''), 'Casa'),
      regexp_replace(coalesce(v_addr ->> 'cep', ''), '[^0-9]', '', 'g'),
      v_addr ->> 'street',
      v_addr ->> 'number',
      v_addr ->> 'complement',
      v_addr ->> 'neighborhood',
      v_addr ->> 'city',
      upper(v_addr ->> 'state'),
      v_addr ->> 'reference',
      true
    );
  end if;

  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Endereço padrão: troca atômica (o índice único parcial permite só um padrão).
-- security invoker → o RLS de customer_addresses continua valendo.
-- ---------------------------------------------------------------------------
create or replace function public.set_default_address(p_address_id uuid)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  update public.customer_addresses
     set is_default = false
   where user_id = (select auth.uid()) and is_default and id <> p_address_id;

  update public.customer_addresses
     set is_default = true
   where id = p_address_id and user_id = (select auth.uid());

  if not found then
    raise exception 'Endereço não encontrado.';
  end if;
end;
$$;

revoke execute on function public.set_default_address(uuid) from public, anon;
grant execute on function public.set_default_address(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Favoritos (spec §3.1 — somente clientes autenticados)
-- ---------------------------------------------------------------------------
create table public.favorites (
  user_id     uuid not null references auth.users (id) on delete cascade,
  product_id  uuid not null references public.products (id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (user_id, product_id)
);
create index favorites_product_idx on public.favorites (product_id);

alter table public.favorites enable row level security;

create policy "favorites: dono lê" on public.favorites
  for select using (user_id = (select auth.uid()));
create policy "favorites: dono adiciona produto ativo" on public.favorites
  for insert with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.products p where p.id = product_id and p.status = 'active')
  );
create policy "favorites: dono remove" on public.favorites
  for delete using (user_id = (select auth.uid()));
