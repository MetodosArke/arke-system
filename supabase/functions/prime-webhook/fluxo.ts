// As regras do aviso do Prime (24/11/2026), sem Deno nem Supabase, para o teste
// do app exercitar o código real. A entrada mora em index.ts.
//
// O Prime assina cada aviso com `X-Prime-Assinatura: sha256=<HMAC-SHA256 do
// corpo cru, em hex>`, feito com o segredo da integração
// (docs/INTEGRACAO_PRIME.md). A conferência é sobre o corpo como chegou, antes
// de qualquer parse, e em tempo constante.

const codificador = new TextEncoder();

async function hmacHex(corpo: string, segredo: string): Promise<string> {
  const chave = await crypto.subtle.importKey("raw", codificador.encode(segredo), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const assinatura = new Uint8Array(await crypto.subtle.sign("HMAC", chave, codificador.encode(corpo)));
  return Array.from(assinatura, (b) => b.toString(16).padStart(2, "0")).join("");
}

/** A assinatura que o Prime manda para este corpo e este segredo. */
export async function assinarAviso(corpo: string, segredo: string): Promise<string> {
  return `sha256=${await hmacHex(corpo, segredo)}`;
}

/** Compara sem parar no primeiro byte diferente. */
function iguaisEmTempoConstante(a: string, b: string): boolean {
  const x = codificador.encode(a);
  const y = codificador.encode(b);
  let diferenca = x.length ^ y.length;
  const n = Math.max(x.length, y.length);
  for (let i = 0; i < n; i++) diferenca |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return diferenca === 0;
}

/** O aviso é mesmo do Prime? Segredo vazio ou cabeçalho ausente: não. */
export async function assinaturaConfere(corpo: string, segredo: string | null | undefined, cabecalho: string | null): Promise<boolean> {
  if (!segredo || !cabecalho) return false;
  return iguaisEmTempoConstante(await assinarAviso(corpo, segredo), cabecalho.trim());
}

export const EVENTOS_PRIME = ["ligacao_resultado", "mensagem_recebida", "contato_novo", "conversa_passada", "horario_marcado", "avaliacao_recebida"] as const;
export type EventoPrime = (typeof EVENTOS_PRIME)[number];

export type AvisoPrime = { primeId: string; evento: EventoPrime; quando: string | null; dados: Record<string, unknown> };

/** Lê o corpo já conferido: `{ id, evento, quando, empresa, dados }`. Fora do formato, null. */
export function lerAviso(corpo: string): AvisoPrime | null {
  let bruto: unknown;
  try {
    bruto = JSON.parse(corpo);
  } catch {
    return null;
  }
  if (!bruto || typeof bruto !== "object") return null;
  const o = bruto as Record<string, unknown>;
  const id = typeof o.id === "number" || typeof o.id === "string" ? String(o.id).trim() : "";
  if (!id || id.length > 100) return null;
  if (typeof o.evento !== "string" || !(EVENTOS_PRIME as readonly string[]).includes(o.evento)) return null;
  const quando = typeof o.quando === "string" && Number.isFinite(Date.parse(o.quando)) ? o.quando : null;
  const dados = o.dados && typeof o.dados === "object" && !Array.isArray(o.dados) ? (o.dados as Record<string, unknown>) : {};
  return { primeId: id, evento: o.evento as EventoPrime, quando, dados };
}

function texto(v: unknown): string | null {
  return typeof v === "string" && v.trim() ? v.trim() : null;
}

/** O primeiro nome, sem sobrenome: o aviso no celular não leva mais que isso. */
export function primeiroNome(nome: unknown): string | null {
  const t = texto(nome);
  return t ? t.split(/\s+/)[0].slice(0, 40) : null;
}

export type AvisoDaEquipe = { title: string; body: string; url: string; contatoId: string | null };

export const ROTA_ATENDIMENTO = "/#/superadmin/atendimento";

/**
 * O aviso no celular da equipe: só o aceite na ligação e a mensagem que chega.
 * Vai com o primeiro nome e a academia, nunca o telefone nem o texto da
 * mensagem (o serviço de push é de terceiros).
 */
export function avisoDaEquipe(aviso: AvisoPrime): AvisoDaEquipe | null {
  const d = aviso.dados;
  const contato = d.contato && typeof d.contato === "object" ? (d.contato as Record<string, unknown>) : null;
  const nome = primeiroNome(contato?.nome) ?? "Um contato";
  const contatoId = texto(contato?.id);
  if (aviso.evento === "ligacao_resultado") {
    if (d.resultado !== "aceitou") return null;
    const base = d.empresa_da_base && typeof d.empresa_da_base === "object" ? (d.empresa_da_base as Record<string, unknown>) : null;
    const academia = texto(base?.nome)?.slice(0, 60);
    return {
      title: "Aceite na ligação",
      body: academia ? `${nome}, da ${academia}, aceitou conversar no WhatsApp.` : `${nome} aceitou conversar no WhatsApp.`,
      url: ROTA_ATENDIMENTO,
      contatoId,
    };
  }
  if (aviso.evento === "mensagem_recebida") {
    return { title: "Mensagem no WhatsApp", body: `${nome} mandou uma mensagem.`, url: ROTA_ATENDIMENTO, contatoId };
  }
  return null;
}
