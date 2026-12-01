// Equipe FICTÍCIA para testar o painel (escala de folgas, equipe, permissões por papel).
//
//   node --env-file=.env.local scripts/sample-team.mjs            cria/atualiza as contas de teste
//   node --env-file=.env.local scripts/sample-team.mjs --remove   apaga todas as contas de teste
//
// Usa a chave secreta (ignora o RLS): rodar só na máquina de desenvolvimento.
// As contas nascem com o e-mail já confirmado (não depende da configuração de "Confirm email").
// E-mails @resend.dev são endereços de teste do Resend: o envio da escala "entrega" sem
// mandar nada de verdade e sem prejudicar a reputação do domínio.

import { createClient } from "@supabase/supabase-js";

const PASSWORD = "Teste@1234";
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
];

const emailOf = (alias) => `delivered+papele-${alias}@${DOMAIN}`;

const { NEXT_PUBLIC_SUPABASE_URL: url, SUPABASE_SECRET_KEY: key, STORE_SLUG: slug } = process.env;
if (!url || !key || !slug) {
  console.error("Faltam NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY ou STORE_SLUG (use --env-file=.env.local).");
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

  if (process.argv.includes("--remove")) {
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

  for (const [alias, fullName, role] of TEAM) {
    const email = emailOf(alias);
    let user = existing.get(email);
    if (!user) {
      const { data, error } = await db.auth.admin.createUser({
        email,
        password: PASSWORD,
        email_confirm: true,
        user_metadata: { full_name: fullName, phone: "11999990000" },
      });
      if (error) throw new Error(`${email}: ${error.message}`);
      user = data.user;
    }
    const { error } = await db
      .from("store_members")
      .upsert({ store_id: store.id, user_id: user.id, role, active: true }, { onConflict: "store_id,user_id" });
    if (error) throw new Error(`${email} (equipe): ${error.message}`);
    console.log(`✓ ${fullName.padEnd(12)} ${role.padEnd(9)} ${email}`);
  }
  console.log(`\nSenha de todas: ${PASSWORD}`);
}

main().catch((error) => {
  console.error(error.message ?? error);
  process.exit(1);
});
