# Papelê

Loja virtual da papelaria Papelê: catálogo, carrinho, pedidos finalizados pelo WhatsApp e painel administrativo.

## Requisitos
- Node.js 20+
- Docker (para o Supabase local) — ou um projeto no [Supabase](https://supabase.com)

## Primeiros passos

```bash
npm install
cp .env.example .env.local

# Supabase local (precisa do Docker)
npm run db:start        # sobe o Supabase e mostra URL e chaves
npm run db:reset        # aplica migrations + seed
npm run db:types        # gera os tipos TypeScript do banco

npm run dev             # http://localhost:3000
```

Preencha o `.env.local` com a URL, a *publishable key* e a *secret key* exibidas por `npx supabase status`.

### Adicionar alguém à equipe
Papéis: `operator` (Atendente), `manager` (Gerente), `owner` (Proprietário) e `developer`
(Desenvolvimento — nível de proprietário durante o projeto; ver `src/lib/auth/permissions.ts`).

A pessoa precisa ter criado a conta em `/cadastro`. Depois, no SQL Editor do Supabase,
troque o e-mail e o papel. **Se aparecer "No rows returned" e nada mudar, o e-mail não foi encontrado.**

```sql
insert into public.store_members (store_id, user_id, role)
select '00000000-0000-4000-8000-000000000001', id, 'owner'
from auth.users where email = 'email-da-pessoa@exemplo.com'
returning user_id, role;  -- deve devolver 1 linha
```

## Estrutura

```
src/
  app/
    (loja)/        vitrine pública (/, /produtos, ...)
    (auth)/        /login, /cadastro
    admin/         painel (protegido por papel)
  components/
    ui/            componentes shadcn
    layout/        cabeçalho, rodapé
  config/          dados públicos da loja
  lib/
    supabase/      clientes (browser, server, admin) e renovação de sessão
    auth/          sessão e papéis (requireUser, requireStaff)
  proxy.ts         renova a sessão e protege rotas privadas
supabase/
  migrations/      schema + RLS
  seed.sql         dados de desenvolvimento
docs/backlog.md    roadmap e decisões pendentes
```

## Scripts
| Script | O que faz |
|---|---|
| `npm run dev` | servidor de desenvolvimento |
| `npm run build` | build de produção |
| `npm run lint` / `npm run typecheck` | qualidade |
| `npm run db:start` / `db:stop` | Supabase local |
| `npm run db:reset` | recria o banco local com migrations e seed |
| `npm run db:types` | gera `src/lib/supabase/database.types.ts` |
