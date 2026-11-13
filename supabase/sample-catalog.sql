-- PREFIRA scripts/sample-catalog.mjs: cria 40 produtos de exemplo COM ilustrações e subcategorias
--   node --env-file=.env.local scripts/sample-catalog.mjs
-- Este arquivo fica como alternativa mínima (12 produtos, sem fotos), pelo SQL Editor.
-- Produtos de EXEMPLO para testar a vitrine (valores ilustrativos, sem fotos).
-- Rode no SQL Editor do Supabase depois do seed. Pode rodar mais de uma vez.
-- Para remover: delete from public.products where sku like 'EX-%';

with s as (select id from public.stores where slug = 'papele'),
c as (select c.id, c.slug from public.categories c join s on c.store_id = s.id)
insert into public.products
  (store_id, category_id, name, slug, sku, description, price_cents, stock_quantity, low_stock_threshold, status, featured)
select s.id, c.id, v.name, v.slug, v.sku, v.description, v.price_cents, v.stock, 5, 'active', v.featured
from s
cross join (values
  ('cadernos',   'Caderno universitário 10 matérias', 'caderno-universitario-10-materias', 'EX-001', 'Capa dura, 200 folhas pautadas, espiral.', 3290, 40, true),
  ('cadernos',   'Caderno brochura 96 folhas',        'caderno-brochura-96-folhas',        'EX-002', 'Ideal para anotações rápidas.',            890, 3, false),
  ('cadernos',   'Caderno de desenho A4',             'caderno-de-desenho-a4',             'EX-003', 'Folhas lisas de 120 g/m².',                 1590, 0, false),
  ('canetas',    'Caneta esferográfica azul (cx. 50)', 'caneta-esferografica-azul-cx-50',   'EX-004', 'Ponta média 1.0 mm.',                      4490, 12, true),
  ('canetas',    'Lápis grafite nº 2 (cx. 12)',       'lapis-grafite-n2-cx-12',            'EX-005', 'Madeira reflorestada.',                     1290, 25, false),
  ('canetas',    'Marca-texto pastel (5 cores)',      'marca-texto-pastel-5-cores',        'EX-006', 'Tinta à base de água, não mancha o verso.', 2490, 8, true),
  ('escolar',    'Estojo triplo',                     'estojo-triplo',                     'EX-007', 'Três compartimentos com zíper.',            3990, 6, false),
  ('escolar',    'Kit régua, esquadro e transferidor', 'kit-regua-esquadro-transferidor',  'EX-008', 'Acrílico cristal.',                          990, 30, false),
  ('escritorio', 'Grampeador de mesa 26/6',           'grampeador-de-mesa-26-6',           'EX-009', 'Grampeia até 25 folhas.',                   2790, 4, false),
  ('escritorio', 'Papel sulfite A4 (500 folhas)',     'papel-sulfite-a4-500-folhas',       'EX-010', '75 g/m², branco.',                          3490, 50, true),
  ('presentes',  'Agenda 2027 floral',                'agenda-2027-floral',                'EX-011', 'Uma página por dia, com elástico.',         5490, 10, true),
  ('presentes',  'Kit papelaria fofa',                'kit-papelaria-fofa',                'EX-012', 'Bloquinho, adesivos, caneta e clipes.',     4290, 0, false)
) as v(category, name, slug, sku, description, price_cents, stock, featured)
join c on c.slug = v.category
on conflict (store_id, slug) do nothing;
