-- Corrige public.check_same_store(): o PL/pgSQL não garante curto-circuito no "and",
-- então em product_images a expressão `tg_table_name = 'products' and new.category_id ...`
-- avaliava new.category_id e falhava com 'record "new" has no field "category_id"'.
-- Na prática, nenhuma foto de produto podia ser salva (nem pelo painel).

create or replace function public.check_same_store()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_table_name = 'products' then
    if new.category_id is not null
       and not exists (select 1 from public.categories c where c.id = new.category_id and c.store_id = new.store_id) then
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
