import "server-only";
import { z } from "zod";

/**
 * Envio de e-mails transacionais pelo Resend (https://resend.com), via API HTTP.
 * Configuração (.env.local / Vercel):
 *   RESEND_API_KEY=re_...
 *   EMAIL_FROM="Papelê <escala@seudominio.com.br>"   (domínio verificado no Resend)
 */
const emailEnvSchema = z.object({
  RESEND_API_KEY: z.string().min(1),
  EMAIL_FROM: z.string().min(3),
});

export const isEmailConfigured = () =>
  emailEnvSchema.safeParse({ RESEND_API_KEY: process.env.RESEND_API_KEY, EMAIL_FROM: process.env.EMAIL_FROM }).success;

export type EmailMessage = { to: string; subject: string; html: string; text: string };

/**
 * Envia um e-mail separado para cada destinatário (ninguém vê o endereço dos outros).
 * Devolve `false` se o serviço não estiver configurado ou recusar o envio.
 */
export async function sendEmails(messages: EmailMessage[]): Promise<boolean> {
  const env = emailEnvSchema.safeParse({ RESEND_API_KEY: process.env.RESEND_API_KEY, EMAIL_FROM: process.env.EMAIL_FROM });
  if (!env.success) return false;
  if (messages.length === 0) return true;

  // A API de lote aceita até 100 mensagens por chamada.
  for (let i = 0; i < messages.length; i += 100) {
    const batch = messages.slice(i, i + 100).map((m) => ({ from: env.data.EMAIL_FROM, ...m }));
    const response = await fetch("https://api.resend.com/emails/batch", {
      method: "POST",
      headers: { Authorization: `Bearer ${env.data.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify(batch),
      cache: "no-store",
    });
    if (!response.ok) {
      console.error("resend", response.status, await response.text().catch(() => ""));
      return false;
    }
  }
  return true;
}

const HTML_ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
export const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (c) => HTML_ESCAPES[c]);
