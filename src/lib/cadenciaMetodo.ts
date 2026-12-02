/**
 * A cadência do Método ARKE por nível (especificação de 01/12/2026).
 *
 * Espelho de `public.cadencia_do_nivel()` (20261491010000):
 * `operacaoMentor.espelhos.test.ts` confere os números dos dois lados.
 *
 * - O prazo do chat é em horas de expediente da célula (o gatilho do SLA
 *   soma só as horas úteis).
 * - O ajuste do plano vence no fim da janela: sem versão nova do treino ou da
 *   dieta nesse prazo, nasce o chamado "Revisão do plano".
 * - A consulta periódica, depois dos 90 dias, fica prevista no começo da
 *   janela: é melhor o mentor marcar cedo do que a consulta vencer.
 * - A capacidade é a referência por mentor; o Elite pesa como três
 *   Integrados, e o teto em alunos equivalentes é o máximo do Integrado.
 */

export type NivelMetodo = "integrado" | "elite";

export type Cadencia = {
  chatHoras: number;
  ajusteSemanas: { min: number; max: number };
  consultaDias: { min: number; max: number };
  capacidade: { min: number; max: number };
  pesoEquivalente: number;
};

export const CADENCIA: Record<NivelMetodo, Cadencia> = {
  integrado: {
    chatHoras: 24,
    ajusteSemanas: { min: 4, max: 6 },
    consultaDias: { min: 60, max: 90 },
    capacidade: { min: 80, max: 120 },
    pesoEquivalente: 1,
  },
  elite: {
    chatHoras: 4,
    ajusteSemanas: { min: 2, max: 2 },
    consultaDias: { min: 30, max: 45 },
    capacidade: { min: 25, max: 40 },
    pesoEquivalente: 3,
  },
};

export const ROTULO_NIVEL: Record<NivelMetodo, string> = { integrado: "Integrado", elite: "Elite" };

/** O nível do Método de um plano; o Free não tem cadência. */
export function nivelDoPlano(plano: string | null | undefined): NivelMetodo | null {
  return plano === "elite" || plano === "integrado" ? plano : null;
}

/** O prazo da resposta no chat, em horas de expediente. */
export function prazoChatHoras(nivel: NivelMetodo): number {
  return CADENCIA[nivel].chatHoras;
}

/** Em quantos dias o ciclo de ajuste vence (o fim da janela). */
export function cicloDeAjusteDias(nivel: NivelMetodo): number {
  return CADENCIA[nivel].ajusteSemanas.max * 7;
}

/** Em quantos dias a consulta periódica fica prevista (o começo da janela). */
export function diasAteConsultaPeriodica(nivel: NivelMetodo): number {
  return CADENCIA[nivel].consultaDias.min;
}

/** O teto de cada mentor em alunos equivalentes: 120 Integrados, ou 40 Elite. */
export const TETO_EQUIVALENTES = CADENCIA.integrado.capacidade.max * CADENCIA.integrado.pesoEquivalente;

/** A carga em alunos equivalentes: um Elite pesa como três Integrados. */
export function alunosEquivalentes(carga: { integrados: number; elites: number }): number {
  return carga.integrados * CADENCIA.integrado.pesoEquivalente + carga.elites * CADENCIA.elite.pesoEquivalente;
}

/** Acima do teto, a Operação avisa; a partir de 90%, mostra que está perto. */
export function situacaoDaCarga(equivalentes: number, teto = TETO_EQUIVALENTES): "folga" | "perto" | "acima" {
  if (equivalentes > teto) return "acima";
  if (equivalentes >= teto * 0.9) return "perto";
  return "folga";
}
