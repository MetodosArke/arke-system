import { type Pilar } from "./conteudo";

/**
 * O que o relatório do Mapa diz à própria pessoa (decisão de 02/12/2026): um
 * relatório só, completo, que mostra onde ela está e o que precisa de atenção,
 * e fecha com o caminho para chegar lá. Sem promessa de resultado.
 */

/** Por prioridade: o que trabalhar, em linguagem simples. Primeira versão, para a equipe técnica revisar. */
export const O_QUE_TRABALHAR: Record<Pilar, string> = {
  sono: "Dormir melhor muda tudo: energia, humor, fome e resultado do treino. O ponto de partida é uma rotina de sono que caiba no seu dia.",
  energia: "Chegar ao fim do dia com disposição vem de três coisas juntas: treino na medida certa, alimentação e descanso.",
  dor: "Antes de buscar carga, o corpo precisa se mover sem dor. Mobilidade, fortalecimento e progressão com cuidado vêm primeiro.",
  mente: "O treino também é o seu momento do dia. Constância e um ambiente sem cobrança ajudam a baixar o estresse.",
  alimentacao: "Comer bem não é dieta da moda: é organizar as refeições e a água para a sua rotina real.",
  movimento: "O condicionamento cresce com regularidade. Começar no seu ritmo e evoluir semana a semana vale mais que começar forte.",
  trabalho: "Com a rotina apertada, o plano precisa caber nos dias e no tempo que você tem, e não o contrário.",
  vinculos: "Ter com quem contar e um motivo claro para treinar sustenta a constância nos dias difíceis.",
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
