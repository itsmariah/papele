# Backlog — Papelê

Derivado da *Especificação funcional e técnica v1.0* (09/11/2026). Marque `[x]` ao concluir.

## Fase 1 — Fundação
- [x] Projeto Next.js 16 (App Router) + TypeScript + Tailwind v4
- [x] shadcn/ui (Base UI), Lucide, Zod, React Hook Form, Recharts
- [x] Clientes Supabase (browser, server, admin) e `src/proxy.ts` para renovar a sessão
- [x] Tema vermelho + tipografia provisória (Fredoka/Nunito)
- [x] Rotas iniciais: `/`, `/produtos`, `/login`, `/cadastro`, `/admin`
- [x] Criar projeto no Supabase (nuvem) e preencher `.env.local`
- [ ] Repositório no GitHub

## Fase 2 — Banco e segurança
- [x] Migration de fundação: stores, profiles, store_members, store_settings, categories, products, product_images, customer_addresses, audit_logs
- [x] RLS em todas as tabelas + `has_store_role()` + proteção do último proprietário
- [x] Bucket `product-images` com limite de tamanho/formato
- [x] Migration aplicada no projeto Supabase `papele` e tipos gerados (`npm run db:types`)
- [x] Testes de RLS manuais: isolamento entre clientes, sem auto-promoção, sem escrita no catálogo
- [ ] Automatizar os testes de RLS (incluir papéis atendente/gerente)

## Fase 3 — Catálogo
- [x] Listagem com paginação, busca (full-text pt, sem acento, por prefixo), filtro por categoria e ordenação
- [x] Página de produto (fotos, preço, disponibilidade, relacionados, favoritar)
- [x] Home com destaques, novidades e categorias (promoções entram na Fase 8)
- [x] Estados de carregamento/erro/vazio/sem estoque
- [ ] Favoritar direto do card na listagem (hoje só na página do produto)
- [ ] Ao alterar produto/estoque (painel, pedidos): chamar `revalidateTag("catalog")`

## Fase 4 — Conta do cliente
- [x] Cadastro (nome, e-mail, WhatsApp, senha + endereço completo) + login + recuperação de senha
- [x] Endereços com ViaCEP (preenche e mantém editável; fallback manual), múltiplos endereços e padrão
- [x] Favoritos (tabela + RLS + página; botão de favoritar entra no catálogo, Fase 3)
- [x] Área do cliente: /conta (dados), /conta/enderecos, /conta/favoritos
- [ ] Supabase: Site URL / Redirect URLs de produção e SMTP próprio antes do lançamento
- [ ] Template de e-mail com `token_hash` (link funciona em qualquer aparelho)

## Fase 5 — Carrinho e pedidos
- [ ] Carrinho (quantidades, remoção)
- [ ] Checkout: entrega × retirada; frete calculado no servidor
- [ ] Tabelas orders / order_items com snapshots
- [ ] Criação do pedido (`aguardando_confirmacao`) → link do WhatsApp gerado a partir do pedido salvo

## Fase 6 — Estoque
- [ ] inventory_movements e inventory_reservations
- [ ] Reserva atômica de 20 min (função SQL com `select ... for update`)
- [ ] Confirmação, cancelamento e expiração idempotentes (job agendado)

## Fase 7 — Painel administrativo
- [ ] Pedidos (status, observações internas), produtos, categorias, clientes, estoque
- [ ] Gestão de equipe e papéis (proprietário)

## Fase 8 — Campanhas e relatórios
- [ ] Cupons, promoções por produto, descontos gerais
- [ ] Zonas/regras de frete
- [ ] Indicadores por papel; avaliações e moderação

## Fase 9 — Qualidade e lançamento
- [ ] Restringir o papel `developer` (preencher `DEVELOPER_DENIED` + espelhar no banco) e cadastrar o proprietário real
- [ ] Testes, acessibilidade, responsividade, revisão de segurança, LGPD
- [ ] Conteúdo real e publicação

## Decisões pendentes (spec §15) — confirmar com a loja
- [ ] Fonte, paleta completa, domínio, INPI
- [ ] Endereço e WhatsApp comercial
- [ ] Tarifas reais por bairro e prioridade entre regras de frete
- [ ] Acumulação de cupom × promoção × desconto geral
- [ ] Horário comercial: só informa ou bloqueia pedidos?
- [ ] Lista de status do pedido e transições
- [ ] O que acontece quando a reserva de 20 min expira
- [ ] Quem pode avaliar e como moderar
- [ ] CEPs incompletos / bairros com nomes divergentes
- [ ] Quem da equipe terá cada papel
