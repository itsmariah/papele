-- =============================================================================
-- Papelê — Painel: catálogo (Fase 7, parte 2)
-- =============================================================================

-- Foto sempre na pasta do próprio produto: {store_id}/{product_id}/arquivo.
-- Impede apontar uma linha de product_images para o arquivo de outro produto/loja.
alter table public.product_images
  add constraint product_images_path_scope
  check (storage_path like store_id::text || '/' || product_id::text || '/%');

-- ---------------------------------------------------------------------------
-- set_product_subcategories: substitui de uma vez as subcategorias do produto.
-- Erros: product_not_found, forbidden, subcategory_mismatch (trigger).
-- ---------------------------------------------------------------------------
create or replace function public.set_product_subcategories(p_product_id uuid, p_subcategory_ids uuid[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_store uuid;
  v_ids   uuid[] := coalesce(p_subcategory_ids, '{}');
begin
  select p.store_id into v_store from public.products p where p.id = p_product_id for update;
  if v_store is null then
    raise exception using message = 'product_not_found';
  end if;
  if not public.has_store_role(v_store, 'manager') then
    raise exception using errcode = '42501', message = 'forbidden';
  end if;
  if cardinality(v_ids) > 30 then
    raise exception using message = 'too_many_subcategories';
  end if;

  delete from public.product_subcategories ps
  where ps.product_id = p_product_id and not (ps.subcategory_id = any (v_ids));

  insert into public.product_subcategories (product_id, subcategory_id)
  select p_product_id, unnest(v_ids)
  on conflict do nothing;
end;
$$;
revoke execute on function public.set_product_subcategories(uuid, uuid[]) from public, anon;
grant execute on function public.set_product_subcategories(uuid, uuid[]) to authenticated;

-- Filtro "estoque baixo" do painel (o PostgREST não compara duas colunas entre si).
alter table public.products
  add column low_stock boolean generated always as (stock_quantity <= low_stock_threshold) stored;
create index products_low_stock_idx on public.products (store_id) where low_stock;
