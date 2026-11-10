-- Papel técnico "developer" (spec §12: separar o privilégio técnico do administrador da loja).
-- O valor novo do enum só pode ser usado na migration seguinte (limitação do Postgres).
alter type public.store_role add value if not exists 'developer';
