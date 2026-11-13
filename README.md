# Papelê ✏️

![Status](https://img.shields.io/badge/status-em_desenvolvimento-d63a3a?style=flat-square)
![Escopo](https://img.shields.io/badge/escopo-single--tenant-e8846b?style=flat-square)
![Idioma](https://img.shields.io/badge/idioma-pt--BR-f2b8a2?style=flat-square)

Loja virtual completa (catálogo + carrinho + pedidos + controle de estoque + painel administrativo) desenvolvida para uma papelaria real, do zero até o deploy.

O cliente navega pelo catálogo, monta o carrinho, escolhe entrega ou retirada e finaliza o pedido pelo **WhatsApp** — o pedido é salvo no banco antes, com preços, frete e estoque calculados no servidor, e a mensagem do WhatsApp é gerada a partir do pedido salvo. A equipe acompanha tudo em um painel com níveis de acesso.

> Este repositório documenta o processo de construção do projeto para fins de portfólio. Nenhum dado real da loja (endereço, telefone, credenciais) é exposto aqui — variáveis sensíveis ficam em `.env.local`, que nunca é versionado. Os dados dos scripts de exemplo são ilustrativos.

## Sobre o projeto

O objetivo é uma aplicação com uso real, não um projeto de estudo isolado: a papelaria precisa vender online sem depender de um gateway de pagamento agora, mas sem abrir mão de controle — estoque reservado enquanto o cliente fala com a loja, histórico de cada pedido e de cada movimentação de estoque, e uma equipe com permissões diferentes.

O sistema é **single-tenant por decisão de escopo** — feito para uma única loja. Ainda assim, toda tabela carrega `store_id` e a loja é resolvida no servidor (nunca pelo navegador), o que mantém o isolamento correto e deixa a porta aberta para crescer.

O planejamento (especificação funcional e técnica, decisões pendentes e roadmap por fases) veio antes do código e está em [`docs/backlog.md`](docs/backlog.md).

## Funcionalidades

**Loja**
- Landing com identidade de papelaria (folha pautada, quadriculado, post-its e fitas washi feitos só com CSS/SVG), busca, categorias, destaques, "como funciona", novidades e chamada para enviar a lista de material pelo WhatsApp
- **Modo claro e escuro** (segue o sistema ou a escolha do cliente, sem "piscar" ao carregar) e animações leves que respeitam a preferência de reduzir movimento
- Catálogo com **busca full-text em português** que ignora acentos ("lapis" encontra "lápis") e aceita palavras incompletas ("cader" encontra "caderno"), filtro por categoria, **subcategorias com seleção múltipla** (ex.: Cadernos → Espiral + 10 matérias + Pautado mostra os que têm as três), ordenação e paginação numerada — tudo pela URL, funcionando até sem JavaScript
- Página do produto com galeria de fotos, preço, disponibilidade ("Últimas unidades", "Esgotado"), produtos relacionados e favoritar
- Carrinho que funciona **sem login** (cookie seguro com só id e quantidade); avisa quando um item sai de linha ou o estoque diminui e ajusta com um clique
- Checkout com **entrega ou retirada**, frete **por bairro** calculado no servidor (bairros não atendidos aparecem bloqueados) e observações
- Pedido salvo antes do WhatsApp, com botão **"Enviar pedido pelo WhatsApp"** e mensagem montada a partir do pedido salvo
- **Reserva de estoque** de 20 minutos (configurável) ao fazer o pedido, com o prazo exibido para o cliente
- Estados de carregamento, vazio, erro e "não encontrado" em todas as telas
- **Acessibilidade**: link "Pular para o conteúdo", foco sempre visível na navegação por TAB, menu mobile com `aria-expanded` e fechamento por Esc, áreas de toque de pelo menos 40px e rótulos para leitores de tela
- Links para Instagram, WhatsApp e e-mail da loja no rodapé (configuráveis em `src/config/site.ts`)

**Conta do cliente**
- Cadastro com nome, e-mail, WhatsApp, senha e endereço completo; login e recuperação de senha por e-mail
- Endereços com preenchimento automático pelo **ViaCEP** (editável, com fallback manual), vários endereços e endereço padrão
- Favoritos, histórico de pedidos paginado e detalhe de cada pedido com status

**Painel administrativo**
- Menu que mostra só os módulos permitidos ao papel de quem está logado
- Visão geral com pedidos aguardando confirmação, em andamento e prontos/em entrega
- Pedidos com abas por status, busca por número ou cliente e paginação
- Detalhe do pedido com ações conforme a etapa: **confirmar** (dá baixa no estoque), em preparo, pronto para retirada / saiu para entrega, concluir e **cancelar** com motivo (libera a reserva ou devolve ao estoque)
- Observações internas visíveis só para a equipe, histórico de status com autor e atalho para o WhatsApp do cliente
- Produtos com busca, filtros e paginação; cadastro e edição com **fotos** (enviadas direto ao Storage, reduzidas no navegador, com capa, ordem e texto alternativo), subcategorias, destaque e situação (rascunho, à venda, arquivado)
- Categorias e subcategorias: criar, editar, ordenar, ocultar da loja e remover
- Estoque com físico, reservado e disponível, filtros de **estoque baixo** e esgotados, ajuste de entrada/saída com motivo e histórico de movimentações por produto
- Clientes com busca por nome, e-mail ou telefone, número de pedidos, total gasto e último pedido; detalhe com contato (WhatsApp/e-mail), endereços e histórico
- Equipe gerenciada pelo próprio painel (proprietário): adicionar pela conta, trocar papel, desativar e remover — com registro em `audit_logs`
- Quatro níveis de acesso — **Proprietário**, **Gerente**, **Atendente** e **Desenvolvimento** (acesso técnico temporário) — com permissões por ação, e atalho "Painel" na loja só para quem é da equipe

## Stack técnica

**Linguagem e framework**

![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Next.js](https://img.shields.io/badge/Next.js-16-000000?style=for-the-badge&logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-19-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![Node.js](https://img.shields.io/badge/Node.js-20-5FA04E?style=for-the-badge&logo=nodedotjs&logoColor=white)

**Interface**

![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)
![shadcn/ui](https://img.shields.io/badge/shadcn%2Fui-000000?style=for-the-badge&logo=shadcnui&logoColor=white)
![Base UI](https://img.shields.io/badge/Base_UI-1-000000?style=for-the-badge)
![Lucide](https://img.shields.io/badge/Lucide-F56565?style=for-the-badge&logo=lucide&logoColor=white)

**Formulários e validação**

![React Hook Form](https://img.shields.io/badge/React_Hook_Form-7-EC5990?style=for-the-badge&logo=reacthookform&logoColor=white)
![Zod](https://img.shields.io/badge/Zod-4-3E67B1?style=for-the-badge&logo=zod&logoColor=white)

**Dados e autenticação**

![Supabase](https://img.shields.io/badge/Supabase-3FCF8E?style=for-the-badge&logo=supabase&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)

**Integrações**

![WhatsApp](https://img.shields.io/badge/WhatsApp-25D366?style=for-the-badge&logo=whatsapp&logoColor=white)
![ViaCEP](https://img.shields.io/badge/ViaCEP-endere%C3%A7os-0B7A75?style=for-the-badge)

**Qualidade**

![ESLint](https://img.shields.io/badge/ESLint-9-4B32C3?style=for-the-badge&logo=eslint&logoColor=white)

| Camada | Tecnologia |
|---|---|
| Frontend | Next.js 16 (App Router, Cache Components, Partial Prefetching) + React 19 + TypeScript + Tailwind CSS 4 + shadcn/ui (sobre Base UI) |
| Backend | Server Components, Server Actions e Route Handlers do Next.js + funções SQL (PL/pgSQL) no banco |
| Banco de dados | PostgreSQL (Supabase) com Row Level Security em todas as tabelas e migrations versionadas |
| Autenticação | Supabase Auth (`@supabase/ssr`, sessão em cookies renovada pelo `proxy.ts`) |
| Formulários | React Hook Form + Zod (schemas compartilhados entre client e server) |
| Busca | Full-text search do Postgres (`portuguese` + `unaccent`) com coluna gerada e índice GIN |
| Imagens | Supabase Storage (bucket público com limite de tamanho/formato) + `next/image` |
| Agendamento | `pg_cron` (expiração das reservas de estoque a cada minuto) |
| Endereços | ViaCEP |
| Finalização do pedido | Link `wa.me` gerado a partir do pedido salvo |

## Decisões arquiteturais principais

- **Servidor como fonte da verdade** — preço, frete, estoque e `store_id` são sempre recalculados no servidor. O carrinho guarda só id e quantidade; o pedido é criado por uma função SQL (`create_order`) que confere tudo de novo dentro de uma transação.
- **Autorização em três camadas** — o `proxy.ts` faz só uma checagem otimista de login; cada página e Server Action confere a permissão específica (`requirePermission("orders.update_status")`); e o banco confere de novo via **RLS** e dentro das funções (`has_store_role`). Esconder um botão nunca é tratado como segurança.
- **Permissões por ação, não por cargo** — os papéis são mapeados para permissões em um único arquivo. O papel *Desenvolvimento* tem nível de proprietário durante o projeto, mas pode ter permissões sensíveis (ex.: faturamento) negadas na entrega.
- **Estoque transacional e idempotente** — reservar, confirmar, cancelar, ajustar e expirar são funções SQL que travam as linhas (`select … for update`, em ordem fixa para evitar deadlock). Confirmar ou cancelar duas vezes não baixa nem devolve estoque em dobro, e `stock_quantity` não pode ser alterado fora dessas funções (um trigger bloqueia).
- **Disponível = físico − reservas no prazo** — a reserva vencida deixa de contar na hora, mesmo antes do job rodar; o `pg_cron` só organiza o status. Pela decisão da loja, a reserva expirada libera o estoque, mas o pedido continua aguardando confirmação.
- **Snapshot em cada pedido** — nome do cliente, telefone, endereço, nome/preço/código de cada item ficam gravados no pedido. Editar o perfil ou o produto depois não altera pedidos antigos.
- **Dinheiro sempre em centavos** (`*_cents`, inteiros) — sem ponto flutuante em valores.
- **Vitrine cacheada, carrinho fresco** — o catálogo usa `"use cache"` com a tag `catalog` (revalidada quando o painel muda estoque/produtos), lido por um cliente Supabase anônimo que só enxerga o que um visitante enxerga. Carrinho e checkout leem sempre do banco, sem cache.
- **Observações internas fora da tabela de pedidos** — como o cliente pode ler a linha do próprio pedido, o que é só da equipe fica numa tabela separada com RLS própria.
- **Pagamento pelo WhatsApp por enquanto** — sem gateway no MVP; o pagamento online no próprio site está previsto para o futuro.

## Estrutura do projeto

```
src/
├── app/
│   ├── (loja)/           # vitrine pública: home, /produtos, /carrinho, /checkout, /conta
│   ├── (auth)/           # /login, /cadastro, /recuperar-senha, /nova-senha
│   ├── admin/            # painel (protegido por papel): visão geral, pedidos, produtos, categorias, estoque, clientes, equipe
│   └── auth/confirm/     # retorno dos links de e-mail do Supabase
├── components/           # por domínio: catalog, cart, orders, home, theme, address, forms, layout, ui (shadcn)
├── lib/
│   ├── supabase/         # clientes (browser, server, anônimo, admin) e tipos gerados
│   ├── auth/             # sessão, papéis e permissões (requireUser, requireStaff, requirePermission)
│   ├── catalog/          # filtros da URL (categoria, subcategorias, busca) e leituras cacheadas da vitrine
│   ├── cart/             # cookie do carrinho e conferência com preço/estoque atuais
│   ├── orders/           # rótulos de status, frete por bairro, mensagem do WhatsApp, filtros do painel
│   └── validation/       # schemas Zod compartilhados
├── config/site.ts        # dados públicos da loja
└── proxy.ts              # renova a sessão e protege rotas privadas (Next.js 16)
supabase/
├── migrations/           # schema, RLS e funções SQL (uma migration por fase)
├── tests/database/       # testes pgTAP de RLS e permissões, por papel (rodam no GitHub Actions)
├── seed.sql              # dados de desenvolvimento local
├── sample-catalog.sql    # produtos de exemplo
├── sample-subcategories.sql   # subcategorias de exemplo (cadernos, canetas)
└── sample-delivery-zones.sql  # bairros e taxas de exemplo
docs/backlog.md           # roadmap e decisões pendentes
```

## Modelo de dados (resumo)

`stores` → `store_settings` (1:1) · `stores` → `store_members` (1:N, papel da equipe) · `profiles` → `customer_addresses` (1:N) · `profiles` → `favorites` (N:N com `products`) · `categories` → `products` (1:N) · `categories` → `subcategories` (1:N) · `products` ↔ `subcategories` (N:N via `product_subcategories`) · `products` → `product_images` (1:N) · `stores` → `delivery_zones` (1:N) · `orders` → `order_items` (1:N, snapshot) · `orders` → `order_status_history` (1:N) · `orders` → `order_internal_notes` (1:N) · `orders` → `inventory_reservations` (1:N) · `products` → `inventory_movements` (1:N) · `audit_logs`.

Funções principais: `create_order`, `current_price_cents` (preço vigente, com promoção), `confirm_order`, `cancel_order`, `advance_order`, `adjust_stock`, `expire_reservations`, `available_stock`, `set_product_subcategories`, `staff_customers`, `staff_team`, `save_store_member`, `remove_store_member`, `has_store_role`.

## Segurança

- **RLS habilitado em todas as tabelas**: o cliente só lê os próprios endereços, favoritos e pedidos; o público só vê produtos e categorias ativos; a equipe vê os dados da loja conforme o papel
- Tabelas sensíveis (pedidos, estoque) **não têm política de escrita** — só mudam pelas funções SQL, que validam papel e regras
- A chave secreta do Supabase só existe em código de servidor e só é usada depois de validar a autorização
- Nenhum usuário consegue se autopromover, e o último proprietário ativo não pode ser removido
- O parâmetro `next` dos redirecionamentos só aceita caminhos internos (sem *open redirect*)
- Entradas de busca e filtros da URL são normalizadas e validadas antes de chegar ao banco
- Upload de imagens restrito a gerentes, com limite de 5 MB e formatos JPG/PNG/WebP/AVIF
- **Testes automáticos de RLS** (`supabase/tests/database`, pgTAP): visitante, cliente, atendente, gerente, gerente inativo, proprietário e developer, com isolamento entre clientes e entre lojas; também falham se uma tabela nova vier sem RLS ou se uma função `security definer` ficar sem `search_path` ou exposta ao visitante. Rodam a cada push em `supabase/**` (workflow *Testes do banco*)

## Rodando localmente

Pré-requisitos: Node.js 20+ e um projeto no [Supabase](https://supabase.com) (ou Docker para o Supabase local).

```bash
npm install
cp .env.example .env.local   # preencha com a URL e as chaves do seu projeto Supabase

npm run db:push    # aplica as migrations no projeto Supabase vinculado
npm run db:types   # gera os tipos TypeScript do banco
npm run dev        # http://localhost:3000
```

Com o Supabase local (Docker): `npm run db:start`, `npm run db:reset` (migrations + seed) e `npm run db:types`.

Para ter o que ver na vitrine, rode no SQL Editor do Supabase, nesta ordem, os scripts de exemplo [`supabase/sample-catalog.sql`](supabase/sample-catalog.sql) (produtos), [`supabase/sample-subcategories.sql`](supabase/sample-subcategories.sql) (subcategorias) e [`supabase/sample-delivery-zones.sql`](supabase/sample-delivery-zones.sql) (bairros, taxas e o WhatsApp da loja).

### Acessar o painel

O painel fica em **`/admin`** (ex.: http://localhost:3000/admin). Papéis: `operator` (Atendente), `manager` (Gerente), `owner` (Proprietário) e `developer` (Desenvolvimento — nível de proprietário durante o projeto; ver `src/lib/auth/permissions.ts`).

Depois que existe um proprietário, a equipe é gerenciada em **Painel → Equipe**. Só o **primeiro proprietário** precisa ser criado pelo SQL Editor do Supabase: crie a conta em `/cadastro` e rode o comando abaixo com o seu e-mail. **Se aparecer "No rows returned" e nada mudar, o e-mail não foi encontrado.**

```sql
insert into public.store_members (store_id, user_id, role)
select '00000000-0000-4000-8000-000000000001', id, 'owner'
from auth.users where email = 'email-da-pessoa@exemplo.com'
returning user_id, role;  -- deve devolver 1 linha
```

### Scripts

| Script | O que faz |
|---|---|
| `npm run dev` | servidor de desenvolvimento |
| `npm run build` | build de produção |
| `npm run lint` / `npm run typecheck` | qualidade |
| `npm run db:push` | aplica as migrations no projeto Supabase vinculado |
| `npm run db:types` | gera `src/lib/supabase/database.types.ts` |
| `npm run db:start` / `db:stop` | Supabase local |
| `npm run db:reset` | recria o banco local com migrations e seed |
| `npm run db:test` | testes pgTAP de RLS no Supabase local (Docker) |

## Roadmap de desenvolvimento

- [x] Fase 1 — Fundação do projeto
- [x] Fase 2 — Banco de dados e segurança (RLS)
- [x] Fase 3 — Catálogo
- [x] Fase 4 — Conta do cliente
- [x] Fase 5 — Carrinho e pedidos
- [x] Fase 6 — Estoque (reserva, confirmação, cancelamento e expiração)
- [x] Fase 7 — Painel administrativo (pedidos, produtos, categorias, estoque, clientes e equipe)
- [ ] Fase 8 — Campanhas e relatórios (cupons, promoções, regras de frete, indicadores, avaliações)
- [ ] Fase 9 — Qualidade e lançamento (testes, acessibilidade, LGPD, deploy com domínio próprio)
- [ ] Futuro — Pagamento online no próprio site

> O detalhamento de cada fase e as decisões pendentes com a loja estão em [`docs/backlog.md`](docs/backlog.md).

---

Projeto pessoal, desenvolvido para uso real e como peça de portfólio de desenvolvimento.
