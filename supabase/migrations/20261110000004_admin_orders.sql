-- =============================================================================
-- Papelê — Painel: pedidos (Fase 7)
-- Transições de status após a confirmação e observações internas da equipe.
-- Confirmar/cancelar continuam em confirm_order/cancel_order (Fase 6, mexem no estoque).
-- =============================================================================

-- ---------------------------------------------------------------------------
-- advance_order: confirmed → preparing → ready_for_pickup | out_for_delivery → completed.
-- "Em preparo" é opcional (confirmed pode ir direto para pronto/saiu).
-- Retirada só usa ready_for_pickup; entrega só usa out_for_delivery.
-- Idempotente: pedir o status em que o pedido já está não faz nada.
-- Erros: order_not_found, forbidden, invalid_transition.
-- ---------------------------------------------------------------------------
create or replace function public.advance_order(
  p_order_id uuid,
  p_status   public.order_status,
  p_note     text default null
)
returns public.order_status
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order    public.orders%rowtype;
  v_handoff  public.order_status;
  v_ok       boolean;
begin
  select * into v_order from public.orders o where o.id = p_order_id for update;
  if not found then
    raise exception using message = 'order_not_found';
  end if;
  if not public.has_store_role(v_order.store_id, 'operator') then
    raise exception using errcode = '42501', message = 'forbidden';
  end if;
  if v_order.status = p_status then
    return v_order.status;
  end if;

  v_handoff := case v_order.fulfillment when 'pickup' then 'ready_for_pickup' else 'out_for_delivery' end;
  v_ok := case v_order.status
    when 'confirmed' then p_status in ('preparing', v_handoff)
    when 'preparing' then p_status = v_handoff
    when 'ready_for_pickup' then p_status = 'completed'
    when 'out_for_delivery' then p_status = 'completed'
    else false
  end;
  if not v_ok then
    raise exception using message = 'invalid_transition';
  end if;

  update public.orders set status = p_status where id = p_order_id;
  insert into public.order_status_history (order_id, status, changed_by, note)
  values (p_order_id, p_status, (select auth.uid()), left(nullif(trim(coalesce(p_note, '')), ''), 300));
  return p_status;
end;
$$;
revoke execute on function public.advance_order(uuid, public.order_status, text) from public, anon;
grant execute on function public.advance_order(uuid, public.order_status, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Observações internas: só a equipe vê. Ficam fora de `orders` porque o
-- cliente pode ler a própria linha do pedido.
-- ---------------------------------------------------------------------------
create table public.order_internal_notes (
  id          uuid primary key default gen_random_uuid(),
  order_id    uuid not null references public.orders (id) on delete cascade,
  author_id   uuid references auth.users (id) on delete set null default auth.uid(),
  body        text not null check (char_length(trim(body)) between 1 and 1000),
  created_at  timestamptz not null default now()
);
create index order_internal_notes_order_idx on public.order_internal_notes (order_id, created_at);

alter table public.order_internal_notes enable row level security;

create policy "order_internal_notes: equipe lê" on public.order_internal_notes
  for select using (exists (
    select 1 from public.orders o
    where o.id = order_id and public.has_store_role(o.store_id, 'operator')
  ));
-- Autor é sempre quem está logado; notas não são editadas nem apagadas (histórico).
create policy "order_internal_notes: equipe escreve" on public.order_internal_notes
  for insert with check (
    author_id = (select auth.uid())
    and exists (
      select 1 from public.orders o
      where o.id = order_id and public.has_store_role(o.store_id, 'operator')
    )
  );
