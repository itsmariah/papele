import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { getPublicEnv } from "@/lib/env";
import type { Database } from "./database.types";

/**
 * Cliente para Server Components, Server Actions e Route Handlers.
 * Usa a sessão do usuário (cookies), portanto respeita as políticas RLS.
 */
export async function createClient() {
  // cookies() primeiro: marca a rota como dinâmica antes de qualquer outra leitura.
  const cookieStore = await cookies();
  // O auth do Supabase usa Date.now() (validade do token). Com partialPrefetching os
  // cookies já existem no prefetch, então connection() adia tudo para a requisição real.
  await connection();
  const env = getPublicEnv();

  return createServerClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options),
          );
        } catch {
          // Chamado de um Server Component: cookies são somente leitura.
          // O proxy (src/proxy.ts) já cuida de renovar a sessão.
        }
      },
    },
  });
}
