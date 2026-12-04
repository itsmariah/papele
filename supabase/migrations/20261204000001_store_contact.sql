-- Contato e horário da loja editáveis no painel (Painel → Loja).
--   * whatsapp_number (já existia): DDI 55 + DDD + número; vira o link wa.me da vitrine e do pedido.
--   * phone_number (novo): telefone fixo, DDD + número.
--   * contact_email (já existia): ganha validação.
--   * instagram_url (novo): link completo do perfil.
--   * business_hours: de jsonb (nunca preenchido pela interface) para texto livre, como o endereço.
-- As políticas RLS da tabela não mudam (leitura pública, alteração pelo proprietário).

alter table public.store_settings
  add column phone_number  text check (phone_number is null or phone_number ~ '^[0-9]{10,11}$'),
  add column instagram_url text check (
    instagram_url is null or instagram_url ~ '^https://www\.instagram\.com/[A-Za-z0-9._]{1,30}$'
  ),
  add constraint store_settings_contact_email_format check (
    contact_email is null
    or (char_length(contact_email) <= 254 and contact_email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$')
  );

alter table public.store_settings alter column business_hours drop default;
alter table public.store_settings alter column business_hours type text using ('');
alter table public.store_settings
  alter column business_hours set default '',
  alter column business_hours set not null,
  add constraint store_settings_business_hours_length check (char_length(business_hours) <= 300);

-- Horário que a vitrine já exibia (antes fixo no código), até a loja ajustar pelo painel.
update public.store_settings
set business_hours = E'Segunda a sexta: 08:00–18:00\nSábado: 08:00–13:00\nDomingo: Fechado'
where business_hours = '';
