-- Zonas de entrega de EXEMPLO (bairros e taxas ilustrativos — trocar pelos reais).
-- Rode no SQL Editor do Supabase. Pode rodar mais de uma vez.
-- O bairro/cidade do endereço do cliente é comparado sem acento e sem diferenciar maiúsculas.

insert into public.delivery_zones (store_id, city, neighborhood, fee_cents)
select s.id, v.city, v.neighborhood, v.fee_cents
from public.stores s
cross join (values
  ('João Pessoa', 'Centro',    500),
  ('João Pessoa', 'Manaíra',   800),
  ('João Pessoa', 'Tambaú',    800),
  ('João Pessoa', 'Bessa',     1000),
  ('João Pessoa', 'Bancários', 1200)
) as v(city, neighborhood, fee_cents)
where s.slug = 'papele'
on conflict (store_id, city_key, neighborhood_key) do nothing;

-- WhatsApp da loja (só dígitos, com 55 + DDD). Sem ele, o botão "Enviar pelo WhatsApp" não aparece.
-- update public.store_settings set whatsapp_number = '5583999999999'
-- where store_id = (select id from public.stores where slug = 'papele');
