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
      headers: { "Content-Type": "application/json", access_token: c.chave, "User-Agent": "arke-system" },
      body: corpo === undefined ? undefined : JSON.stringify(corpo),
      signal: AbortSignal.timeout(prazoMs),
    });
  } catch (e) {
    // Só o nome do erro (TimeoutError, TypeError); DOMException não é Error em todo runtime.
    const nome = (e as { name?: unknown } | null)?.name;
    throw new FalhaIndefinida(typeof nome === "string" && nome ? nome : "falha de rede");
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

// --- Cliente e cobrança avulsa (vindos de asaas-cobranca-avulsa/fluxo.ts) ---------
// As funções e scripts antigos chamam por api e chave; o fluxo da avulsa repassa para cá.

/** O nome que a saída do aluno põe no cliente (`_shared/clienteAsaas.ts`). */
const NOME_ANONIMIZADO = "Pessoa anonimizada";

/**
 * O cliente achado precisa voltar a receber os avisos antes de cobrar? Só na
 * conta da academia (`reativar`), onde o mesmo cliente serve à nota fiscal —
 * que o cria com os avisos desligados, porque ali a academia não cobrava nada
 * — e onde a saída de um aluno o deixa anonimizado, sem removê-lo. Cobrar
 * esse cliente como está mandaria a fatura a ninguém.
 */
export function clientePrecisaReativar(c: { name?: string | null; notificationDisabled?: boolean | null }): boolean {
  return c.notificationDisabled === true || c.name === NOME_ANONIMIZADO;
}

/**
 * Reaproveita o customer do aluno: primeiro pelo id do aluno, depois pelo CPF.
 * Mesma regra da matrícula e do Método — para o Asaas, a mesma pessoa é um
 * cliente só. CPF em branco é recusado aqui porque `?cpfCnpj=` vazio não
 * filtra: devolveria a lista inteira e a cobrança nasceria em outra pessoa.
 *
 * `reativar` (só na conta da academia): o cliente achado com os avisos
 * desligados, ou anonimizado por uma saída anterior, volta com o nome e o
 * celular de hoje e os avisos ligados. Na conta da ArkeFit isso não acontece
 * (lá a saída remove o cliente), e por isso fica desligado.
 */
export async function obterOuCriarCustomer(
  api: string,
  chave: string,
  dados: { alunoId: string; nome: string; cpf: string; telefone: string | null },
  opcoes: { reativar?: boolean } = {},
): Promise<{ id: string } | { erro: string }> {
  if (dados.cpf.length !== 11 || !dados.alunoId) {
    return { erro: "CPF do aluno ausente ou inválido: o Asaas exige CPF para emitir a cobrança." };
  }
  for (const filtro of [`externalReference=${encodeURIComponent(dados.alunoId)}`, `cpfCnpj=${dados.cpf}`]) {
    const busca = await chamarAsaas<{ data?: { id: string; deleted?: boolean; name?: string | null; notificationDisabled?: boolean | null }[] }>({ api, chave },
      "GET",
      `/customers?${filtro}`,
    );
    const existente = busca.ok ? busca.corpo.data?.find((c) => !c.deleted) : undefined;
    if (!existente) continue;
    if (opcoes.reativar && clientePrecisaReativar(existente)) {
      const atualizado = await chamarAsaas<{ id: string }>({ api, chave }, "POST", `/customers/${encodeURIComponent(existente.id)}`, {
        name: dados.nome,
        mobilePhone: dados.telefone ?? undefined,
        notificationDisabled: false,
      });
      if (!atualizado.ok) return { erro: descricaoErro(atualizado.corpo) ?? "Falha ao atualizar o cliente na conta da academia." };
    }
    return { id: existente.id };
  }
  const criado = await chamarAsaas<{ id: string }>({ api, chave }, "POST", "/customers", {
    name: dados.nome,
    cpfCnpj: dados.cpf,
    mobilePhone: dados.telefone ?? undefined,
    externalReference: dados.alunoId,
  });
  if (!criado.ok) return { erro: descricaoErro(criado.corpo) ?? "Falha ao criar o cliente no Asaas." };
  return { id: criado.corpo.id };
}

export type CobrancaAsaas = {
  id: string;
  status: string;
  value: number;
  dueDate: string;
  invoiceUrl?: string;
  deleted?: boolean;
  split?: { walletId: string; fixedValue?: number; status?: string }[];
  /** O cliente da cobrança, na conta onde ela nasceu. */
  customer?: string;
};

/** A cobrança desta linha no Asaas, se já existir (a não removida). */
export async function cobrancaPorReferencia(api: string, chave: string, referencia: string): Promise<CobrancaAsaas | null> {
  const busca = await chamarAsaas<{ data?: CobrancaAsaas[] }>({ api, chave },
    "GET",
    `/payments?externalReference=${encodeURIComponent(referencia)}`,
  );
  if (!busca.ok) throw new FalhaIndefinida(`consulta respondeu ${busca.status}`);
  return busca.corpo.data?.find((p) => !p.deleted) ?? null;
}

export type ResultadoEmissao =
  | { ok: true; cobranca: CobrancaAsaas; adotada: boolean }
  /**
   * `definitivo`: o Asaas recusou e nada foi criado — a linha pode ser
   * desfeita. Indefinido (rede, tempo, 5xx): a cobrança pode existir lá, e a
   * linha fica para "tentar de novo", que a adota em vez de duplicar.
   */
  | { ok: false; erro: string; definitivo: boolean };

export async function emitirCobrancaAvulsa(
  api: string,
  chave: string,
  dados: {
    referencia: string;
    aluno: { alunoId: string; nome: string; cpf: string; telefone: string | null };
    valor: number;
    vencimento: string;
    descricao: string;
    /**
     * A carteira da academia, para o split. Nula quando a cobrança nasce na
     * conta da própria academia (`_shared/contaCobranca.ts`): lá ela recebe o
     * valor inteiro, e split para a própria carteira o Asaas recusa.
     */
    walletAcademia: string | null;
    valorLiquidoAcademia: number;
  },
): Promise<ResultadoEmissao> {
  // Sem carteira, só na conta da academia — e lá a academia fica com tudo.
  if (dados.walletAcademia === null && Math.abs(dados.valorLiquidoAcademia - dados.valor) > 0.001) {
    return { ok: false, erro: "Cobrança sem split precisa deixar o valor inteiro com a academia.", definitivo: true };
  }
  try {
    const existente = await cobrancaPorReferencia(api, chave, dados.referencia);
    if (existente) return { ok: true, cobranca: existente, adotada: true };

    const customer = await obterOuCriarCustomer(api, chave, dados.aluno, { reativar: dados.walletAcademia === null });
    if ("erro" in customer) return { ok: false, erro: customer.erro, definitivo: true };

    const criada = await chamarAsaas<CobrancaAsaas>({ api, chave }, "POST", "/payments", {
      customer: customer.id,
      // O aluno escolhe PIX, boleto ou cartão na página da fatura.
      billingType: "UNDEFINED",
      value: dados.valor,
      dueDate: dados.vencimento,
      description: dados.descricao,
      externalReference: dados.referencia,
      // Na conta da ArkeFit, a academia recebe o valor menos a taxa de
      // processamento; a taxa do Asaas sai do que sobra na conta da ArkeFit —
      // o mesmo split da mensalidade. Na conta da academia, não há split.
      ...(dados.walletAcademia === null
        ? {}
        : { split: [{ walletId: dados.walletAcademia, fixedValue: dados.valorLiquidoAcademia }] }),
    });
    if (criada.ok) return { ok: true, cobranca: criada.corpo, adotada: false };
    const erro = descricaoErro(criada.corpo) ?? `O Asaas recusou a cobrança (HTTP ${criada.status}).`;
    return { ok: false, erro, definitivo: criada.status >= 400 && criada.status < 500 };
  } catch (e) {
    if (e instanceof FalhaIndefinida) {
      return { ok: false, erro: "Não foi possível confirmar a emissão com o Asaas.", definitivo: false };
    }
    throw e;
  }
}

export type ResultadoCancelamento =
  | { ok: true; jaNaoExistia: boolean }
  | { ok: false; erro: string; paga?: boolean };

/**
 * Remove a cobrança no Asaas. Cobrança já removida (404 ou `deleted`) conta
 * como sucesso — cancelar duas vezes não é erro. Cobrança já paga o Asaas não
 * remove, e aí a resposta diz isso em vez de fingir que cancelou.
 */
export async function cancelarCobranca(api: string, chave: string, paymentId: string): Promise<ResultadoCancelamento> {
  try {
    const r = await chamarAsaas<{ deleted?: boolean }>({ api, chave }, "DELETE", `/payments/${encodeURIComponent(paymentId)}`);
    if (r.ok) return { ok: true, jaNaoExistia: false };
    if (r.status === 404) return { ok: true, jaNaoExistia: true };
    const atual = await chamarAsaas<CobrancaAsaas>({ api, chave }, "GET", `/payments/${encodeURIComponent(paymentId)}`);
    if (atual.ok && atual.corpo.deleted) return { ok: true, jaNaoExistia: true };
    if (atual.ok && ["RECEIVED", "CONFIRMED", "RECEIVED_IN_CASH"].includes(atual.corpo.status)) {
      return { ok: false, erro: "Esta cobrança já foi paga — não dá mais para cancelar. Se precisar devolver, faça o estorno no Asaas.", paga: true };
    }
    return { ok: false, erro: descricaoErro(r.corpo) ?? `O Asaas não cancelou a cobrança (HTTP ${r.status}).` };
  } catch (e) {
    if (e instanceof FalhaIndefinida) return { ok: false, erro: "Não foi possível falar com o Asaas agora. Tente de novo em instantes." };
    throw e;
  }
}

// Eventos de pagamento do Asaas (https://docs.asaas.com/docs/webhook-events).
// Removida não é estorno: é o que o Asaas manda para cada pendente quando a
// assinatura é cancelada; tratar como estorno bloqueava o aluno. Criada e
// alterada só emitem a cobrança (a linha nasce `pendente`, para um atraso
// perdido não deixar a cobrança sem registro) e não mudam a situação.
const SITUACAO_DO_EVENTO: Record<string, Exclude<Situacao, "pendente">> = {
  PAYMENT_CONFIRMED: "confirmado",
  PAYMENT_RECEIVED: "confirmado",
  PAYMENT_OVERDUE: "atrasado",
  PAYMENT_REFUNDED: "estornado",
  PAYMENT_CHARGEBACK_REQUESTED: "estornado",
  PAYMENT_DELETED: "cancelado",
};
const EVENTOS_EMITIDOS = new Set(["PAYMENT_CREATED", "PAYMENT_UPDATED"]);
// Chargeback (degrau 3): a contestação abre a disputa; a reversão a favor fecha.
const DISPUTA_DO_EVENTO: Record<string, "aberta" | "ganha"> = {
  PAYMENT_CHARGEBACK_REQUESTED: "aberta",
  PAYMENT_CHARGEBACK_DISPUTE: "aberta",
  PAYMENT_AWAITING_CHARGEBACK_REVERSAL: "ganha",
};

/** O aviso do Asaas no vocabulário da ArkeFit. */
export function traduzirAviso(evento: string): {
  situacao: Exclude<Situacao, "pendente"> | null;
  emitida: boolean;
  disputa: "aberta" | "ganha" | null;
} {
  return { situacao: SITUACAO_DO_EVENTO[evento] ?? null, emitida: EVENTOS_EMITIDOS.has(evento), disputa: DISPUTA_DO_EVENTO[evento] ?? null };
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
      const linhas = await listarTodas<{ id?: string; value: number; type: string; paymentId?: string | null }>(
        c,
        `/financialTransactions?startDate=${de}&finishDate=${ate}`,
      );
      return linhas.map((l): MovimentoExtrato => ({ id: l.id, paymentId: l.paymentId ?? null, tipo: l.type, centavos: centavosDe(l.value) }));
    },
  };
}
