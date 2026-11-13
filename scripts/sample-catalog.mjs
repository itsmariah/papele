// Catálogo FICTÍCIO para testar o layout da vitrine: produtos + ilustrações geradas.
//
//   node --env-file=.env.local scripts/sample-catalog.mjs            cria/atualiza produtos e fotos
//   node --env-file=.env.local scripts/sample-catalog.mjs --force    refaz as fotos dos produtos de exemplo
//   node --env-file=.env.local scripts/sample-catalog.mjs --remove   apaga todos os produtos de exemplo (sku EX-*)
//   node scripts/sample-catalog.mjs --preview <pasta>                só gera as imagens localmente (sem banco)
//
// Usa a chave secreta (ignora o RLS): rodar só na máquina de desenvolvimento.
// Produtos de exemplo têm sku "EX-###". O estoque só é definido na criação (depois, só pelo painel).

import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { createClient } from "@supabase/supabase-js";
import sharp from "sharp";
import { renderArt } from "./sample-art.mjs";

const RED = "#e85d5d", YELLOW = "#ffd166", MINT = "#6cc3a0", SKY = "#8fd3f4", LILAC = "#9b8cf2",
  PINK = "#f29ca3", NAVY = "#33334d", BLUE = "#3a6ea5", ORANGE = "#f4a259", GREEN = "#3f8f72";
const BG = { pink: "#fde6e3", yellow: "#fdf1d2", mint: "#def3e9", sky: "#e1f0fa", lilac: "#ebe7fb", cream: "#fbf1e2" };

// [sku, categoria, nome, slug, descrição, preço (centavos), estoque, destaque, subcategorias, desenho, cores]
const PRODUCTS = [
  // Cadernos
  ["EX-001", "cadernos", "Caderno universitário 10 matérias", "caderno-universitario-10-materias", "Capa dura, 200 folhas pautadas, espiral.", 3290, 40, true, ["espiral", "10-materias", "pautado"], "spiralNotebook", { bg: BG.pink, cover: RED, accent: YELLOW }],
  ["EX-002", "cadernos", "Caderno brochura 96 folhas", "caderno-brochura-96-folhas", "Ideal para anotações rápidas.", 890, 3, false, ["1-materia", "pautado"], "brochureNotebook", { bg: BG.mint, cover: MINT, spine: GREEN }],
  ["EX-003", "cadernos", "Caderno de desenho A4", "caderno-de-desenho-a4", "Folhas lisas de 120 g/m².", 1590, 0, false, ["espiral", "sem-pauta"], "sketchbook", { bg: BG.sky, cover: NAVY }],
  ["EX-013", "cadernos", "Caderno inteligente lilás", "caderno-inteligente-lilas", "Folhas removíveis e reposicionáveis. 80 folhas pautadas.", 8990, 9, true, ["inteligente", "argolado", "pautado"], "binder", { bg: BG.lilac, cover: LILAC, label: YELLOW }],
  ["EX-014", "cadernos", "Caderno quadriculado 1 matéria", "caderno-quadriculado-1-materia", "Quadriculado 5 mm, ótimo para matemática e bullet journal.", 1490, 22, false, ["espiral", "1-materia", "quadriculado"], "spiralNotebook", { bg: BG.sky, cover: SKY, accent: BLUE }],
  ["EX-015", "cadernos", "Caderno de caligrafia", "caderno-de-caligrafia", "48 folhas com pauta dupla para treinar a letra.", 690, 35, false, ["caligrafia", "1-materia"], "brochureNotebook", { bg: BG.yellow, cover: YELLOW, spine: ORANGE }],
  ["EX-016", "cadernos", "Caderno 12 matérias floral", "caderno-12-materias-floral", "Capa com estampa floral, 240 folhas e divisórias.", 3990, 14, true, ["espiral", "12-materias", "pautado"], "spiralNotebook", { bg: BG.pink, cover: PINK, accent: MINT }],
  ["EX-017", "cadernos", "Fichário A4 azul-marinho", "fichario-a4-azul-marinho", "4 argolas, capa dura. Acompanha 96 folhas.", 5490, 4, false, ["argolado"], "binder", { bg: BG.sky, cover: BLUE, label: "#fff" }],
  ["EX-018", "cadernos", "Sketchbook pôr do sol", "sketchbook-por-do-sol", "Papel 150 g/m², 60 folhas, espiral no topo.", 2790, 11, false, ["espiral", "sem-pauta"], "sketchbook", { bg: BG.yellow, cover: ORANGE, sun: YELLOW, hill: RED }],

  // Canetas e lápis
  ["EX-004", "canetas", "Caneta esferográfica azul (cx. 50)", "caneta-esferografica-azul-cx-50", "Ponta média 1.0 mm.", 4490, 12, true, ["esferografica"], "pens", { bg: BG.sky, colors: [BLUE, BLUE, BLUE] }],
  ["EX-005", "canetas", "Lápis grafite nº 2 (cx. 12)", "lapis-grafite-n2-cx-12", "Madeira reflorestada.", 1290, 25, false, ["lapis"], "pencilBox", { bg: BG.yellow, colors: [YELLOW], box: GREEN }],
  ["EX-006", "canetas", "Marca-texto pastel (5 cores)", "marca-texto-pastel-5-cores", "Tinta à base de água, não mancha o verso.", 2490, 8, true, ["marca-texto", "ponta-grossa"], "highlighters", { bg: BG.cream, colors: [PINK, YELLOW, MINT, SKY, LILAC] }],
  ["EX-019", "canetas", "Canetas gel coloridas (6 un.)", "canetas-gel-coloridas-6-un", "Ponta 0.7 mm, cores vivas e secagem rápida.", 2990, 18, true, ["gel", "ponta-fina"], "gelPens", { bg: BG.lilac, colors: [RED, ORANGE, YELLOW, MINT, BLUE, LILAC] }],
  ["EX-020", "canetas", "Lápis de cor (cx. 24)", "lapis-de-cor-cx-24", "Cores intensas e macias, com apontador.", 3490, 2, false, ["lapis"], "pencilBox", { bg: BG.pink, colors: [RED, ORANGE, YELLOW, MINT, BLUE, LILAC], box: SKY }],
  ["EX-021", "canetas", "Canetinhas hidrográficas (12 cores)", "canetinhas-hidrograficas-12-cores", "Lavável, ponta média. Ideal para colorir.", 1890, 30, false, ["hidrografica"], "markers", { bg: BG.mint, colors: [RED, ORANGE, YELLOW, MINT, SKY, BLUE, LILAC, PINK] }],
  ["EX-022", "canetas", "Caneta ponta fina preta 0.4", "caneta-ponta-fina-preta-04", "Traço preciso para escrita e desenho técnico.", 790, 45, false, ["ponta-fina"], "pens", { bg: BG.cream, colors: [NAVY, NAVY, NAVY] }],
  ["EX-023", "canetas", "Marca-texto neon (4 cores)", "marca-texto-neon-4-cores", "Cores fluorescentes, ponta chanfrada.", 1690, 0, false, ["marca-texto"], "highlighters", { bg: BG.yellow, colors: ["#f9e04b", "#7de07a", "#ff8fb1", "#ffb347"] }],
  ["EX-024", "canetas", "Kit canetas pastel (3 un.)", "kit-canetas-pastel-3-un", "Esferográficas com corpo e tinta em tons pastel.", 1290, 16, false, ["esferografica"], "pens", { bg: BG.pink, colors: [PINK, MINT, LILAC] }],

  // Material escolar
  ["EX-007", "escolar", "Estojo triplo", "estojo-triplo", "Três compartimentos com zíper.", 3990, 6, false, [], "pencilCase", { bg: BG.lilac, body: LILAC }],
  ["EX-008", "escolar", "Kit régua, esquadro e transferidor", "kit-regua-esquadro-transferidor", "Acrílico cristal.", 990, 30, false, [], "rulerSet", { bg: BG.cream }],
  ["EX-025", "escolar", "Mochila escolar vermelha", "mochila-escolar-vermelha", "Bolso frontal, alças acolchoadas, cabe caderno universitário.", 15990, 5, true, [], "backpack", { bg: BG.pink, body: RED, pocket: YELLOW }],
  ["EX-026", "escolar", "Tesoura escolar sem ponta", "tesoura-escolar-sem-ponta", "Lâmina de inox, ideal para crianças.", 650, 40, false, [], "scissors", { bg: BG.sky, handle: BLUE }],
  ["EX-027", "escolar", "Cola em bastão 40 g", "cola-em-bastao-40g", "Não tóxica, secagem rápida, não enruga o papel.", 890, 50, false, [], "glueStick", { bg: BG.mint, body: MINT, cap: RED }],
  ["EX-028", "escolar", "Borracha e apontador", "borracha-e-apontador", "Kit com borracha macia e apontador com depósito.", 590, 4, false, [], "eraserSharpener", { bg: BG.yellow }],
  ["EX-029", "escolar", "Aquarela escolar (12 cores)", "aquarela-escolar-12-cores", "Pastilhas com pincel incluso.", 2290, 13, false, [], "paintSet", { bg: BG.cream, colors: [RED, ORANGE, YELLOW, "#c7e36b", MINT, GREEN, SKY, BLUE, LILAC, PINK, "#a9744f", NAVY] }],
  ["EX-030", "escolar", "Estojo box menta", "estojo-box-menta", "Grande, com divisória interna.", 4590, 0, false, [], "pencilCase", { bg: BG.mint, body: MINT, accent: "#fff", pull: NAVY }],

  // Escritório
  ["EX-009", "escritorio", "Grampeador de mesa 26/6", "grampeador-de-mesa-26-6", "Grampeia até 25 folhas.", 2790, 4, false, [], "stapler", { bg: BG.pink, body: RED }],
  ["EX-010", "escritorio", "Papel sulfite A4 (500 folhas)", "papel-sulfite-a4-500-folhas", "75 g/m², branco.", 3490, 50, true, [], "paperReam", { bg: BG.sky, wrap: SKY }],
  ["EX-031", "escritorio", "Bloco adesivo colorido (3 un.)", "bloco-adesivo-colorido-3-un", "76 × 76 mm, 100 folhas cada.", 1490, 28, false, [], "stickyNotes", { bg: BG.yellow, colors: [SKY, PINK, YELLOW] }],
  ["EX-032", "escritorio", "Clipes coloridos (cx. 100)", "clipes-coloridos-cx-100", "Nº 2/0, revestidos em vinil.", 690, 60, false, [], "paperClips", { bg: BG.cream }],
  ["EX-033", "escritorio", "Pasta com elástico verde", "pasta-com-elastico-verde", "Polipropileno, tamanho ofício.", 590, 3, false, [], "folder", { bg: BG.mint, body: MINT }],
  ["EX-034", "escritorio", "Calculadora de mesa", "calculadora-de-mesa", "12 dígitos, solar e bateria.", 3290, 7, false, [], "calculator", { bg: BG.sky, body: SKY }],
  ["EX-035", "escritorio", "Pasta com elástico lilás", "pasta-com-elastico-lilas", "Polipropileno, tamanho ofício.", 590, 20, false, [], "folder", { bg: BG.lilac, body: LILAC, band: NAVY }],

  // Presentes
  ["EX-011", "presentes", "Agenda 2027 floral", "agenda-2027-floral", "Uma página por dia, com elástico.", 5490, 10, true, [], "agenda", { bg: BG.pink, cover: PINK }],
  ["EX-012", "presentes", "Kit papelaria fofa", "kit-papelaria-fofa", "Bloquinho, adesivos, caneta e clipes.", 4290, 0, false, [], "giftBox", { bg: BG.lilac, box: LILAC }],
  ["EX-036", "presentes", "Fitas washi tape (3 un.)", "fitas-washi-tape-3-un", "Decorativas, fáceis de rasgar e reposicionar.", 1990, 24, true, [], "washiRolls", { bg: BG.cream }],
  ["EX-037", "presentes", "Caneca corações", "caneca-coracoes", "Porcelana, 300 ml. Vai bem com uma agenda nova.", 3990, 8, false, [], "mug", { bg: BG.pink }],
  ["EX-038", "presentes", "Agenda 2027 noite estrelada", "agenda-2027-noite-estrelada", "Semanal, capa dura com elástico.", 4990, 6, false, [], "agenda", { bg: BG.sky, cover: NAVY, band: YELLOW, flower: SKY }],
  ["EX-039", "presentes", "Caixa presente surpresa", "caixa-presente-surpresa", "Mimos de papelaria selecionados pela loja.", 6990, 3, false, [], "giftBox", { bg: BG.yellow, box: RED, ribbon: YELLOW }],
  ["EX-040", "presentes", "Kit washi tape pastel", "kit-washi-tape-pastel", "Três rolos em tons suaves.", 2490, 15, false, [], "washiRolls", { bg: BG.mint, colors: [MINT, YELLOW, LILAC] }],
].map(([sku, category, name, slug, description, price_cents, stock, featured, subs, art, colors]) => ({
  sku, category, name, slug, description, price_cents, stock, featured, subs, art, colors,
}));

const toWebp = (p) => sharp(Buffer.from(renderArt(p.art, p.colors))).webp({ quality: 86 }).toBuffer();

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);

if (flag("--preview")) {
  const dir = args[args.indexOf("--preview") + 1];
  if (!dir) throw new Error("Informe a pasta: --preview <pasta>");
  await mkdir(dir, { recursive: true });
  const tiles = [];
  for (const p of PRODUCTS) {
    const png = await sharp(Buffer.from(renderArt(p.art, p.colors))).resize(200, 200).png().toBuffer();
    tiles.push(png);
  }
  const cols = 8;
  const sheet = sharp({
    create: { width: cols * 200, height: Math.ceil(tiles.length / cols) * 200, channels: 3, background: "#ffffff" },
  }).composite(tiles.map((input, i) => ({ input, left: (i % cols) * 200, top: Math.floor(i / cols) * 200 })));
  await writeFile(join(dir, "contact-sheet.png"), await sheet.png().toBuffer());
  console.log(`Prévia salva em ${join(dir, "contact-sheet.png")} (${tiles.length} produtos)`);
  process.exit(0);
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY;
const storeSlug = process.env.STORE_SLUG || "papele";
if (!url || !key) throw new Error("Faltam NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SECRET_KEY (rode com --env-file=.env.local).");

const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
const must = ({ data, error }, what) => {
  if (error) throw new Error(`${what}: ${error.message}`);
  return data;
};

const store = must(await db.from("stores").select("id").eq("slug", storeSlug).single(), "loja");
const bucket = db.storage.from("product-images");

if (flag("--remove")) {
  const rows = must(await db.from("products").select("id").eq("store_id", store.id).like("sku", "EX-%"), "produtos");
  for (const { id } of rows) {
    const files = must(await bucket.list(`${store.id}/${id}`), "fotos");
    if (files.length) must(await bucket.remove(files.map((f) => `${store.id}/${id}/${f.name}`)), "remover fotos");
  }
  // Pedidos de teste com esses produtos impedem a exclusão (histórico de pedidos é preservado).
  const { error } = await db.from("products").delete().eq("store_id", store.id).like("sku", "EX-%");
  if (error) throw new Error(`Não foi possível apagar (há pedidos com esses produtos?): ${error.message}`);
  console.log(`${rows.length} produtos de exemplo removidos.`);
  process.exit(0);
}

const categories = new Map(
  must(await db.from("categories").select("id, slug").eq("store_id", store.id), "categorias").map((c) => [c.slug, c.id]),
);
// Subcategorias de exemplo (as mesmas de supabase/sample-subcategories.sql); não mexe nas que já existem.
const SUBCATEGORIES = {
  cadernos: ["Espiral", "Argolado / fichário:argolado", "Inteligente", "1 matéria:1-materia", "10 matérias:10-materias",
    "12 matérias:12-materias", "Pautado", "Sem pauta:sem-pauta", "Quadriculado", "Caligrafia", "Meia pauta:meia-pauta"],
  canetas: ["Esferográfica:esferografica", "Gel", "Ponta fina:ponta-fina", "Ponta grossa:ponta-grossa",
    "Hidrográfica:hidrografica", "Marca-texto:marca-texto", "Lápis:lapis"],
};
const subRows = Object.entries(SUBCATEGORIES).flatMap(([cat, list]) =>
  categories.has(cat)
    ? list.map((entry, i) => {
        const [name, slug = name.toLowerCase()] = entry.split(":");
        return { store_id: store.id, category_id: categories.get(cat), name, slug, position: i + 1 };
      })
    : [],
);
must(await db.from("subcategories").upsert(subRows, { onConflict: "category_id,slug", ignoreDuplicates: true }), "criar subcategorias");
const subcategories = must(await db.from("subcategories").select("id, slug, category_id").eq("store_id", store.id), "subcategorias");
const existing = new Map(
  must(await db.from("products").select("id, slug, product_images(id, storage_path)").eq("store_id", store.id), "produtos").map((p) => [p.slug, p]),
);

let created = 0, updated = 0, photos = 0;
for (const [i, p] of PRODUCTS.entries()) {
  const categoryId = categories.get(p.category);
  if (!categoryId) {
    console.warn(`! categoria "${p.category}" não existe: ${p.name} ignorado`);
    continue;
  }
  const fields = {
    store_id: store.id, category_id: categoryId, name: p.name, sku: p.sku, description: p.description,
    price_cents: p.price_cents, featured: p.featured, status: "active", low_stock_threshold: 5,
  };

  let product = existing.get(p.slug);
  if (product) {
    must(await db.from("products").update(fields).eq("id", product.id), `atualizar ${p.slug}`);
    updated++;
  } else {
    // created_at escalonado para "Novidades" ter uma ordem estável.
    const createdAt = new Date(Date.now() - (PRODUCTS.length - i) * 3600_000).toISOString();
    product = must(
      await db.from("products").insert({ ...fields, slug: p.slug, stock_quantity: p.stock, created_at: createdAt }).select("id").single(),
      `criar ${p.slug}`,
    );
    product.product_images = [];
    created++;
  }

  if (p.subs.length) {
    const links = subcategories
      .filter((s) => s.category_id === categoryId && p.subs.includes(s.slug))
      .map((s) => ({ product_id: product.id, subcategory_id: s.id }));
    if (links.length) must(await db.from("product_subcategories").upsert(links, { ignoreDuplicates: true }), `subcategorias ${p.slug}`);
  }

  if (product.product_images.length && !flag("--force")) continue;
  if (product.product_images.length) {
    must(await bucket.remove(product.product_images.map((img) => img.storage_path)), `remover fotos ${p.slug}`);
    must(await db.from("product_images").delete().eq("product_id", product.id), `remover fotos ${p.slug}`);
  }
  const path = `${store.id}/${product.id}/exemplo-${Date.now().toString(36)}.webp`;
  must(await bucket.upload(path, await toWebp(p), { contentType: "image/webp", cacheControl: "31536000", upsert: true }), `enviar foto ${p.slug}`);
  must(
    await db.from("product_images").insert({ store_id: store.id, product_id: product.id, storage_path: path, alt_text: `Ilustração: ${p.name}`, position: 0 }),
    `salvar foto ${p.slug}`,
  );
  photos++;
}

console.log(`Pronto: ${created} criados, ${updated} atualizados, ${photos} fotos enviadas.`);
console.log("Se o `next dev` já estava rodando, reinicie-o para a vitrine sair do cache.");
