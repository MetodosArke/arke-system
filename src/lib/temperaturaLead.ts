/**
 * A temperatura do lead comercial (CRM da Visão Master, 27/11/2026,
 * docs/superpowers/specs/2026-11-27-crm-visao-master-design.md, item 2).
 *
 * Pontuação de 0 a 100, depois a faixa: quente (70 ou mais), morna (40 a 69)
 * e fria (abaixo de 40). Ganho e perdido não têm temperatura. Os dias contam
 * em datas de Brasília.
 *
 * O espelho em SQL é `temperatura_lead_comercial()` (migration
 * 20261475010000): cada peso lá leva o comentário com o caminho dele aqui
 * (`-- etapa.novo`), e `temperaturaLead.espelho.guarda.test.ts` confere que
 * os dois dizem o mesmo. Mudou um peso, muda nos dois e sobe a versão.
 */
import { dataBrasilia } from "./dataBrasilia";
import { diasEntre } from "./rondaDiaria";

export const PESOS_TEMPERATURA = {
  versao: 1,
  etapa: { novo: 10, qualificacao: 25, demonstracao: 40, negociacao: 55 },
  /** Dias desde o último contato registrado: 0–1, 2–3, 4–7, 8–14 (zero), 15 ou mais, nunca. */
  contato: { ateOntem: 20, ate3: 12, ate7: 5, mais14: -15, nunca: -5 },
  /** Apresentação agendada no futuro, ou feita (já passou) com o lead aberto. */
  apresentacao: { futura: 15, feita: 10 },
  indicacao: 10,
  /** Dias parado na etapa: 0–3, 4–7 (zero), 8–14, 15 ou mais. */
  parado: { ate3: 5, de8a14: -10, mais14: -20 },
  /** O piso de cada faixa. */
  faixas: { quente: 70, morna: 40 },
} as const;

export type FaixaTemperatura = "quente" | "morna" | "fria";

export type LeadTemperatura = {
  status: string;
  origem: string;
  status_desde: string;
  apresentacao_em: string | null;
  /** O último contato registrado em `contatos_comerciais`, ou nulo se nunca. */
  ultimo_contato: string | null;
};

export const ROTULO_FAIXA: Record<FaixaTemperatura, string> = { quente: "Quente", morna: "Morna", fria: "Fria" };

const P = PESOS_TEMPERATURA;

function pontosDoContato(dias: number | null): number {
  if (dias === null) return P.contato.nunca;
  if (dias <= 1) return P.contato.ateOntem;
  if (dias <= 3) return P.contato.ate3;
  if (dias <= 7) return P.contato.ate7;
  if (dias <= 14) return 0;
  return P.contato.mais14;
}

function pontosParado(dias: number): number {
  if (dias <= 3) return P.parado.ate3;
  if (dias <= 7) return 0;
  if (dias <= 14) return P.parado.de8a14;
  return P.parado.mais14;
}

/** A pontuação de 0 a 100, ou nulo para ganho, perdido e etapa desconhecida. */
export function pontosTemperatura(lead: LeadTemperatura, agora: Date = new Date()): number | null {
  const etapa = P.etapa[lead.status as keyof typeof P.etapa];
  if (etapa === undefined) return null;
  const hoje = dataBrasilia(agora);
  const diasDesde = (instante: string) => diasEntre(dataBrasilia(new Date(instante)), hoje);

  let pontos = etapa;
  pontos += pontosDoContato(lead.ultimo_contato ? diasDesde(lead.ultimo_contato) : null);
  if (lead.apresentacao_em) {
    pontos += new Date(lead.apresentacao_em).getTime() > agora.getTime() ? P.apresentacao.futura : P.apresentacao.feita;
  }
  if (lead.origem === "indicacao") pontos += P.indicacao;
  pontos += pontosParado(diasDesde(lead.status_desde));
  return Math.min(100, Math.max(0, pontos));
}

export function faixaTemperatura(pontos: number | null): FaixaTemperatura | null {
  if (pontos === null) return null;
  if (pontos >= P.faixas.quente) return "quente";
  if (pontos >= P.faixas.morna) return "morna";
  return "fria";
}

export function temperaturaDoLead(lead: LeadTemperatura, agora: Date = new Date()): { pontos: number; faixa: FaixaTemperatura } | null {
  const pontos = pontosTemperatura(lead, agora);
  return pontos === null ? null : { pontos, faixa: faixaTemperatura(pontos)! };
}

/**
 * Os casos que o teste roda aqui e que a prova roda em SQL, com os mesmos
 * números (registro em docs/registro/comercial.md). 27/11/2026, 15h de Brasília.
 */
const AGORA_CASOS = "2026-11-27T18:00:00Z";
export const CASOS_TEMPERATURA: { nome: string; lead: LeadTemperatura; agora: string; pontos: number | null }[] = [
  { nome: "novo, nunca contatado, há 5 dias", agora: AGORA_CASOS, pontos: 5, lead: { status: "novo", origem: "site", status_desde: "2026-11-22T15:00:00Z", apresentacao_em: null, ultimo_contato: null } },
  { nome: "qualificação, contato ontem", agora: AGORA_CASOS, pontos: 45, lead: { status: "qualificacao", origem: "whatsapp", status_desde: "2026-11-22T15:00:00Z", apresentacao_em: null, ultimo_contato: "2026-11-26T15:00:00Z" } },
  { nome: "contato há 3 dias (23h30 de Brasília)", agora: AGORA_CASOS, pontos: 37, lead: { status: "qualificacao", origem: "whatsapp", status_desde: "2026-11-22T15:00:00Z", apresentacao_em: null, ultimo_contato: "2026-11-25T02:30:00Z" } },
  { nome: "contato há 7 dias", agora: AGORA_CASOS, pontos: 30, lead: { status: "qualificacao", origem: "telefone", status_desde: "2026-11-22T15:00:00Z", apresentacao_em: null, ultimo_contato: "2026-11-20T15:00:00Z" } },
  { nome: "contato há 14 dias", agora: AGORA_CASOS, pontos: 25, lead: { status: "qualificacao", origem: "telefone", status_desde: "2026-11-22T15:00:00Z", apresentacao_em: null, ultimo_contato: "2026-11-13T15:00:00Z" } },
  { nome: "contato há 15 dias", agora: AGORA_CASOS, pontos: 10, lead: { status: "qualificacao", origem: "telefone", status_desde: "2026-11-22T15:00:00Z", apresentacao_em: null, ultimo_contato: "2026-11-12T15:00:00Z" } },
  { nome: "parado há 8 dias", agora: AGORA_CASOS, pontos: 10, lead: { status: "qualificacao", origem: "whatsapp", status_desde: "2026-11-19T15:00:00Z", apresentacao_em: null, ultimo_contato: null } },
  { nome: "parado há 15 dias", agora: AGORA_CASOS, pontos: 0, lead: { status: "qualificacao", origem: "whatsapp", status_desde: "2026-11-12T15:00:00Z", apresentacao_em: null, ultimo_contato: null } },
  { nome: "apresentação amanhã", agora: AGORA_CASOS, pontos: 50, lead: { status: "demonstracao", origem: "whatsapp", status_desde: "2026-11-22T15:00:00Z", apresentacao_em: "2026-11-28T15:00:00Z", ultimo_contato: null } },
  { nome: "apresentação feita hoje cedo", agora: AGORA_CASOS, pontos: 45, lead: { status: "demonstracao", origem: "whatsapp", status_desde: "2026-11-22T15:00:00Z", apresentacao_em: "2026-11-27T13:00:00Z", ultimo_contato: null } },
  { nome: "indicação", agora: AGORA_CASOS, pontos: 30, lead: { status: "qualificacao", origem: "indicacao", status_desde: "2026-11-22T15:00:00Z", apresentacao_em: null, ultimo_contato: null } },
  { nome: "teto de 100", agora: AGORA_CASOS, pontos: 100, lead: { status: "negociacao", origem: "indicacao", status_desde: "2026-11-27T12:00:00Z", apresentacao_em: "2026-11-30T15:00:00Z", ultimo_contato: "2026-11-27T12:00:00Z" } },
  { nome: "piso de 0", agora: AGORA_CASOS, pontos: 0, lead: { status: "novo", origem: "site", status_desde: "2026-10-01T15:00:00Z", apresentacao_em: null, ultimo_contato: "2026-10-01T15:00:00Z" } },
  { nome: "ganho sem temperatura", agora: AGORA_CASOS, pontos: null, lead: { status: "ganho", origem: "site", status_desde: "2026-11-22T15:00:00Z", apresentacao_em: null, ultimo_contato: null } },
];

// ── O lead da academia (Funil e Ronda, 01/12/2026) ─────────────────────────
// A mesma regra e os mesmos pesos, com as etapas do Funil no lugar das do
// Pipeline e a aula experimental no lugar da apresentação. Indicação é a
// origem que começa por "indica" (a mesma conta de `gerar_ronda_do_dia`). Sem
// espelho em SQL: a rotina da Ronda não usa a temperatura.

/** Etapa do Funil → a etapa do Pipeline com o mesmo peso. Matriculado e perdido ficam sem temperatura. */
const ETAPA_DO_FUNIL: Record<string, keyof typeof P.etapa> = {
  novo: "novo",
  contato: "qualificacao",
  experimental: "demonstracao",
  negociacao: "negociacao",
};

export type LeadAcademiaTemperatura = {
  etapa: string;
  origem: string | null;
  /** Desde quando está na etapa (`leads.etapa_desde`). */
  etapa_desde: string;
  aula_experimental_em: string | null;
  /** O último contato registrado em `ronda_contatos`, ou nulo se nunca. */
  ultimo_contato: string | null;
};

export const ehIndicacao = (origem: string | null | undefined) => /^indica/i.test((origem ?? "").trim());

export function temperaturaDoLeadAcademia(lead: LeadAcademiaTemperatura, agora: Date = new Date()) {
  return temperaturaDoLead(
    {
      status: ETAPA_DO_FUNIL[lead.etapa] ?? lead.etapa,
      origem: ehIndicacao(lead.origem) ? "indicacao" : "outra",
      status_desde: lead.etapa_desde,
      apresentacao_em: lead.aula_experimental_em,
      ultimo_contato: lead.ultimo_contato,
    },
    agora,
  );
}

/** Dias corridos (datas de Brasília) desde que entrou na etapa. */
export function diasNaEtapa(etapaDesde: string, agora: Date = new Date()): number {
  return diasEntre(dataBrasilia(new Date(etapaDesde)), dataBrasilia(agora));
}
