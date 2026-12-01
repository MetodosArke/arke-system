import { type Pilar } from "./conteudo";

/**
 * O que o relatório do Mapa diz à própria pessoa (decisão de 01/12/2026): um
 * relatório só, completo, que mostra onde ela está e o que precisa de atenção,
 * e fecha com o caminho para chegar lá. Sem promessa de resultado.
 */

/**
 * Por prioridade, o primeiro passo seguro, em linguagem simples e sem promessa
 * de resultado nem de prazo (revisão de 01/12/2026). Para a equipe técnica revisar.
 */
export const O_QUE_TRABALHAR: Record<Pilar, string> = {
  sono: "Combinar um horário de dormir e de acordar que caiba no seu dia, e observar como você acorda nas semanas seguintes.",
  energia: "Olhar juntos para treino, alimentação e descanso, e ajustar um de cada vez, sem acrescentar cobranças.",
  dor: "Antes de buscar carga, mover o corpo sem dor: mobilidade, fortalecimento e progressão com cuidado, com a orientação da equipe.",
  mente: "Fazer do treino um momento seu no dia, com constância e sem cobrança, no ritmo que for possível.",
  alimentacao: "Organizar as refeições e a água para a sua rotina real, sem dieta da moda.",
  movimento: "Começar no seu ritmo e evoluir semana a semana: a regularidade vale mais que começar forte.",
  trabalho: "Montar um plano que caiba nos dias e no tempo que você tem, e não o contrário.",
  vinculos: "Definir um motivo claro para treinar e, se fizer sentido, treinar com alguém ou em grupo.",
};

/** De onde vem o fecho do relatório: o Método pela academia, o Método direto da ArkeFit, ou nenhum (quem já está no Método). */
export type ChamadaDoRelatorio = { tipo: "academia"; organizationId: string } | { tipo: "direto" };

export const ITENS_DO_METODO = [
  "um mentor e uma nutricionista acompanhando você de perto;",
  "o plano de treino e de alimentação montado a partir deste Mapa;",
  "a jornada em fases, do primeiro passo à autonomia: M.A.P.A.®, B.A.S.E.®, R.O.T.A.®, A.P.E.X.® e L.E.G.A.D.O.®;",
  "conversas de acompanhamento e relatórios da sua evolução.",
] as const;

/** O título e o texto do fecho, conforme quem oferece. Sem a oferta do Método na academia, o fecho chama para a equipe. */
export function fechoDoRelatorio(chamada: ChamadaDoRelatorio, academia: string, academiaVendeMetodo: boolean) {
  if (chamada.tipo === "direto" || academiaVendeMetodo) {
    return {
      titulo: "Como chegar lá: o Método ARKE",
      texto:
        "Este Mapa mostra onde você está e o que precisa de atenção. Transformar isso em plano, e o plano em rotina, é o que o Método ARKE faz:",
      itens: ITENS_DO_METODO,
      convite:
        chamada.tipo === "direto"
          ? "Quer começar? Responda a quem enviou este relatório e a equipe da ArkeFit monta o seu acompanhamento."
          : `Quer começar? Fale com a equipe da ${academia} para entrar no Método ARKE.`,
    };
  }
  return {
    titulo: "Como chegar lá",
    texto: "Este Mapa mostra onde você está e o que precisa de atenção. O próximo passo é transformar isso em plano.",
    itens: [] as readonly string[],
    convite: `Fale com a equipe da ${academia} para montar o seu acompanhamento a partir deste Mapa.`,
  };
}
