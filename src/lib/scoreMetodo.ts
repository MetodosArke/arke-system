/**
 * O score do aluno do Método (especificação de 01/12/2026): de 0 a 100, só
 * contra as metas do próprio aluno, sem comparação com a turma e sem nada
 * corporal (o peso não entra).
 *
 * Espelho de `public.calcular_score_metodo()` (20261491010000), com os mesmos
 * pesos e a mesma versão; `operacaoMentor.espelhos.test.ts` confere os pesos
 * nos dois lados, e os casos daqui rodaram no banco em transação desfeita.
 *
 * - As semanas contadas: as 4 fechadas (domingo a sábado) antes da semana da
 *   data, que começam no dia da entrada no Método ou depois. Sem nenhuma, não
 *   há score (`null`): o aluno ainda não fechou uma semana.
 * - Constância: média de min(dias de treino ÷ meta, 1). A semana com dor,
 *   pedido de ajuda ou falta justificada no check-in sai da conta e não tira
 *   ponto; com todas fora, a parte vale cheia.
 * - Acompanhamento: (check-ins + pré-consultas preenchidas) ÷ (semanas +
 *   pré-consultas devidas). O check-in da semana corrente soma só quando
 *   existe: a semana em andamento não pune.
 * - Hábitos: a média das metades que têm meta — água (média diária de
 *   min(água ÷ meta, 1)) e dieta (dias com a dieta marcada). Sem meta nenhuma,
 *   vale cheia: não se pune o que não depende do aluno.
 */
import { semanaBrasilia } from "@/lib/dataBrasilia";
import { somarDias } from "@/lib/agendaMetodo";

export const PESOS_SCORE = { versao: 1, constancia: 50, acompanhamento: 30, habitos: 20 } as const;
export const SEMANAS_DO_SCORE = 4;
export const SCORE_VERDE = 80;
export const SEMANAS_VERDES = 3;
export const QUEDA_VERMELHA = 15;

export type EntradaScore = {
  /** A data de referência (hoje, na rotina). */
  ref: string;
  /** A data de entrada no Método. */
  entrada: string;
  metaSemanal: number;
  metaAguaMl: number;
  temDieta: boolean;
  /** Os dias com treino concluído no app ou presença na academia. */
  diasDeTreino: string[];
  checkins: { semana: string; dor: boolean; precisa_ajuda: boolean; falta_justificada: boolean }[];
  /** As consultas marcadas (pela data de Brasília), com a pré-consulta preenchida ou não. */
  preconsultas: { data: string; preenchida: boolean }[];
  habitos: { data: string; agua_ml: number; dieta_marcada: boolean }[];
};

export type Score = { score: number; constancia: number; acompanhamento: number; habitos: number; versao: number };

const arredondar2 = (n: number) => Math.round(n * 100) / 100;

function domingo(data: string): string {
  return semanaBrasilia(new Date(`${data}T12:00:00-03:00`)).inicio;
}

export function calcularScore(e: EntradaScore): Score | null {
  const atual = domingo(e.ref);
  const semanas = [4, 3, 2, 1].map((n) => somarDias(atual, -7 * n)).filter((s) => s >= e.entrada);
  if (!semanas.length) return null;
  const inicio = semanas[0];
  const meta = Math.max(e.metaSemanal || 3, 1);

  const dias = new Set(e.diasDeTreino.filter((d) => d >= inicio && d < atual));
  const fora = (s: string) => e.checkins.some((k) => k.semana === s && (k.dor || k.precisa_ajuda || k.falta_justificada));
  const contadas = semanas.filter((s) => !fora(s));
  const constancia = contadas.length
    ? contadas.reduce((soma, s) => {
        const fim = somarDias(s, 7);
        const treinos = [...dias].filter((d) => d >= s && d < fim).length;
        return soma + Math.min(treinos / meta, 1);
      }, 0) / contadas.length
    : 1;

  let itens = semanas.length;
  let feitos = e.checkins.filter((k) => semanas.includes(k.semana)).length;
  if (e.checkins.some((k) => k.semana === atual)) {
    itens += 1;
    feitos += 1;
  }
  const devidas = e.preconsultas.filter((p) => p.data >= inicio && p.data <= e.ref);
  itens += devidas.length;
  feitos += devidas.filter((p) => p.preenchida).length;
  const acompanhamento = itens === 0 ? 1 : feitos / itens;

  const totalDias = 7 * semanas.length;
  const naJanela = e.habitos.filter((h) => h.data >= inicio && h.data < atual);
  const partes: number[] = [];
  if (e.metaAguaMl > 0) partes.push(naJanela.reduce((s, h) => s + Math.min(h.agua_ml / e.metaAguaMl, 1), 0) / totalDias);
  if (e.temDieta) partes.push(naJanela.filter((h) => h.dieta_marcada).length / totalDias);
  const habitos = partes.length ? partes.reduce((s, p) => s + p, 0) / partes.length : 1;

  return {
    score: Math.round(PESOS_SCORE.constancia * constancia + PESOS_SCORE.acompanhamento * acompanhamento + PESOS_SCORE.habitos * habitos),
    constancia: arredondar2(PESOS_SCORE.constancia * constancia),
    acompanhamento: arredondar2(PESOS_SCORE.acompanhamento * acompanhamento),
    habitos: arredondar2(PESOS_SCORE.habitos * habitos),
    versao: PESOS_SCORE.versao,
  };
}

export type LinhaScore = { semana: string; score: number; constancia: number; acompanhamento: number; habitos: number };

/** A tendência: a diferença para o score de 2 semanas antes, ou null. */
export function tendenciaDoScore(atual: number | null | undefined, anterior: number | null | undefined): number | null {
  if (atual == null || anterior == null) return null;
  return atual - anterior;
}

/** Score em queda de 15 pontos ou mais em 2 semanas: o vermelho. */
export function scoreEmQueda(atual: number | null | undefined, anterior: number | null | undefined): boolean {
  const t = tendenciaDoScore(atual, anterior);
  return t !== null && -t >= QUEDA_VERMELHA;
}

/** 80 ou mais nas 3 últimas semanas seguidas: o verde ("Reconheça"). */
export function emTracao(historico: LinhaScore[]): boolean {
  const ordem = [...historico].sort((a, b) => (a.semana < b.semana ? 1 : -1)).slice(0, SEMANAS_VERDES);
  if (ordem.length < SEMANAS_VERDES) return false;
  for (let i = 1; i < ordem.length; i++) if (somarDias(ordem[i].semana, 7) !== ordem[i - 1].semana) return false;
  return ordem.every((l) => l.score >= SCORE_VERDE);
}

/**
 * O que fazer para subir, em linguagem que convida e não cobra: o treino da
 * semana contra a meta, o check-in da semana e os hábitos do dia.
 */
export function dicasParaSubir(semana: { treinos: number; meta: number; checkin: boolean }): string[] {
  const dicas: string[] = [];
  const meta = Math.max(semana.meta, 1);
  if (semana.treinos < meta) dicas.push(`${semana.treinos} de ${meta} treinos desta semana`);
  else dicas.push(`Meta de treinos da semana cumprida (${semana.treinos} de ${meta})`);
  if (!semana.checkin) dicas.push("Responda o check-in da semana");
  dicas.push("Marque a água e a dieta no app");
  return dicas;
}
