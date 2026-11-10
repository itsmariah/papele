import { onlyDigits } from "@/lib/format";

export type CepLookup =
  | { status: "found"; street: string; neighborhood: string; city: string; state: string }
  | { status: "not_found" }
  | { status: "unavailable" };

/**
 * Consulta o ViaCEP (spec §4.2). Nunca bloqueia o cadastro: se o CEP não existir
 * ou o serviço falhar, o cliente preenche manualmente.
 */
export async function lookupCep(cep: string, signal?: AbortSignal): Promise<CepLookup> {
  const digits = onlyDigits(cep);
  if (digits.length !== 8) return { status: "not_found" };
  try {
    const res = await fetch(`https://viacep.com.br/ws/${digits}/json/`, {
      signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(5000)]) : AbortSignal.timeout(5000),
    });
    if (!res.ok) return res.status === 400 ? { status: "not_found" } : { status: "unavailable" };
    const data = (await res.json()) as Record<string, string | boolean>;
    if (data.erro) return { status: "not_found" };
    return {
      status: "found",
      street: String(data.logradouro ?? ""),
      neighborhood: String(data.bairro ?? ""),
      city: String(data.localidade ?? ""),
      state: String(data.uf ?? ""),
    };
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError" && signal?.aborted) throw err;
    return { status: "unavailable" };
  }
}
