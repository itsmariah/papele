-- Dados de desenvolvimento local. Valores ILUSTRATIVOS — não são dados comerciais aprovados.

insert into public.stores (id, slug, name)
values ('00000000-0000-4000-8000-000000000001', 'papele', 'Papelê');

insert into public.store_settings (store_id, address, business_hours)
values (
  '00000000-0000-4000-8000-000000000001',
  'Rua das Papoulas, 123 — Centro, João Pessoa/PB', -- FICTÍCIO: trocar pelo painel (Painel → Loja)
  '{"mon":[["08:00","18:00"]],"tue":[["08:00","18:00"]],"wed":[["08:00","18:00"]],
    "thu":[["08:00","18:00"]],"fri":[["08:00","18:00"]],"sat":[["08:00","13:00"]],"sun":[]}'
);

insert into public.categories (store_id, name, slug, position) values
  ('00000000-0000-4000-8000-000000000001', 'Cadernos',            'cadernos',    1),
  ('00000000-0000-4000-8000-000000000001', 'Canetas e lápis',     'canetas',     2),
  ('00000000-0000-4000-8000-000000000001', 'Material escolar',    'escolar',     3),
  ('00000000-0000-4000-8000-000000000001', 'Escritório',          'escritorio',  4),
  ('00000000-0000-4000-8000-000000000001', 'Presentes',           'presentes',   5);

-- Para tornar um usuário proprietário (após criar a conta em /cadastro ou no Studio):
--   insert into public.store_members (store_id, user_id, role)
--   select '00000000-0000-4000-8000-000000000001', id, 'owner'
--   from auth.users where email = 'voce@exemplo.com';
