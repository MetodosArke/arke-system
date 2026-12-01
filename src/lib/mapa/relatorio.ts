import { ROTULO_PILAR, type Perfil, type Pilar } from "./conteudo";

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

/** Por prioridade, por que o pilar importa: o "porquê" ao lado do equilíbrio. */
export const POR_QUE_IMPORTA: Record<Pilar, string> = {
  sono: "O sono é quando o corpo se recupera: ele pesa na energia, no humor e na fome do dia seguinte.",
  energia: "A disposição decide se o treino e o resto do dia cabem na sua rotina.",
  dor: "Dor e desconforto limitam o movimento e tiram a vontade de treinar.",
  mente: "Estresse e cansaço mental pesam no sono, na energia e na constância.",
  alimentacao: "A alimentação dá a energia do dia e a base para a recuperação do treino.",
  movimento: "O condicionamento sustenta as tarefas do dia a dia e a evolução no treino.",
  trabalho: "Quando a rotina aperta, o tempo e a energia para se cuidar são os primeiros a sumir.",
  vinculos: "Ter apoio e um motivo claro ajuda a manter a constância nos dias difíceis.",
};

/**
 * A frase da capa: mostra que entendemos a rotina da pessoa, pelo primeiro
 * perfil, traduzida para ela, sem rótulo nem nome de perfil, acolhedora e sem
 * promessa (decisão de 01/12/2026).
 */
export const FRASE_DO_PERFIL: Record<Perfil, string> = {
  rotina_intensa:
    "Sua rotina exige bastante de você. O primeiro passo não é acrescentar cobranças, mas construir uma estratégia realista que caiba na sua semana.",
  recomeco:
    "Recomeçar faz parte do caminho de muita gente. O primeiro passo não é compensar o tempo parado, mas criar uma rotina pequena e possível, que você consiga manter.",
  cuidado_especial:
    "Seu corpo pede atenção e cuidado. O primeiro passo é conhecer bem a sua história e respeitar o seu ritmo, com cada adaptação explicada.",
  equilibrio:
    "Você está numa fase que pede cuidado além do treino. O primeiro passo é fazer do treino um momento seu, sem cobrança, no ritmo que for possível.",
  vitalidade:
    "Você quer manter a saúde, a autonomia e a disposição para o dia a dia. O primeiro passo é cuidar da força e do equilíbrio com segurança, no seu tempo.",
  alta_performance:
    "Você tem um objetivo claro de desempenho. O primeiro passo é transformar esse objetivo em metas que se medem, com uma progressão planejada.",
};

export const FRASE_SEM_PERFIL =
  "O seu Mapa mostra como está a sua rotina hoje. O primeiro passo é construir, a partir dele, uma estratégia realista que caiba na sua semana.";

export const fraseDaCapa = (perfis: Perfil[]) => (perfis[0] ? FRASE_DO_PERFIL[perfis[0]] : FRASE_SEM_PERFIL);

/** Uma avaliação física, só o que o relatório mostra. */
export type MedidaDaAvaliacao = { data_avaliacao: string; peso_kg: number | null; perim_cintura: number | null };

export type CartaoDeMedida = { rotulo: string; unidade: string; valor: number; diferenca: number | null };

/**
 * As medidas do relatório, das duas últimas avaliações (a mais nova primeiro).
 * Só o que foi medido, nada estimado; a diferença só com as duas medições.
 * Sem avaliação, ou sem peso nem cintura, nulo: a seção não aparece.
 */
export function medidasDoRelatorio(avaliacoes: MedidaDaAvaliacao[]) {
  const [atual, anterior] = avaliacoes;
  if (!atual) return null;
  const cartoes: CartaoDeMedida[] = [];
  for (const [rotulo, unidade, chave] of [["Peso", "kg", "peso_kg"], ["Cintura", "cm", "perim_cintura"]] as const) {
    const valor = atual[chave];
    if (valor == null) continue;
    const antes = anterior?.[chave];
    cartoes.push({ rotulo, unidade, valor: Number(valor), diferenca: antes == null ? null : Math.round((Number(valor) - Number(antes)) * 10) / 10 });
  }
  if (!cartoes.length) return null;
  return { data: atual.data_avaliacao, dataAnterior: anterior?.data_avaliacao ?? null, cartoes };
}

/**
 * O plano de evolução de 30, 60 e 90 dias: metas de processo, nas conversas
 * do Check de Rota (a primeira pode ser aos 21 dias). Sem prometer perda de
 * peso nem correção postural.
 */
export function planoDeEvolucao(primeiroCheck: 21 | 30, prioridades: Pilar[]) {
  const rotinas = (["sono", "alimentacao"] as const).filter((p) => prioridades.includes(p)).map((p) => (p === "sono" ? "de sono" : "de alimentação"));
  const primeira = [
    "Conferir a constância que combinamos e como a rotina está encaixando na sua semana.",
    rotinas.length ? `Olhar juntos a sua rotina ${rotinas.join(" e a ")}.` : "",
    prioridades.length ? `Conversar sobre as suas prioridades: ${prioridades.map((p) => ROTULO_PILAR[p].toLowerCase()).join(", ")}.` : "",
  ].filter(Boolean);
  return [
    { dias: primeiroCheck, titulo: "Primeira conversa", texto: primeira.join(" ") },
    { dias: 60, titulo: "Ajuste do plano", texto: "Ver o que funcionou, o que não coube na sua semana, e ajustar o plano." },
    { dias: 90, titulo: "O Mapa de novo", texto: "Responder o Mapa outra vez e comparar com este, pilar por pilar." },
  ];
}

/** De onde vem o fecho do relatório: o Método pela academia, o Método direto da ArkeFit, ou nenhum (quem já está no Método). */
export type ChamadaDoRelatorio = { tipo: "academia"; organizationId: string } | { tipo: "direto" };

export const ITENS_DO_METODO = [
  "um mentor e uma nutricionista acompanhando você de perto;",
  "o plano de treino e de alimentação montado a partir deste Mapa;",
  "a jornada em fases, do primeiro passo à autonomia: M.A.P.A.®, B.A.S.E.®, R.O.T.A.®, A.P.E.X.® e L.E.G.A.D.O.®;",
  "conversas de acompanhamento e relatórios da sua evolução.",
] as const;

/** O convite (decisão do responsável de 01/12/2026: a sessão estratégica). */
export const TEXTO_DA_SESSAO =
  "Você já tem um mapa do seu momento. Na sessão estratégica, vamos conversar sobre seus objetivos, validar suas prioridades e mostrar como seria um acompanhamento ARKE estruturado para sua rotina.";

/**
 * O convite, conforme quem oferece: o lead comercial recebe o Método direto da
 * ArkeFit; a academia que vende o Método, o Método pela academia; a que não
 * vende, o acompanhamento com a equipe. Quem já está no Método não recebe
 * (sem `chamada`, o relatório não chama esta função).
 */
export function fechoDoRelatorio(chamada: ChamadaDoRelatorio, academia: string, academiaVendeMetodo: boolean) {
  const titulo = "Próximo passo: a sessão estratégica";
  if (chamada.tipo === "direto") {
    return {
      titulo,
      texto: TEXTO_DA_SESSAO,
      itens: ITENS_DO_METODO,
      convite: "Para agendar, responda a quem enviou este relatório: a equipe da ArkeFit apresenta o Método ARKE para a sua rotina.",
    };
  }
  if (academiaVendeMetodo) {
    return {
      titulo,
      texto: TEXTO_DA_SESSAO,
      itens: ITENS_DO_METODO,
      convite: `Para agendar, fale com a equipe da ${academia}: ela apresenta o Método ARKE e como ele cabe na sua rotina.`,
    };
  }
  return {
    titulo,
    texto: TEXTO_DA_SESSAO,
    itens: [] as readonly string[],
    convite: `Para agendar, fale com a equipe da ${academia}: o acompanhamento é com ela, a partir deste Mapa.`,
  };
}
