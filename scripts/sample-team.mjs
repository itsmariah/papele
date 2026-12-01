// Equipe e clientes FICTÍCIOS para testar o painel (escala, equipe, permissões) e fazer pedidos.
//
//   node --env-file=.env.local scripts/sample-team.mjs            cria/atualiza as contas de teste
//   node --env-file=.env.local scripts/sample-team.mjs --remove   apaga todas as contas de teste
//
// Usa a chave secreta (ignora o RLS): rodar só na máquina de desenvolvimento.
// As contas nascem com o e-mail já confirmado (não depende da configuração de "Confirm email").
// A senha vem de SAMPLE_TEAM_PASSWORD (.env.local, fora do Git): há uma conta de proprietário,
// então NUNCA deixe a senha no código. Rodar de novo troca a senha das contas que já existem.
// Telefones são fixos começando com 0 (não existem): o WhatsApp do painel não chega em ninguém real.
// E-mails @resend.dev são endereços de teste do Resend: o envio da escala "entrega" sem
// mandar nada de verdade e sem prejudicar a reputação do domínio.

import { createClient } from "@supabase/supabase-js";

const DOMAIN = "resend.dev";

// [apelido do e-mail, nome, papel]
const TEAM = [
  ["ana", "Ana Teste", "operator"],
  ["bruno", "Bruno Teste", "operator"],
  ["carla", "Carla Teste", "operator"],
  ["diego", "Diego Teste", "manager"],
  ["elisa", "Elisa Teste", "owner"],
  ["fabio", "Fábio Teste", "operator"],
  ["gabi", "Gabi Teste", "operator"],
  ["hugo", "Hugo Teste", "operator"],
  ["iara", "Iara Teste", "manager"],
  ["joao", "João Teste", "operator"],
  ["karen", "Karen Teste", "operator"],
];

// Clientes (sem acesso ao painel), com endereço padrão para entrega.
// Bairros de supabase/sample-delivery-zones.sql; Mangabeira fica FORA da área (testa esse caso).
// [apelido, nome, bairro, CEP, rua, número]
const CUSTOMERS = [
  ["cliente-lara", "Lara Cliente", "Manaíra", "58038-000", "Rua das Acácias", "120"],
  ["cliente-mateus", "Mateus Cliente", "Tambaú", "58039-000", "Avenida das Gaivotas", "45"],
  ["cliente-nina", "Nina Cliente", "Bessa", "58035-000", "Rua dos Corais", "310"],
  ["cliente-otavio", "Otávio Cliente", "Centro", "58010-000", "Rua do Papel", "88"],
  ["cliente-paula", "Paula Cliente", "Mangabeira", "58055-000", "Rua das Mangueiras", "7"],
];

/** Telefone fictício e inválido para WhatsApp: (83) 0000-00NN. */
const fakePhone = (i) => `830000${String(i).padStart(4, "0")}`;

const emailOf = (alias) => `delivered+papele-${alias}@${DOMAIN}`;

const {
  NEXT_PUBLIC_SUPABASE_URL: url,
  SUPABASE_SECRET_KEY: key,
  STORE_SLUG: slug,
  SAMPLE_TEAM_PASSWORD: password,
} = process.env;
if (!url || !key || !slug) {
  console.error("Faltam NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY ou STORE_SLUG (use --env-file=.env.local).");
  process.exit(1);
}
const removing = process.argv.includes("--remove");
if (!removing && (!password || password.length < 12)) {
  console.error("Defina SAMPLE_TEAM_PASSWORD no .env.local (mínimo 12 caracteres; uma das contas é proprietária).");
  process.exit(1);
}
const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

/** Todas as contas de teste já existentes, por e-mail. */
async function existingTestUsers() {
  const found = new Map();
  for (let page = 1; ; page++) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw error;
    for (const u of data.users) if (u.email?.startsWith("delivered+papele-")) found.set(u.email, u);
    if (data.users.length < 1000) return found;
  }
}

async function main() {
  const existing = await existingTestUsers();

  if (removing) {
    // Apagar o usuário remove em cascata perfil, vínculo com a loja e folgas.
    for (const u of existing.values()) {
      const { error } = await db.auth.admin.deleteUser(u.id);
      console.log(error ? `✗ ${u.email}: ${error.message}` : `− ${u.email}`);
    }
    console.log(`${existing.size} conta(s) de teste removida(s).`);
    return;
  }

  const { data: store, error: storeError } = await db.from("stores").select("id").eq("slug", slug).single();
  if (storeError || !store) throw new Error(`Loja "${slug}" não encontrada.`);

  /** Cria a conta (confirmada) ou, se já existe, aplica a senha atual e o telefone fictício. */
  async function ensureUser(email, metadata) {
    const found = existing.get(email);
    if (!found) {
      const { data, error } = await db.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: metadata });
      if (error) throw new Error(`${email}: ${error.message}`);
      return data.user;
    }
    // Conta já existia: aplica a senha atual do .env.local (invalida senhas antigas).
    const { error } = await db.auth.admin.updateUserById(found.id, { password });
    if (error) throw new Error(`${email} (senha): ${error.message}`);
    await db.from("profiles").update({ phone: metadata.phone }).eq("id", found.id);
    return found;
  }

  console.log("Equipe:");
  for (const [i, [alias, fullName, role]] of TEAM.entries()) {
    const email = emailOf(alias);
    const user = await ensureUser(email, { full_name: fullName, phone: fakePhone(i + 1) });
    const { error } = await db
      .from("store_members")
      .upsert({ store_id: store.id, user_id: user.id, role, active: true }, { onConflict: "store_id,user_id" });
    if (error) throw new Error(`${email} (equipe): ${error.message}`);
    console.log(`✓ ${fullName.padEnd(14)} ${role.padEnd(9)} ${email}`);
  }

  console.log("\nClientes:");
  for (const [i, [alias, fullName, neighborhood, cep, street, number]] of CUSTOMERS.entries()) {
    const email = emailOf(alias);
    // O trigger handle_new_user cria o perfil e o endereço padrão a partir dos metadados.
    await ensureUser(email, {
      full_name: fullName,
      phone: fakePhone(100 + i),
      address: {
        label: "Casa",
        cep,
        street,
        number,
        complement: "Casa",
        neighborhood,
        city: "João Pessoa",
        state: "PB",
        reference: "Endereço fictício de teste",
      },
    });
    console.log(`✓ ${fullName.padEnd(14)} ${neighborhood.padEnd(10)} ${email}`);
  }
  console.log("\nSenha de todas: a de SAMPLE_TEAM_PASSWORD no .env.local.");
}

main().catch((error) => {
  console.error(error.message ?? error);
  process.exit(1);
});
