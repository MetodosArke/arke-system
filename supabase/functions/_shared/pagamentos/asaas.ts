/**
 * Adaptador do Asaas: o único lugar que fala com a API de cobrança do Asaas
 * (spec docs/superpowers/specs/2026-12-09-interface-provedor-design.md).
 * Sem Deno e sem Supabase, para os testes do app exercitarem este código.
 * A escolha de chave e sandbox continua em `_shared/asaas.ts` (ambienteAsaas).
 */
import type { Provedor } from "./provedor.ts";
import type { Cobranca, MovimentoExtrato, Situacao } from "./tipos.ts";

export type ConexaoAsaas = { api: string; chave: string };

/** Falha de rede ou tempo esgotado: o Asaas pode ter feito o pedido. */
export class FalhaIndefinida extends Error {}

export type RespostaAsaas<T> = { ok: boolean; status: number; corpo: T & { errors?: { code?: string; description?: string }[] } };

/** Uma chamada ao Asaas, com prazo. Não lança em não-2xx: devolve o status. */
export async function chamarAsaas<T>(
  c: ConexaoAsaas,
  metodo: string,
  caminho: string,
  corpo?: unknown,
  prazoMs = 15_000,
): Promise<RespostaAsaas<T>> {
  let resp: Response;
  try {
    resp = await fetch(`${c.api}${caminho}`, {
      method: metodo,
      headers: { "Content-Type": "application/json", access_token: c.chave },
      body: corpo === undefined ? undefined : JSON.stringify(corpo),
      signal: AbortSignal.timeout(prazoMs),
    });
  } catch (e) {
    throw new FalhaIndefinida(e instanceof Error ? e.name : "falha de rede");
  }
  let json: unknown = {};
  try {
    json = await resp.json();
  } catch {
    // corpo vazio ou não-JSON: fica {}.
  }
  return { ok: resp.ok, status: resp.status, corpo: json as RespostaAsaas<T>["corpo"] };
}

/** A descrição dos erros que o Asaas devolve, ou nula. */
export function descricaoErro(corpo: { errors?: { description?: string }[] }): string | null {
  return corpo?.errors?.map((e) => e.description).filter(Boolean).join(" ") || null;
}

/**
 * GET que lança em não-2xx. Uma versão antiga devolvia nulo, e uma chave
 * inválida virava "0 divergências, sem erro" — a falha silenciosa que a
 * conferência existe para acabar.
 */
export async function asaasGet<T>(c: ConexaoAsaas, caminho: string): Promise<T> {
  const r = await chamarAsaas<T>(c, "GET", caminho, undefined, 20_000);
  if (!r.ok) throw new Error(`Asaas respondeu ${r.status} em ${caminho.split("?")[0]}`);
  return r.corpo;
}

/**
 * Todas as páginas de uma listagem, de 100 em 100. Passar de `maxPaginas`
 * lança: um `hasMore` que nunca vira falso não pode virar laço sem fim.
 */
export async function listarTodas<T>(c: ConexaoAsaas, caminho: string, maxPaginas = 400): Promise<T[]> {
  const itens: T[] = [];
  const sep = caminho.includes("?") ? "&" : "?";
  for (let pagina = 0; pagina < maxPaginas; pagina++) {
    const r = await asaasGet<{ data?: T[]; hasMore?: boolean }>(c, `${caminho}${sep}limit=100&offset=${pagina * 100}`);
    itens.push(...(r.data ?? []));
    if (!r.hasMore) return itens;
  }
  throw new Error(`listagem ${caminho.split("?")[0]} passou de ${maxPaginas} páginas`);
}

export const centavosDe = (reais: number | null | undefined) => Math.round((reais ?? 0) * 100);

const SITUACAO: Record<string, Situacao> = {
  PENDING: "pendente",
  CONFIRMED: "confirmado",
  RECEIVED: "confirmado",
  RECEIVED_IN_CASH: "confirmado",
  OVERDUE: "atrasado",
  REFUNDED: "estornado",
  CHARGEBACK_REQUESTED: "estornado",
};

/** Status do Asaas → situação da ArkeFit. Removida é cancelada; status transitório é nulo. */
export function situacaoArkeFit(status: string, removida = false): Situacao | null {
  if (removida) return "cancelado";
  return SITUACAO[status] ?? null;
}

export type PagamentoAsaas = {
  id: string;
  status: string;
  deleted?: boolean;
  value?: number;
  dueDate?: string;
  externalReference?: string | null;
  invoiceUrl?: string;
};

export function cobrancaDoAsaas(p: PagamentoAsaas): Cobranca {
  return {
    idNoProvedor: p.id,
    situacao: situacaoArkeFit(p.status, p.deleted === true),
    centavos: centavosDe(p.value),
    vencimento: p.dueDate ?? "",
    referencia: p.externalReference ?? null,
    linkPagamento: p.invoiceUrl ?? null,
    removida: p.deleted === true,
  };
}

export function provedorAsaas(c: ConexaoAsaas): Provedor {
  return {
    nome: "asaas",
    async consultarCobranca(id) {
      const r = await chamarAsaas<PagamentoAsaas>(c, "GET", `/payments/${encodeURIComponent(id)}`);
      if (r.status === 404) return null;
      if (!r.ok) throw new FalhaIndefinida(`consulta respondeu ${r.status}`);
      return cobrancaDoAsaas(r.corpo);
    },
    async cobrancaPorReferencia(referencia) {
      const r = await chamarAsaas<{ data?: PagamentoAsaas[] }>(c, "GET", `/payments?externalReference=${encodeURIComponent(referencia)}`);
      if (!r.ok) throw new FalhaIndefinida(`consulta respondeu ${r.status}`);
      const p = r.corpo.data?.find((x) => !x.deleted);
      return p ? cobrancaDoAsaas(p) : null;
    },
    async extrato(de, ate) {
      const linhas = await listarTodas<{ value: number; type: string; paymentId?: string | null }>(
        c,
        `/financialTransactions?startDate=${de}&finishDate=${ate}`,
      );
      return linhas.map((l): MovimentoExtrato => ({ paymentId: l.paymentId ?? null, tipo: l.type, centavos: centavosDe(l.value) }));
    },
  };
}
