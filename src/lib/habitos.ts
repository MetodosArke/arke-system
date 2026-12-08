import type { Pilar } from "@/lib/mapa/conteudo";

/**
 * Os hábitos da semana por pilar, aprovados pelo Jean em 08/12/2026. O aluno
 * vê as prioridades do Mapa (até 3) e escolhe 1 dos 2 hábitos de cada uma.
 */
export const HABITOS: Record<Pilar, readonly [string, string]> = {
  sono: ["Deitar no mesmo horário em 5 noites da semana.", "Deixar o celular longe da cama 30 min antes de dormir."],
  energia: ["Tomar café da manhã ou fazer um lanche antes das 10h.", "Fazer uma pausa de 5 min para levantar e andar a cada 2 horas de trabalho."],
  dor: ["Fazer 5 min de mobilidade (pescoço, ombros e quadril) ao acordar.", "Ajustar a postura no trabalho uma vez por dia (tela na altura dos olhos, pés apoiados)."],
  mente: ["Fazer 3 min de respiração lenta (inspirar em 4, soltar em 6) uma vez por dia.", "Fazer uma caminhada de 10 min sem celular, 3 vezes na semana."],
  alimentacao: ["Beber uma garrafa de água a mais por dia.", "Pôr uma fonte de proteína em todas as refeições principais."],
  movimento: ["Cumprir os dias de treino da semana.", "Andar 7 mil passos ou fazer 20 min de caminhada nos dias sem treino."],
  trabalho: ["Deixar o treino da semana marcado na agenda no domingo.", "Ter um horário fixo para terminar o trabalho em 4 dias da semana."],
  vinculos: ["Treinar ou caminhar uma vez na semana com alguém.", "Reservar um tempo na semana para algo que te faz bem."],
};

/** Quantos dias marcados caem na semana (segunda a domingo) que começa em `inicioSemana`. */
export function diasNaSemana(dias: readonly string[], inicioSemana: string, fimSemana: string): number {
  return dias.filter((d) => d >= inicioSemana && d <= fimSemana).length;
}
