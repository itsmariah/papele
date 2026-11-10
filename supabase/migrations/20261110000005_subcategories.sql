-- =============================================================================
-- Papelê — Subcategorias
-- Cada categoria tem subcategorias e um produto pode estar em várias delas
-- (ex.: Caderno X = Espiral + 10 matérias + Pautado). Na loja, selecionar várias
-- mostra os produtos que têm TODAS.
-- =============================================================================

create table public.subcategories (
  id           uuid primary key default gen_random_uuid(),
  store_id     uuid not null references public.stores (id) on delete cascade,
  category_id  uuid not null references public.categories (id) on delete cascade,
  name         text not null check (char_length(trim(name)) between 1 and 60),
  slug         text not null check (slug ~ '^[a-z0-9-]+$'),
  position     int not null default 0,
  active       boolean not null default true,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (category_id, slug)
);
create index subcategories_category_idx on public.subcategories (category_id, active, position);
create trigger subcategories_updated_at before update on public.subcategories
  for each row execute function public.set_updated_at();

-- Fonte da verdade do vínculo produto ↔ subcategoria.
create table public.product_subcategories (
  product_id      uuid not null references public.products (id) on delete cascade,
  subcategory_id  uuid not null references public.subcategories (id) on delete cascade,
  primary key (product_id, subcategory_id)
);
create index product_subcategories_sub_idx on public.product_subcategories (subcategory_id);

-- Cópia desnormalizada para filtrar rápido: products.subcategory_ids @> {a,b}.
alter table public.products add column subcategory_ids uuid[] not null default '{}';
create index products_subcategory_ids_idx on public.products using gin (subcategory_ids);

-- ---------------------------------------------------------------------------
-- Integridade: subcategoria da mesma loja da categoria, e só da categoria do produto.
-- ---------------------------------------------------------------------------
create or replace function public.check_subcategory_store()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.categories c where c.id = new.category_id and c.store_id = new.store_id
  ) then
    raise exception 'Categoria pertence a outra loja.';
  end if;
  return new;
end;
$$;
create trigger subcategories_same_store before insert or update on public.subcategories
  for each row execute function public.check_subcategory_store();

create or replace function public.check_product_subcategory()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not exists (
    select 1
    from public.products p
    join public.subcategories s on s.id = new.subcategory_id
    where p.id = new.product_id and p.category_id = s.category_id
  ) then
    raise exception using message = 'subcategory_mismatch',
      hint = 'A subcategoria precisa ser da mesma categoria do produto.';
  end if;
  return new;
end;
$$;
create trigger product_subcategories_check before insert or update on public.product_subcategories
  for each row execute function public.check_product_subcategory();

-- Mantém products.subcategory_ids em dia (só subcategorias ativas contam no filtro).
create or replace function public.refresh_product_subcategory_ids(p_product_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.products p
  set subcategory_ids = coalesce((
    select array_agg(ps.subcategory_id order by ps.subcategory_id)
    from public.product_subcategories ps
    join public.subcategories s on s.id = ps.subcategory_id and s.active
    where ps.product_id = p_product_id
  ), '{}')
  where p.id = p_product_id
$$;
revoke execute on function public.refresh_product_subcategory_ids(uuid) from public, anon, authenticated;

create or replace function public.sync_product_subcategory_ids()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op in ('INSERT', 'UPDATE') then
    perform public.refresh_product_subcategory_ids(new.product_id);
  end if;
  if tg_op in ('DELETE', 'UPDATE') then
    perform public.refresh_product_subcategory_ids(old.product_id);
  end if;
  return null;
end;
$$;
create trigger product_subcategories_sync after insert or update or delete on public.product_subcategories
  for each row execute function public.sync_product_subcategory_ids();

-- Ativar/desativar uma subcategoria atualiza os produtos ligados a ela.
create or replace function public.sync_subcategory_active()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_product uuid;
begin
  if new.active is distinct from old.active then
    for v_product in select ps.product_id from public.product_subcategories ps where ps.subcategory_id = new.id loop
      perform public.refresh_product_subcategory_ids(v_product);
    end loop;
  end if;
  return null;
end;
$$;
create trigger subcategories_sync_active after update of active on public.subcategories
  for each row execute function public.sync_subcategory_active();

-- Produto mudou de categoria: os vínculos antigos deixam de fazer sentido.
create or replace function public.drop_foreign_subcategories()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.category_id is distinct from old.category_id then
    delete from public.product_subcategories ps
    using public.subcategories s
    where ps.product_id = new.id
      and s.id = ps.subcategory_id
      and s.category_id is distinct from new.category_id;
  end if;
  return null;
end;
$$;
create trigger products_drop_foreign_subcategories after update of category_id on public.products
  for each row execute function public.drop_foreign_subcategories();

-- ---------------------------------------------------------------------------
-- RLS: público vê o que é ativo; gerente+ escreve.
-- ---------------------------------------------------------------------------
alter table public.subcategories enable row level security;
alter table public.product_subcategories enable row level security;

create policy "subcategories: público vê ativas" on public.subcategories
  for select using (active or public.has_store_role(store_id, 'operator'));
create policy "subcategories: gerente insere" on public.subcategories
  for insert with check (public.has_store_role(store_id, 'manager'));
create policy "subcategories: gerente altera" on public.subcategories
  for update using (public.has_store_role(store_id, 'manager'))
  with check (public.has_store_role(store_id, 'manager'));
create policy "subcategories: gerente remove" on public.subcategories
  for delete using (public.has_store_role(store_id, 'manager'));

create policy "product_subcategories: público vê de produtos ativos" on public.product_subcategories
  for select using (exists (
    select 1 from public.products p
    where p.id = product_id and (p.status = 'active' or public.has_store_role(p.store_id, 'operator'))
  ));
create policy "product_subcategories: gerente insere" on public.product_subcategories
  for insert with check (exists (
    select 1 from public.products p where p.id = product_id and public.has_store_role(p.store_id, 'manager')
  ));
create policy "product_subcategories: gerente remove" on public.product_subcategories
  for delete using (exists (
    select 1 from public.products p where p.id = product_id and public.has_store_role(p.store_id, 'manager')
  ));
