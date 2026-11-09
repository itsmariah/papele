import "server-only";
import { z } from "zod";

/** Variáveis exclusivas do servidor. Nunca importar em componentes de cliente. */
const serverSchema = z.object({
  SUPABASE_SECRET_KEY: z.string().min(1),
  STORE_SLUG: z.string().min(1).default("papele"),
});

export function getServerEnv() {
  const parsed = serverSchema.safeParse({
    SUPABASE_SECRET_KEY: process.env.SUPABASE_SECRET_KEY,
    STORE_SLUG: process.env.STORE_SLUG,
  });
  if (!parsed.success) {
    throw new Error("Variáveis de servidor ausentes. Confira SUPABASE_SECRET_KEY no .env.local.");
  }
  return parsed.data;
}
