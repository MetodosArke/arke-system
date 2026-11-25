// O pedido da tela Atendimento ao Prime (25/11/2026), sem Deno nem Supabase,
// para o teste do app exercitar o código real. A entrada mora em index.ts.
// A tela Prospecção, que operava a base pela API, saiu no mesmo dia: o Prime
// embutido faz tudo isso (docs/INTEGRACAO_PRIME.md, Etapa 2).

export type PedidoPrime = { metodo: "POST"; caminho: string; corpo: unknown };
export type Recusa = { erro: string };

const ID_CONVERSA = /^[A-Za-z0-9-]{1,64}$/;

/** Monta o pedido do link de entrada, ou diz por que recusou. */
export function pedidoParaPrime(entrada: unknown): PedidoPrime | Recusa {
  if (!entrada || typeof entrada !== "object") return { erro: "Pedido inválido." };
  const e = entrada as Record<string, unknown>;
  if (e.acao !== "abrir_prime") return { erro: "Ação desconhecida." };
  // Entra o dono da empresa ArkeFit no Prime (sem `email`); com a conversa, abre nela.
  if (e.conversa_id === undefined || e.conversa_id === null || e.conversa_id === "") return { metodo: "POST", caminho: "/sessao", corpo: { volta: "/plataforma" } };
  if (typeof e.conversa_id !== "string" || !ID_CONVERSA.test(e.conversa_id)) return { erro: "Conversa inválida." };
  return { metodo: "POST", caminho: "/sessao", corpo: { volta: `/plataforma?c=${e.conversa_id}` } };
}

/** O único endereço que a tela Atendimento põe no iframe (e o único que o CSP do app libera). */
export const ORIGEM_ATENDIMENTO = "https://atendimento.arkefit.com.br";

/** O link de entrada só vale se for do domínio do atendimento; qualquer outro, null. */
export function linkDoAtendimento(url: unknown): string | null {
  if (typeof url !== "string") return null;
  try {
    return new URL(url).origin === ORIGEM_ATENDIMENTO ? url : null;
  } catch {
    return null;
  }
}

/** A resposta do Prime vira a resposta para a tela; o link fora do atendimento não passa. */
export function respostaParaTela(status: number, corpo: unknown): { status: number; corpo: Record<string, unknown> } {
  const c = corpo && typeof corpo === "object" ? (corpo as Record<string, unknown>) : {};
  const erro = typeof c.erro === "string" ? c.erro.slice(0, 300) : null;
  if (status >= 200 && status < 300 && c.ok !== false) {
    if (!linkDoAtendimento(c.url)) return { status: 502, corpo: { error: "O Prime devolveu um link fora do atendimento da ArkeFit." } };
    return { status: 200, corpo: { url: c.url, expira_em: c.expira_em ?? null } };
  }
  if (status === 429) return { status: 429, corpo: { error: "Muitos pedidos ao Prime agora. Espere um minuto e tente de novo." } };
  if (status === 401 || status === 403) return { status: 502, corpo: { error: "O Prime recusou a chave da ArkeFit. Confira a PRIME_API_KEY." } };
  if (status >= 400 && status < 500) return { status, corpo: { error: erro ?? "O Prime recusou o pedido." } };
  return { status: 502, corpo: { error: "O Prime não respondeu agora. Tente de novo em instantes." } };
}
