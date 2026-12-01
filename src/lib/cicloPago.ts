import { somarMeses } from "./rondaDiaria";

/**
 * O fim do último ciclo pago e a volta de quem ficou sem pagar (decisão do
 * responsável, 01/12/2026).
 *
 * "Quem volta a pagar só refaz o Mapa se tiverem passado 3 meses ou mais desde
 * o fim do último ciclo pago; com menos, volta direto com o Mapa que já tinha."
 *
 * O fim de um ciclo pago é o vencimento da mensalidade confirmada mais o
 * período do plano dela (mensal, 1 mês; trimestral, 3; semestral, 6; anual,
 * 12). Sem o plano (a mensalidade avulsa, ou o plano que a leitura não trouxe),
 * vale o mensal, o menor: na dúvida, o aluno não é chamado a refazer.
 *
 * A volta é a mensalidade confirmada cujo vencimento cai 3 meses ou mais depois
 * do fim do ciclo pago anterior a ela. O Mapa respondido antes da volta mais
 * recente pede um Mapa novo; o respondido depois dela, não.
 *
 * Datas são texto `AAAA-MM-DD` (as colunas `date`), comparadas como texto.
 */

export const PERIODICIDADES = ["mensal", "trimestral", "semestral", "anual"] as const;
export type Periodicidade = (typeof PERIODICIDADES)[number];

const MESES_DO_PLANO: Record<Periodicidade, number> = { mensal: 1, trimestral: 3, semestral: 6, anual: 12 };

/** Os meses sem pagar a partir dos quais a volta pede um Mapa novo. */
export const MESES_SEM_PAGAR_PARA_REFAZER_O_MAPA = 3;

export type MensalidadeConfirmada = { vencimento: string; periodicidade: Periodicidade | null };

/** O dia em que acaba o ciclo pago por esta mensalidade. */
export function fimDoCiclo(m: MensalidadeConfirmada): string {
  return somarMeses(m.vencimento, MESES_DO_PLANO[m.periodicidade ?? "mensal"] ?? 1);
}

/** O fim do último ciclo pago: o mais tarde entre os fins de ciclo das mensalidades confirmadas, ou null sem nenhuma. */
export function fimDoUltimoCicloPago(confirmadas: MensalidadeConfirmada[]): string | null {
  let fim: string | null = null;
  for (const m of confirmadas) {
    const f = fimDoCiclo(m);
    if (fim === null || f > fim) fim = f;
  }
  return fim;
}

/** A data da volta mais recente (o vencimento da mensalidade que voltou a ser paga), ou null se o aluno nunca ficou 3 meses sem pagar. */
export function ultimaVolta(confirmadas: MensalidadeConfirmada[]): string | null {
  const ordenadas = [...confirmadas].sort((a, b) => (a.vencimento < b.vencimento ? -1 : a.vencimento > b.vencimento ? 1 : 0));
  let volta: string | null = null;
  let fimAnterior: string | null = null;
  for (const m of ordenadas) {
    if (fimAnterior !== null && m.vencimento >= somarMeses(fimAnterior, MESES_SEM_PAGAR_PARA_REFAZER_O_MAPA)) volta = m.vencimento;
    const f = fimDoCiclo(m);
    if (fimAnterior === null || f > fimAnterior) fimAnterior = f;
  }
  return volta;
}

/**
 * A volta pede um Mapa novo? Só quando o aluno ficou 3 meses ou mais sem ciclo
 * pago e o Mapa que ele tem é de antes da volta. Sem Mapa, quem decide é o
 * "fazer" de sempre.
 */
export function voltaPedeMapaNovo(confirmadas: MensalidadeConfirmada[], mapaRespondidoEm: string | null): boolean {
  if (!mapaRespondidoEm) return false;
  const volta = ultimaVolta(confirmadas);
  return volta !== null && mapaRespondidoEm < volta;
}
