# Backlog — Papelê

Derivado da *Especificação funcional e técnica v1.0* (09/11/2026). Marque `[x]` ao concluir.

## Fase 1 — Fundação
- [x] Projeto Next.js 16 (App Router) + TypeScript + Tailwind v4
- [x] shadcn/ui (Base UI), Lucide, Zod, React Hook Form, Recharts
- [x] Clientes Supabase (browser, server, admin) e `src/proxy.ts` para renovar a sessão
- [x] Tema vermelho + tipografia provisória (Fredoka/Nunito)
- [x] Rotas iniciais: `/`, `/produtos`, `/login`, `/cadastro`, `/admin`
- [x] Criar projeto no Supabase (nuvem) e preencher `.env.local`
- [x] Repositório no GitHub (branch principal: `main`)

## Fase 2 — Banco e segurança
- [x] Migration de fundação: stores, profiles, store_members, store_settings, categories, products, product_images, customer_addresses, audit_logs
- [x] RLS em todas as tabelas + `has_store_role()` + proteção do último proprietário
- [x] Bucket `product-images` com limite de tamanho/formato
- [x] Migration aplicada no projeto Supabase `papele` e tipos gerados (`npm run db:types`)
- [x] Testes de RLS manuais: isolamento entre clientes, sem auto-promoção, sem escrita no catálogo
- [x] Automatizar os testes de RLS (incluir papéis atendente/gerente) — `supabase/tests/database` + workflow *Testes do banco*

## Fase 3 — Catálogo
- [x] Listagem com paginação, busca (full-text pt, sem acento, por prefixo), filtro por categoria e ordenação
- [x] Página de produto (fotos, preço, disponibilidade, relacionados, favoritar)
- [x] Home com destaques, novidades e categorias (promoções entram na Fase 8)
- [x] Estados de carregamento/erro/vazio/sem estoque
- [ ] Favoritar direto do card na listagem (hoje só na página do produto)
- [x] Subcategorias com seleção múltipla (produto em várias; filtro = tem todas), tags na página do produto
- [x] Landing com identidade de papelaria, modo claro/escuro, animações leves (respeitam "reduzir movimento")
- [x] Paginação numerada no catálogo, nos pedidos do cliente e nos pedidos do painel
- [x] Acessibilidade: pular para o conteúdo, foco visível no TAB, menu mobile acessível, rótulos para leitor de tela
- [x] Mostrar/ocultar senha em todos os campos de senha (`TextField` com `type="password"`)
- [x] Botão "voltar ao topo" flutuante e arrastável (gruda na lateral mais próxima; posição salva no aparelho)
- [ ] Versão em inglês (textos da interface + conteúdo editável) — abordagem em discussão
- [ ] Preencher WhatsApp, telefone, e-mail, Instagram e horário reais em Painel → Loja (editáveis desde a migration `20261204000001_store_contact`)
- [x] Visual scrapbook: cards com etiqueta de preço/adesivo/carimbo, categorias em divisórias, faixa washi, títulos com rabisco, polaroid na página do produto, rodapé de papel rasgado
- [x] Catálogo fictício com ilustrações (`scripts/sample-catalog.mjs`, sku `EX-*`; `--remove` apaga)
- [ ] Trocar o catálogo fictício pelos produtos reais (cadastro em volume: importação de planilha/XML de NF-e + leitor de código de barras — aguardando saber o sistema da loja)
- [x] Ao alterar produto/estoque (painel, pedidos): `updateTag`/`revalidateTag("catalog")`

## Fase 4 — Conta do cliente
- [x] Cadastro (nome, e-mail, WhatsApp, senha + endereço completo) + login + recuperação de senha
- [x] Endereços com ViaCEP (preenche e mantém editável; fallback manual), múltiplos endereços e padrão
- [x] Favoritos (tabela + RLS + página; botão de favoritar entra no catálogo, Fase 3)
- [x] Área do cliente: /conta (dados), /conta/enderecos, /conta/favoritos
- [ ] Supabase: Site URL / Redirect URLs de produção e SMTP próprio antes do lançamento
- [ ] Template de e-mail com `token_hash` (link funciona em qualquer aparelho)

## Fase 5 — Carrinho e pedidos
- [x] Carrinho em cookie (visitante pode montar; login só no checkout), quantidades, remoção, ajuste ao estoque
- [x] Checkout: entrega × retirada; frete por bairro (`delivery_zones`) calculado no servidor
- [x] Tabelas orders / order_items / order_status_history com snapshots + RLS
- [x] Criação do pedido via `create_order` (`awaiting_confirmation`) → link do WhatsApp gerado a partir do pedido salvo
- [x] Área do cliente: /conta/pedidos e detalhe do pedido
- [ ] Cadastrar bairros/taxas reais e o WhatsApp da loja (hoje: `supabase/sample-delivery-zones.sql`)

## Fase 6 — Estoque
- [x] inventory_movements e inventory_reservations (+ `stock_quantity` só muda por função, com histórico)
- [x] Reserva atômica no `create_order` (prazo em `store_settings.reservation_minutes`, padrão 20 min)
- [x] `confirm_order`, `cancel_order`, `adjust_stock` e `expire_reservations` idempotentes; job pg_cron a cada minuto
- [x] Carrinho/checkout usam o estoque disponível (`available_stock`: físico − reservas)
- [x] Revalidar `catalog` ao confirmar/cancelar pedido e ajustar estoque
- [x] Vitrine mostra o selo de estoque pelo disponível ao vivo (físico − reservas), numa consulta por listagem por cima do cache

## Fase 7 — Painel administrativo
- [x] Layout do painel com navegação por permissão + visão geral (contagem de pedidos por etapa)
- [x] Pedidos: lista (abas, busca por nº/cliente, paginação), detalhe, confirmar/cancelar, avançar status (`advance_order`), observações internas, histórico, WhatsApp do cliente
- [x] Produtos: lista (busca, situação, categoria, paginação), cadastro/edição, fotos (envio direto ao Storage, redução no navegador, capa, ordem, texto alternativo), subcategorias
- [x] Categorias e subcategorias: criar, editar, ordenar, ocultar e remover (categoria só se vazia)
- [x] Estoque: físico/reservado/disponível, filtros "estoque baixo" e "esgotados", ajuste com motivo e histórico por produto
- [x] Clientes: lista (busca por nome/e-mail/telefone, pedidos, total gasto), detalhe com contato, endereços e pedidos
- [x] Atalho "Painel" na loja, visível só para a equipe
- [x] Gestão de equipe e papéis pelo painel (proprietário), com audit_logs; ninguém altera o próprio acesso
- [x] Escala de folgas (`/admin/folgas`): proprietário monta a semana, equipe consulta; envio da escala por e-mail (Resend)
- [x] Aviso de pedido novo no painel (contador no menu e na aba, aviso flutuante, som opcional; consulta a cada 20 s) e ações rápidas na lista (confirmar/avançar, WhatsApp, tempo de espera)
- [x] Visão geral como resumo do dia: fila de pedidos, pedidos de hoje × ontem (vendido e ticket médio só para `reports.financial`), quem folga hoje/amanhã, estoque baixo
- [x] Painel no celular (barra inferior + "Mais", pedidos e estoque em cartões)
- [x] Diálogos de confirmação no visual do site e avisos rápidos com "Desfazer" (escala, equipe, estoque)
- [x] Escala: copiar semana anterior, aviso de dia cheio, legenda com folgas na semana/mês
- [x] Busca geral do painel (Ctrl+K): páginas, pedidos, produtos e clientes por permissão; visual de papelaria no cabeçalho e fundo
- [x] Escala: preencher em ordem alfabética ou "pular um dia" (rodízio a partir da semana anterior); e-mail só da semana ou também das próximas já montadas
- [ ] **Ligar o envio da escala por e-mail — adiado: a loja ainda não tem domínio** (o código está pronto; hoje o botão aparece desativado)
  1. Comprar o domínio da loja (ex.: `.com.br` no Registro.br) — ver "Decisões pendentes"
  2. Criar conta no Resend (plano grátis: 3.000/mês, 100/dia) e verificar o domínio (registros DNS SPF/DKIM/MX que o Resend mostra)
  3. Criar a chave de API (Sending access) e preencher `RESEND_API_KEY` e `EMAIL_FROM="Papelê <escala@dominio>"` no `.env.local` e na Vercel
  4. Reiniciar o `npm run dev` / fazer redeploy na Vercel; conferir se a equipe tem e-mail cadastrado

## Fase 8 — Campanhas e relatórios
- [x] Promoções por produto: preço promocional com período opcional (dias inteiros, fuso da loja); cobrado via `current_price_cents()` no `create_order`; vitrine mostra "de/por" e % de desconto
- [ ] Cupons e descontos gerais (depende da decisão de acumulação)
- [ ] Vitrine: filtro/página "Promoções"
- [ ] Regras de frete além do bairro (frete grátis acima de X, prioridade entre regras)
- [ ] Indicadores por papel; avaliações e moderação

## Futuro
- [ ] Pagamento online no próprio site (por enquanto o pedido é finalizado pelo WhatsApp)

## Fase 9 — Qualidade e lançamento
- [ ] Restringir o papel `developer` (preencher `DEVELOPER_DENIED` + espelhar no banco) e cadastrar o proprietário real
- [ ] Testes, acessibilidade, responsividade, revisão de segurança, LGPD
- [ ] Conteúdo real e publicação

## Decisões pendentes (spec §15) — confirmar com a loja
- [ ] Fonte, paleta completa, domínio, INPI — o domínio também destrava o envio de e-mails (Fase 7)
- [ ] Endereço e WhatsApp comercial — endereço hoje é FICTÍCIO ("Rua das Papoulas, 123…"); o real é editado em Painel → Loja
- [ ] Tarifas reais por bairro (modelo decidido: tabela por bairro) e prioridade entre regras de frete
- [ ] Acumulação de cupom × promoção × desconto geral
- [ ] Horário comercial: só informa ou bloqueia pedidos?
- [x] Lista de status do pedido: aguardando confirmação → confirmado → em preparo → pronto para retirada / saiu para entrega → concluído; cancelado antes de concluído (transições validadas na Fase 7)
- [x] Reserva expirada: libera o estoque, mas o pedido segue "aguardando confirmação"; a equipe ainda pode confirmar se houver estoque
- [ ] Quem pode avaliar e como moderar
- [ ] CEPs incompletos / bairros com nomes divergentes
- [ ] Quem da equipe terá cada papel
