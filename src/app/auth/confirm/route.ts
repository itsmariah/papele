import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { safeNext } from "@/lib/auth/redirect";
import { createClient } from "@/lib/supabase/server";

/**
 * Destino dos links enviados por e-mail (confirmação de cadastro e recuperação de senha).
 * Aceita os dois formatos do Supabase:
 *  - `?code=...`                 (padrão, PKCE — funciona no mesmo navegador do cadastro)
 *  - `?token_hash=...&type=...`  (template de e-mail customizado — funciona em qualquer aparelho)
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const next = safeNext(params.get("next"), "/conta");
  const code = params.get("code");
  const tokenHash = params.get("token_hash");
  const type = params.get("type") as EmailOtpType | null;

  const supabase = await createClient();
  let ok = false;

  if (code) {
    ok = !(await supabase.auth.exchangeCodeForSession(code)).error;
  } else if (tokenHash && type) {
    ok = !(await supabase.auth.verifyOtp({ type, token_hash: tokenHash })).error;
  }

  if (ok) return NextResponse.redirect(new URL(next, request.url));

  // Ex.: link aberto em outro aparelho. O e-mail pode já ter sido confirmado
  // pelo Supabase, então orientamos a pessoa a simplesmente entrar.
  const fallback = new URL("/login", request.url);
  fallback.searchParams.set("aviso", "link-invalido");
  return NextResponse.redirect(fallback);
}
