-- =============================================================================
-- Papelê — Catálogo (Fase 3)
-- Busca full-text em português, insensível a acentos ("lapis" encontra "lápis").
-- =============================================================================

create extension if not exists unaccent with schema extensions;

-- unaccent() não é IMMUTABLE (depende do search_path/dicionário), então não pode
-- ser usada em coluna gerada. Este wrapper fixa o dicionário e o schema.
create or replace function public.immutable_unaccent(value text)
returns text
language sql
immutable
parallel safe
strict
set search_path = ''
as $$
  select extensions.unaccent('extensions.unaccent'::regdictionary, value)
$$;

-- Nome e SKU pesam mais que a descrição no ranking.
alter table public.products
  add column search_vector tsvector generated always as (
    setweight(to_tsvector('portuguese', public.immutable_unaccent(name)), 'A')
    || setweight(to_tsvector('simple', public.immutable_unaccent(coalesce(sku, ''))), 'A')
    || setweight(to_tsvector('portuguese', public.immutable_unaccent(description)), 'B')
  ) stored;

-- Substitui o índice provisório da fundação (expressão sem unaccent).
drop index if exists public.products_name_search_idx;
create index products_search_idx on public.products using gin (search_vector);

-- Vitrine: listagens públicas só leem produtos ativos.
create index products_active_recent_idx on public.products (store_id, created_at desc)
  where status = 'active';
create index products_active_featured_idx on public.products (store_id)
  where status = 'active' and featured;
