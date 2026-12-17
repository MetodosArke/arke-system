/**
 * O Financeiro único da Visão Master (16/12/2026): as contas da tela, sem
 * banco, para a situação do dia, a lista das academias e a receita.
 */

export const ROTULO_PENDENCIA: Record<string, string> = {
  diferenca: "Diferença",
  sem_origem: "Movimento sem origem",
  falha_lancamento: "Falha de lançamento",
  disputa: "Chargeback",
};
export const ROTULO_DESFECHO: Record<string, string> = {
  ajustado: "Ajustado no razão",
  explicado: "Explicado",
  resolvido_no_provedor: "Resolvido no Asaas",
};

export type Pendencia = {
  id: string;
  tipo: string;
  referencia: string;
  centavos: number;
  motivo: string;
  prazo: string;
  acao: string | null;
  responsavel: string | null;
  desfecho: string | null;
  desfecho_texto: string | null;
  fechada_em: string | null;
  organization_id: string | null;
};

/** O que `situacao_financeira()` devolve: a definição única da tela e do e-mail do agente. */
export type ItemDaSituacao = {
  chave: string;
  tipo: "mensalidade" | "aviso_asaas" | "pendencia" | "repasse" | "conciliacao" | "sem_cobranca";
  titulo: string;
  categoria: string;
  grave: boolean;
  quem: string | null;
  organization_id: string | null;
  houve: string;
  risco: string;
  passo: string;
  valor: number | null;
  desde: string | null;
  prazo: string | null;
  pendencia: Pendencia | null;
};
export type SituacaoFinanceira = {
  itens: ItemDaSituacao[];
  conciliacao: { executada_em: string; situacao: string } | null;
  agente: { ativo: boolean; conferiu_em: string | null; avisou_em: string | null };
};

export type Repasse = {
  id: string;
  parceira: string;
  periodo: string;
  valor: number;
  saldo_anterior: number;
  status: string;
  motivo_segurado: string | null;
  falha_motivo: string | null;
  chave_pix: string | null;
  chave_pix_tipo: string | null;
  pago_em: string | null;
  itens: { indicado: string; mensalidade: number; percentual: number; valor: number; data: string; estorno: boolean }[];
};

export const repasseConferivel = (status: string) => ["aguardando_aprovacao", "segurado", "falhou"].includes(status);

// ── As academias ──────────────────────────────────────────────────────────

export type OrganizacaoDoFinanceiro = {
  id: string;
  nome: string;
  ficticia: boolean;
  status: string;
  plano_b2b: string;
  parceira: boolean;
  metodo_direto: boolean;
  valor_mensal_b2b: number | null;
  repasse_tipo: string | null;
  repasse_valor: number | null;
  cobranca_conta_academia: boolean;
};

export type CobrancaB2bDoFinanceiro = {
  id: string;
  organization_id: string;
  valor: number;
  descricao: string | null;
  status: string;
  vencimento: string | null;
};

export type PagamentoDaAcademia = "isenta" | "sem_preco" | "sem_cobranca" | "em_dia" | "atrasada";

export type AcademiaNoFinanceiro = {
  id: string;
  nome: string;
  mensalidade: number | null;
  pagamento: PagamentoDaAcademia;
  diasDeAtraso: number;
  /** Quanto há vencido sem confirmação, em reais. */
  emAtraso: number;
  repasse: { tipo: "fixo" | "percentual"; valor: number } | null;
  contaConectada: boolean;
  pendente: boolean;
};

const diasEntre = (de: string, ate: string) => Math.round((Date.parse(`${ate}T12:00:00Z`) - Date.parse(`${de}T12:00:00Z`)) / 86_400_000);

/** Dívida é só a cobrança emitida e vencida sem confirmação (pendente ou atrasada). */
export const cobrancasVencidas = (cobrancas: readonly CobrancaB2bDoFinanceiro[], hoje: string) =>
  cobrancas.filter((c) => ["pendente", "atrasado"].includes(c.status) && !!c.vencimento && c.vencimento < hoje);

/**
 * As academias que a ArkeFit acompanha: fora as de demonstração, as parceiras
 * (não pagam mensalidade), a venda direta do Método (é a própria ArkeFit), as
 * de homologação (trial) e as encerradas. A mesma lista de
 * `situacao_financeira_itens()` no banco.
 */
export function academiasDoFinanceiro(
  organizacoes: readonly OrganizacaoDoFinanceiro[],
  precos: Readonly<Record<string, number | null>>,
  cobrancas: readonly CobrancaB2bDoFinanceiro[],
  hoje: string,
): AcademiaNoFinanceiro[] {
  return organizacoes
    .filter((o) => !o.ficticia && !o.parceira && !o.metodo_direto && !["cancelado", "trial"].includes(o.status))
    .map((o) => {
      const dela = cobrancas.filter((c) => c.organization_id === o.id);
      const vencidas = cobrancasVencidas(dela, hoje);
      const diasDeAtraso = vencidas.reduce((m, c) => Math.max(m, diasEntre(c.vencimento!, hoje)), 0);
      // O valor negociado da academia vence o do plano, como valor_mensal_b2b() no banco.
      const bruto = o.valor_mensal_b2b ?? precos[o.plano_b2b] ?? null;
      const mensalidade = bruto === null ? null : Number(bruto);
      const viva = dela.some((c) => ["pendente", "atrasado", "confirmado"].includes(c.status));
      const pagamento: PagamentoDaAcademia =
        vencidas.length > 0 ? "atrasada" : mensalidade === 0 ? "isenta" : mensalidade === null ? "sem_preco" : viva ? "em_dia" : "sem_cobranca";
      const repasse =
        o.repasse_valor === null
          ? null
          : { tipo: o.repasse_tipo === "percentual" ? ("percentual" as const) : ("fixo" as const), valor: Number(o.repasse_valor) };
      const contaConectada = o.cobranca_conta_academia === true;
      return {
        id: o.id,
        nome: o.nome,
        mensalidade,
        pagamento,
        diasDeAtraso,
        emAtraso: vencidas.reduce((t, c) => t + Math.round(Number(c.valor) * 100), 0) / 100,
        repasse,
        contaConectada,
        pendente: ["atrasada", "sem_preco", "sem_cobranca"].includes(pagamento) || !repasse || !contaConectada,
      };
    })
    .sort((a, b) => b.diasDeAtraso - a.diasDeAtraso || a.nome.localeCompare(b.nome, "pt-BR"));
}

export type FiltroDasAcademias = "todas" | "pendencia" | "conectar";

const semAcento = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export function filtrarAcademias(lista: readonly AcademiaNoFinanceiro[], filtro: FiltroDasAcademias, busca: string): AcademiaNoFinanceiro[] {
  const termo = semAcento(busca.trim());
  return lista.filter(
    (a) => semAcento(a.nome).includes(termo) && (filtro === "todas" || (filtro === "pendencia" ? a.pendente : !a.contaConectada)),
  );
}

/** "novo hoje", "há 1 dia", "há 3 dias". */
export function desdeQuando(desde: string | null, hoje: string): string | null {
  if (!desde) return null;
  const dias = diasEntre(desde, hoje);
  return dias <= 0 ? "novo hoje" : dias === 1 ? "há 1 dia" : `há ${dias} dias`;
}

// ── A receita ─────────────────────────────────────────────────────────────

export type MesDaReceita = { mes: string; metodo: number; mensalidades: number; total: number };

const centavos = (v: number | string | null | undefined) => Math.round(Number(v ?? 0) * 100);

/**
 * Só o dinheiro da ArkeFit, já sem a tarifa do Asaas. O que o aluno paga à
 * academia não entra: não é nosso. A parte do Método é o total menos a
 * mensalidade das academias, em centavos para não sobrar resto.
 */
export function receitaDaArkefit(linhas: readonly { mes: string; repasse_arke: number; liquido_b2b: number }[]): MesDaReceita[] {
  return linhas.map((l) => {
    const total = centavos(l.repasse_arke);
    const b2b = centavos(l.liquido_b2b);
    return { mes: l.mes, metodo: (total - b2b) / 100, mensalidades: b2b / 100, total: total / 100 };
  });
}

// ── Os saldos ─────────────────────────────────────────────────────────────

export type LinhaDeSaldo = {
  conta_id: string | null;
  organization_id: string | null;
  organizacao: string | null;
  tipo: string | null;
  saldo_centavos: number | null;
};

const saldoNoAsaas = (linhas: readonly LinhaDeSaldo[]) =>
  linhas.filter((l) => l.tipo === "saldo_provedor").reduce((t, l) => t + (l.saldo_centavos ?? 0), 0);

/** O dinheiro da ArkeFit de um lado e o das academias do outro, com o total no Asaas de cada um (em centavos). */
export function separarSaldos(linhas: readonly LinhaDeSaldo[]) {
  const arkefit = linhas.filter((l) => !l.organization_id);
  const porAcademia = new Map<string, LinhaDeSaldo[]>();
  for (const l of linhas) {
    if (!l.organization_id) continue;
    porAcademia.set(l.organization_id, [...(porAcademia.get(l.organization_id) ?? []), l]);
  }
  const academias = [...porAcademia]
    .map(([id, contas]) => ({ id, nome: contas[0].organizacao ?? "Academia", saldo: saldoNoAsaas(contas), contas }))
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  return { arkefit, academias, totalArkefit: saldoNoAsaas(arkefit), totalAcademias: academias.reduce((t, a) => t + a.saldo, 0) };
}
