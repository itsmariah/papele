-- =============================================================================
-- Papelê — Painel: escala de folgas da equipe
-- Um registro = uma pessoa da equipe folga em um dia. Toda a equipe ativa vê a
-- escala; só o proprietário monta. A FK composta garante que só membros da
-- equipe daquela loja entrem na escala (e some com as folgas se a pessoa sair).
-- =============================================================================

create table public.staff_days_off (
  store_id    uuid not null,
  user_id     uuid not null,
  day         date not null,
  created_by  uuid references auth.users (id) on delete set null default auth.uid(),
  created_at  timestamptz not null default now(),
  primary key (store_id, day, user_id),
  foreign key (store_id, user_id) references public.store_members (store_id, user_id) on delete cascade
);
create index staff_days_off_user_idx on public.staff_days_off (store_id, user_id, day);

alter table public.staff_days_off enable row level security;

create policy "staff_days_off: equipe lê" on public.staff_days_off
  for select using (public.has_store_role(store_id, 'operator'));
create policy "staff_days_off: proprietário insere" on public.staff_days_off
  for insert with check (public.has_store_role(store_id, 'owner'));
create policy "staff_days_off: proprietário remove" on public.staff_days_off
  for delete using (public.has_store_role(store_id, 'owner'));
-- Sem política de update: mudar uma folga = remover + incluir.
