-- Subcategorias de EXEMPLO + vínculo com os produtos de sample-catalog.sql.
-- Rode no SQL Editor do Supabase depois da migration de subcategorias. Pode rodar mais de uma vez.

with s as (select id from public.stores where slug = 'papele')
insert into public.subcategories (store_id, category_id, name, slug, position)
select s.id, c.id, v.name, v.slug, v.position
from s
join public.categories c on c.store_id = s.id
join (values
  ('cadernos', 'Espiral',              'espiral',       1),
  ('cadernos', 'Argolado / fichário',  'argolado',      2),
  ('cadernos', 'Inteligente',          'inteligente',   3),
  ('cadernos', '1 matéria',            '1-materia',     4),
  ('cadernos', '10 matérias',          '10-materias',   5),
  ('cadernos', '12 matérias',          '12-materias',   6),
  ('cadernos', 'Pautado',              'pautado',       7),
  ('cadernos', 'Sem pauta',            'sem-pauta',     8),
  ('cadernos', 'Quadriculado',         'quadriculado',  9),
  ('cadernos', 'Caligrafia',           'caligrafia',   10),
  ('cadernos', 'Meia pauta',           'meia-pauta',   11),
  ('canetas',  'Esferográfica',        'esferografica', 1),
  ('canetas',  'Gel',                  'gel',           2),
  ('canetas',  'Ponta fina',           'ponta-fina',    3),
  ('canetas',  'Ponta grossa',         'ponta-grossa',  4),
  ('canetas',  'Hidrográfica',         'hidrografica',  5),
  ('canetas',  'Marca-texto',          'marca-texto',   6),
  ('canetas',  'Lápis',                'lapis',         7)
) as v(category, name, slug, position) on v.category = c.slug
on conflict (category_id, slug) do nothing;

-- Vínculos dos produtos de exemplo (um produto pode ter várias subcategorias).
insert into public.product_subcategories (product_id, subcategory_id)
select p.id, sc.id
from (values
  ('caderno-universitario-10-materias', 'espiral'),
  ('caderno-universitario-10-materias', '10-materias'),
  ('caderno-universitario-10-materias', 'pautado'),
  ('caderno-brochura-96-folhas',        '1-materia'),
  ('caderno-brochura-96-folhas',        'pautado'),
  ('caderno-de-desenho-a4',             'espiral'),
  ('caderno-de-desenho-a4',             'sem-pauta'),
  ('caneta-esferografica-azul-cx-50',   'esferografica'),
  ('lapis-grafite-n2-cx-12',            'lapis'),
  ('marca-texto-pastel-5-cores',        'marca-texto'),
  ('marca-texto-pastel-5-cores',        'ponta-grossa')
) as v(product_slug, sub_slug)
join public.products p on p.slug = v.product_slug
join public.subcategories sc on sc.slug = v.sub_slug and sc.category_id = p.category_id
on conflict do nothing;
