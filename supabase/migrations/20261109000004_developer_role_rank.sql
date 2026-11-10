-- Durante o desenvolvimento, "developer" tem o mesmo nível do proprietário em todas
-- as políticas RLS que usam has_store_role(..., 'owner').
--
-- Ao entregar o projeto, a restrição de funções sensíveis (ex.: faturamento) deve ser
-- feita com checagens específicas que excluam 'developer' — não rebaixando o nível aqui,
-- para não quebrar o acesso técnico (suporte, manutenção).
--
-- Observação: developer NÃO conta como proprietário em protect_last_owner();
-- a loja continua precisando de um proprietário real.
create or replace function public.role_rank(r public.store_role)
returns int
language sql
immutable
set search_path = ''
as $$
  select case r
    when 'operator'  then 1
    when 'manager'   then 2
    when 'owner'     then 3
    when 'developer' then 3
  end;
$$;
