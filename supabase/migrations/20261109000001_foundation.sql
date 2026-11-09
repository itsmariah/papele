-- =============================================================================
-- Papelê — Fundação do banco (Fases 1–2 do roadmap)
-- Identidade, papéis da equipe, catálogo, endereços, configurações e auditoria.
-- Pedidos, estoque/reservas, cupons e frete entram em migrations próprias.
--
-- Convenções:
--   * Valores monetários em centavos (integer) — nunca float.
--   * Todo dado da loja carrega store_id (spec §10.1).
--   * RLS habilitado em TODAS as tabelas; nenhuma confia em dados do navegador.
--   * Funções security definer usam search_path vazio e nomes qualificados.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Tipos
-- ---------------------------------------------------------------------------
create type public.store_role as enum ('operator', 'manager', 'owner');
create type public.product_status as enum ('draft', 'active', 'archived');

-- ---------------------------------------------------------------------------
-- Utilitários
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create or replace function public.role_rank(r public.store_role)
returns int
language sql
immutable
set search_path = ''
as $$
  select case r when 'operator' then 1 when 'manager' then 2 when 'owner' then 3 end;
$$;

-- ---------------------------------------------------------------------------
-- Lojas
-- ---------------------------------------------------------------------------
create table public.stores (
  id          uuid primary key default gen_random_uuid(),
  slug        text not null unique check (slug ~ '^[a-z0-9-]+$'),
  name        text not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create trigger stores_updated_at before update on public.stores
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Perfis (clientes e equipe) — 1:1 com auth.users
-- ---------------------------------------------------------------------------
create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  full_name   text not null default '' check (char_length(full_name) <= 120),
  phone       text check (phone is null or phone ~ '^\+?[0-9]{10,13}$'),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

-- Cria o perfil automaticamente no cadastro, a partir do metadata enviado no signUp.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, phone)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    nullif(regexp_replace(coalesce(new.raw_user_meta_data ->> 'phone', ''), '[^0-9+]', '', 'g'), '')
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Equipe da loja (spec §8)
-- ---------------------------------------------------------------------------
create table public.store_members (
  store_id    uuid not null references public.stores (id) on delete cascade,
  user_id     uuid not null references auth.users (id) on delete cascade,
  role        public.store_role not null,
  active      boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  primary key (store_id, user_id)
);
create index store_members_user_idx on public.store_members (user_id);
create trigger store_members_updated_at before update on public.store_members
  for each row execute function public.set_updated_at();

-- Checagem de papel usada pelas políticas RLS. security definer evita recursão
-- de RLS em store_members.
create or replace function public.has_store_role(p_store_id uuid, p_min_role public.store_role)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.store_members m
    where m.store_id = p_store_id
      and m.user_id = (select auth.uid())
      and m.active
      and public.role_rank(m.role) >= public.role_rank(p_min_role)
  );
$$;

-- Impede que um proprietário remova/rebaixe o último proprietário ativo.
create or replace function public.protect_last_owner()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_store uuid := coalesce(old.store_id, new.store_id);
begin
  if old.role = 'owner' and old.active
     and (tg_op = 'DELETE' or new.role <> 'owner' or not new.active) then
    if not exists (
      select 1 from public.store_members
      where store_id = v_store and role = 'owner' and active and user_id <> old.user_id
    ) then
      raise exception 'A loja precisa de pelo menos um proprietário ativo.';
    end if;
  end if;
  return coalesce(new, old);
end;
$$;

create trigger store_members_protect_last_owner
  before update or delete on public.store_members
  for each row execute function public.protect_last_owner();

-- ---------------------------------------------------------------------------
-- Configurações da loja (spec §3.3)
-- ---------------------------------------------------------------------------
create table public.store_settings (
  store_id          uuid primary key references public.stores (id) on delete cascade,
  whatsapp_number   text check (whatsapp_number is null or whatsapp_number ~ '^[0-9]{12,13}$'),
  contact_email     text,
  address           jsonb not null default '{}'::jsonb,
  -- Ex.: {"mon":[["08:00","18:00"]], ..., "sun":[]}
  business_hours    jsonb not null default '{}'::jsonb,
  reservation_minutes int not null default 20 check (reservation_minutes between 5 and 1440),
  updated_at        timestamptz not null default now()
);
create trigger store_settings_updated_at before update on public.store_settings
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Catálogo
-- ---------------------------------------------------------------------------
create table public.categories (
  id          uuid primary key default gen_random_uuid(),
  store_id    uuid not null references public.stores (id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 80),
  slug        text not null check (slug ~ '^[a-z0-9-]+$'),
  description text,
  position    int not null default 0,
  active      boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (store_id, slug)
);
create index categories_store_idx on public.categories (store_id, active, position);
create trigger categories_updated_at before update on public.categories
  for each row execute function public.set_updated_at();

create table public.products (
  id              uuid primary key default gen_random_uuid(),
  store_id        uuid not null references public.stores (id) on delete cascade,
  category_id     uuid references public.categories (id) on delete set null,
  name            text not null check (char_length(name) between 1 and 160),
  slug            text not null check (slug ~ '^[a-z0-9-]+$'),
  description     text not null default '',
  sku             text,
  price_cents     int not null check (price_cents >= 0),
  -- Estoque físico. A quantidade reservada virá de inventory_reservations (Fase 6);
  -- alterações devem passar por funções que registram inventory_movements.
  stock_quantity  int not null default 0 check (stock_quantity >= 0),
  low_stock_threshold int not null default 5 check (low_stock_threshold >= 0),
  status          public.product_status not null default 'draft',
  featured        boolean not null default false,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (store_id, slug),
  unique (store_id, sku)
);
create index products_store_status_idx on public.products (store_id, status);
create index products_category_idx on public.products (category_id);
create index products_name_search_idx on public.products
  using gin (to_tsvector('portuguese', name || ' ' || description));
create trigger products_updated_at before update on public.products
  for each row execute function public.set_updated_at();

create table public.product_images (
  id           uuid primary key default gen_random_uuid(),
  store_id     uuid not null references public.stores (id) on delete cascade,
  product_id   uuid not null references public.products (id) on delete cascade,
  storage_path text not null,
  alt_text     text not null default '',
  position     int not null default 0,
  created_at   timestamptz not null default now()
);
create index product_images_product_idx on public.product_images (product_id, position);

-- Garante que categoria/imagem pertençam à mesma loja do produto.
create or replace function public.check_same_store()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_table_name = 'products' and new.category_id is not null then
    if not exists (select 1 from public.categories c where c.id = new.category_id and c.store_id = new.store_id) then
      raise exception 'Categoria pertence a outra loja.';
    end if;
  elsif tg_table_name = 'product_images' then
    if not exists (select 1 from public.products p where p.id = new.product_id and p.store_id = new.store_id) then
      raise exception 'Produto pertence a outra loja.';
    end if;
  end if;
  return new;
end;
$$;
create trigger products_same_store before insert or update on public.products
  for each row execute function public.check_same_store();
create trigger product_images_same_store before insert or update on public.product_images
  for each row execute function public.check_same_store();

-- ---------------------------------------------------------------------------
-- Endereços do cliente (spec §4.1 — complemento e referência obrigatórios)
-- ---------------------------------------------------------------------------
create table public.customer_addresses (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users (id) on delete cascade,
  label         text not null default 'Casa' check (char_length(label) <= 40),
  cep           text not null check (cep ~ '^[0-9]{8}$'),
  street        text not null check (char_length(trim(street)) > 0),
  number        text not null check (char_length(trim(number)) > 0),
  complement    text not null check (char_length(trim(complement)) > 0),
  neighborhood  text not null check (char_length(trim(neighborhood)) > 0),
  city          text not null check (char_length(trim(city)) > 0),
  state         char(2) not null check (state ~ '^[A-Z]{2}$'),
  reference     text not null check (char_length(trim(reference)) > 0),
  is_default    boolean not null default false,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index customer_addresses_user_idx on public.customer_addresses (user_id);
create unique index customer_addresses_one_default
  on public.customer_addresses (user_id) where is_default;
create trigger customer_addresses_updated_at before update on public.customer_addresses
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Auditoria (spec §12) — escrita apenas por funções/servidor
-- ---------------------------------------------------------------------------
create table public.audit_logs (
  id          bigint generated always as identity primary key,
  store_id    uuid not null references public.stores (id) on delete cascade,
  actor_id    uuid references auth.users (id) on delete set null,
  action      text not null,
  entity      text not null,
  entity_id   text,
  details     jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now()
);
create index audit_logs_store_created_idx on public.audit_logs (store_id, created_at desc);

-- =============================================================================
-- Row Level Security
-- =============================================================================
alter table public.stores             enable row level security;
alter table public.profiles           enable row level security;
alter table public.store_members      enable row level security;
alter table public.store_settings     enable row level security;
alter table public.categories         enable row level security;
alter table public.products           enable row level security;
alter table public.product_images     enable row level security;
alter table public.customer_addresses enable row level security;
alter table public.audit_logs         enable row level security;

-- Lojas: leitura pública; alteração só pelo proprietário.
create policy "stores: leitura pública" on public.stores
  for select using (true);
create policy "stores: proprietário altera" on public.stores
  for update using (public.has_store_role(id, 'owner'))
  with check (public.has_store_role(id, 'owner'));

-- Perfis: o próprio usuário lê/edita; equipe da loja consulta clientes.
-- (Escopo inicial de uma loja: membro de qualquer loja vê perfis. Revisar se virar multi-loja.)
create policy "profiles: dono lê" on public.profiles
  for select using ((select auth.uid()) = id);
create policy "profiles: equipe lê" on public.profiles
  for select using (exists (
    select 1 from public.store_members m
    where m.user_id = (select auth.uid()) and m.active
  ));
create policy "profiles: dono edita" on public.profiles
  for update using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- Equipe: membro vê o próprio vínculo; proprietário gerencia todos.
-- Ninguém além do proprietário consegue inserir/alterar papéis (sem auto-elevação).
create policy "store_members: vê o próprio vínculo" on public.store_members
  for select using (user_id = (select auth.uid()) or public.has_store_role(store_id, 'owner'));
create policy "store_members: proprietário insere" on public.store_members
  for insert with check (public.has_store_role(store_id, 'owner'));
create policy "store_members: proprietário altera" on public.store_members
  for update using (public.has_store_role(store_id, 'owner'))
  with check (public.has_store_role(store_id, 'owner'));
create policy "store_members: proprietário remove" on public.store_members
  for delete using (public.has_store_role(store_id, 'owner'));

-- Configurações: leitura pública (contato e horários aparecem na vitrine);
-- alteração pelo proprietário.
create policy "store_settings: leitura pública" on public.store_settings
  for select using (true);
create policy "store_settings: proprietário altera" on public.store_settings
  for update using (public.has_store_role(store_id, 'owner'))
  with check (public.has_store_role(store_id, 'owner'));

-- Categorias: público vê ativas; equipe vê todas; gerente+ escreve.
create policy "categories: público vê ativas" on public.categories
  for select using (active or public.has_store_role(store_id, 'operator'));
create policy "categories: gerente insere" on public.categories
  for insert with check (public.has_store_role(store_id, 'manager'));
create policy "categories: gerente altera" on public.categories
  for update using (public.has_store_role(store_id, 'manager'))
  with check (public.has_store_role(store_id, 'manager'));
create policy "categories: gerente remove" on public.categories
  for delete using (public.has_store_role(store_id, 'manager'));

-- Produtos: público vê publicados; equipe vê todos; gerente+ escreve.
create policy "products: público vê ativos" on public.products
  for select using (status = 'active' or public.has_store_role(store_id, 'operator'));
create policy "products: gerente insere" on public.products
  for insert with check (public.has_store_role(store_id, 'manager'));
create policy "products: gerente altera" on public.products
  for update using (public.has_store_role(store_id, 'manager'))
  with check (public.has_store_role(store_id, 'manager'));
create policy "products: gerente remove" on public.products
  for delete using (public.has_store_role(store_id, 'manager'));

create policy "product_images: público vê de produtos ativos" on public.product_images
  for select using (
    public.has_store_role(store_id, 'operator')
    or exists (select 1 from public.products p where p.id = product_id and p.status = 'active')
  );
create policy "product_images: gerente insere" on public.product_images
  for insert with check (public.has_store_role(store_id, 'manager'));
create policy "product_images: gerente altera" on public.product_images
  for update using (public.has_store_role(store_id, 'manager'))
  with check (public.has_store_role(store_id, 'manager'));
create policy "product_images: gerente remove" on public.product_images
  for delete using (public.has_store_role(store_id, 'manager'));

-- Endereços: o próprio cliente gerencia; equipe consulta (para entregas).
create policy "addresses: dono lê" on public.customer_addresses
  for select using (user_id = (select auth.uid()));
create policy "addresses: equipe lê" on public.customer_addresses
  for select using (exists (
    select 1 from public.store_members m
    where m.user_id = (select auth.uid()) and m.active
  ));
create policy "addresses: dono insere" on public.customer_addresses
  for insert with check (user_id = (select auth.uid()));
create policy "addresses: dono altera" on public.customer_addresses
  for update using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy "addresses: dono remove" on public.customer_addresses
  for delete using (user_id = (select auth.uid()));

-- Auditoria: somente leitura para o proprietário. Inserções via service role/funções.
create policy "audit_logs: proprietário lê" on public.audit_logs
  for select using (public.has_store_role(store_id, 'owner'));

-- =============================================================================
-- Storage: imagens de produtos (spec §12 — validar formato/tamanho)
-- Caminho esperado: {store_id}/{product_id}/{arquivo}
-- =============================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-images', 'product-images', true, 5242880,
        array['image/jpeg', 'image/png', 'image/webp', 'image/avif'])
on conflict (id) do nothing;

create policy "product-images: gerente envia" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'product-images'
    and public.has_store_role(((storage.foldername(name))[1])::uuid, 'manager')
  );
create policy "product-images: gerente altera" on storage.objects
  for update to authenticated using (
    bucket_id = 'product-images'
    and public.has_store_role(((storage.foldername(name))[1])::uuid, 'manager')
  );
create policy "product-images: gerente remove" on storage.objects
  for delete to authenticated using (
    bucket_id = 'product-images'
    and public.has_store_role(((storage.foldername(name))[1])::uuid, 'manager')
  );
