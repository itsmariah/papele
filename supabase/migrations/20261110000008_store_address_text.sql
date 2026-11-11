-- Endereço da loja vira texto livre, editado no painel (Painel → Loja).
-- Aparece no rodapé da vitrine e na opção "Retirar na loja" do checkout.
-- Antes era jsonb estruturado e nunca chegou a ser preenchido pela interface.

alter table public.store_settings alter column address drop default;

alter table public.store_settings
  alter column address type text using (
    case
      when jsonb_typeof(address) = 'object' and coalesce(address ->> 'street', '') <> '' then
        concat_ws(' — ',
          concat_ws(', ', address ->> 'street', nullif(address ->> 'number', '')),
          concat_ws(', ',
            nullif(address ->> 'neighborhood', ''),
            concat_ws('/', nullif(address ->> 'city', ''), nullif(address ->> 'state', ''))))
      else ''
    end
  );

alter table public.store_settings
  alter column address set default '',
  alter column address set not null,
  add constraint store_settings_address_length check (char_length(address) <= 300);

-- Garante a linha de configurações de toda loja (a política RLS só permite UPDATE).
insert into public.store_settings (store_id)
select s.id from public.stores s
on conflict (store_id) do nothing;

-- Endereço FICTÍCIO de exemplo, até a loja informar o real pelo painel.
update public.store_settings
set address = 'Rua das Papoulas, 123 — Centro, João Pessoa/PB'
where address = '';
