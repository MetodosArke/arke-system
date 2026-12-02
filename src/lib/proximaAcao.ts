/**
 * A Próxima Ação da home do aluno.
 *
 * A diretriz do projeto manda a home abrir respondendo "o que eu faço agora".
 * Antes ela abria com quatro atalhos de navegação — um menu, não uma ação — e
 * o aluno que tinha acabado o acolhimento e ainda não recebera treino não
 * encontrava nada dirigido a ele.
 *
 * Regras de linguagem que valem aqui tanto quanto a lógica:
 *
 * - nada de punição. Treino não registrado não é falha do aluno: pode ser dia
 *   de descanso, viagem, trabalho. O texto convida, não cobra.
 * - quando a bola está com a academia (ficha não publicada), a home diz isso
 *   em vez de mandar o aluno procurar algo que não existe.
 * - "em dia" é um desfecho legítimo e precisa existir, senão a tela inventa
 *   pendência para ter o que mostrar.
 */

import type { PendenciaMapa } from "./mapa/checkRota";

export type ChaveAcao =
  | "carregando"
  | "mensalidade_em_aberto"
  | "mensagem_nova"
  | "mapa"
  | "preconsulta"
  | "checkin_semanal"
  | "aguardando_ficha"
  | "treinar_hoje"
  | "check_in"
  | "hidratacao"
  | "em_dia";

export type ProximaAcao = {
  chave: ChaveAcao;
  titulo: string;
  descricao: string;
  /** Rótulo do botão; ausente quando não há nada que o aluno possa fazer. */
  acao?: string;
  /** Rota para onde o botão leva, ou âncora na própria home. */
  destino?: string;
  ancora?: string;
  /** Endereço de fora do app que o botão abre em outra aba: a fatura do Asaas. */
  link?: string;
};

export type EstadoAluno = {
  /**
   * `undefined` enquanto a consulta não respondeu.
   *
   * O tipo distingue "ainda não sei" de "não tem ficha" porque confundir os
   * dois foi um bug real: a home chamava esta função antes das queries
   * resolverem, `undefined` virava `false` num `Boolean()`, e todo aluno
   * via "Sua ficha está sendo preparada" em cada carregamento — inclusive
   * quem treina há meses. Deixar o desconhecido representável no tipo torna
   * essa classe de erro impossível de repetir em silêncio.
   */
  temTreinoAtivo: boolean | undefined;
  treinoDeHojeConcluido: boolean;
  respondeuCheckinHoje: boolean;
  aguaMl: number;
  metaAguaMl: number;
  tituloTreino?: string | null;
  /**
   * A conversa com mensagem da equipe (ou do mentor) que o aluno ainda não
   * leu, ou null. Ausente enquanto a consulta não respondeu: não segura a
   * Próxima Ação, que segue pelo resto até a resposta chegar.
   */
  mensagemNova?: CanalMensagemNova | null;
  /**
   * A mensalidade da academia vencida e ainda em aberto (a mais antiga), ou
   * null. Ausente enquanto a consulta não respondeu, como a mensagem nova.
   */
  mensalidadeEmAberto?: { vencimento: string; faturaUrl: string | null } | null;
  /**
   * O Mapa ARKE (25/11/2026): "fazer" sem nenhum, "refazer" aos 90 dias,
   * "voltar" para quem voltou a pagar depois de 3 meses ou mais sem ciclo
   * pago, "completar" quando o Mapa recente é menor que o de agora
   * (01/12/2026), ou null. Ausente enquanto a consulta não respondeu,
   * como a mensagem nova.
   */
  mapa?: PendenciaMapa | null;
  /**
   * A consulta do Método que começa em até 3 dias com a pré-consulta ainda
   * por preparar (agendaMetodo.ts), ou null. Ausente enquanto a consulta não
   * respondeu, como a mensagem nova.
   */
  preconsulta?: { consultaId: string; marco: string } | null;
  /** Se o app pede o check-in semanal do Método hoje (checkinSemanal.ts). */
  checkinSemanal?: boolean;
};

export type CanalMensagemNova = "mentor" | "treino" | "dieta";

/**
 * A conversa que a home aponta, pelas não lidas de cada uma. O mentor vem
 * primeiro: no Método é ele quem conduz, e as conversas da academia viram
 * histórico; depois o treino, e por fim a nutrição.
 */
export function canalDaMensagemNova(naoLidas: { mentor: number; treino: number; dieta: number }): CanalMensagemNova | null {
  if (naoLidas.mentor > 0) return "mentor";
  if (naoLidas.treino > 0) return "treino";
  if (naoLidas.dieta > 0) return "dieta";
  return null;
}

const MENSAGEM_NOVA: Record<CanalMensagemNova, Omit<ProximaAcao, "chave">> = {
  mentor: {
    titulo: "Nova mensagem do seu mentor ARKE",
    descricao: "Seu mentor escreveu para você. A conversa fica na tela de treino.",
    acao: "Ler mensagem",
    destino: "/app/treinos",
  },
  treino: {
    titulo: "Nova mensagem do seu treinador",
    descricao: "A equipe da academia respondeu você. A conversa fica no fim da tela de treino.",
    acao: "Ler mensagem",
    destino: "/app/treinos",
  },
  dieta: {
    titulo: "Nova mensagem da nutrição",
    descricao: "A nutrição respondeu você. A conversa fica no fim da tela de dieta.",
    acao: "Ler mensagem",
    destino: "/app/dieta",
  },
};

export function definirProximaAcao(estado: EstadoAluno): ProximaAcao {
  // Ainda não sabemos. Devolver qualquer conselho aqui seria inventar: a
  // tela mostra um esqueleto até haver resposta.
  if (estado.temTreinoAtivo === undefined) {
    return {
      chave: "carregando",
      titulo: "",
      descricao: "",
    };
  }

  // A mensalidade vencida vem primeiro: é o que o aviso no celular do D+1 e do
  // D+3 promete ("Toque para pagar"), e o acesso tem prazo (5 dias de
  // tolerância). O texto informa e abre a fatura, sem cobrar nem ameaçar.
  if (estado.mensalidadeEmAberto) {
    const { vencimento, faturaUrl } = estado.mensalidadeEmAberto;
    const data = `${vencimento.slice(8, 10)}/${vencimento.slice(5, 7)}/${vencimento.slice(0, 4)}`;
    return faturaUrl
      ? {
          chave: "mensalidade_em_aberto",
          titulo: "Sua mensalidade está em aberto",
          descricao: `Venceu em ${data}. Na fatura você paga por PIX, boleto ou cartão.`,
          acao: "Pagar mensalidade",
          link: faturaUrl,
        }
      : {
          chave: "mensalidade_em_aberto",
          titulo: "Sua mensalidade está em aberto",
          descricao: `Venceu em ${data}. A fatura aparece nos seus pagamentos assim que for gerada.`,
          acao: "Ver pagamentos",
          destino: "/app/perfil",
        };
  }

  // Mensagem da equipe não lida vem antes do resto: é a Próxima Ação, e não um
  // cartão a mais, para a home continuar com uma ação só. Ler leva um toque, e
  // a resposta costuma mudar o resto (o ajuste do treino de hoje, a dúvida da
  // dieta). Aberta a conversa, ela fica lida e a home volta ao treino.
  if (estado.mensagemNova) {
    return { chave: "mensagem_nova", ...MENSAGEM_NOVA[estado.mensagemNova] };
  }

  // O Mapa ARKE: uma vez na entrada (e de novo aos 90 dias), para a equipe
  // montar o acompanhamento. Convite, sem cobrança.
  if (estado.mapa === "fazer") {
    return {
      chave: "mapa",
      titulo: "Faça o seu Mapa ARKE",
      descricao: "Algumas perguntas para a equipe montar o seu acompanhamento. Leva de 3 a 15 minutos.",
      acao: "Começar",
      destino: "/app/mapa",
    };
  }
  if (estado.mapa === "refazer") {
    return {
      chave: "mapa",
      titulo: "Refaça o seu Mapa ARKE",
      descricao: "Fechamos 90 dias. Refaça o Mapa para comparar com o primeiro e ajustar o caminho.",
      acao: "Refazer",
      destino: "/app/mapa",
    };
  }
  if (estado.mapa === "completar") {
    return {
      chave: "mapa",
      titulo: "Complete o seu Mapa ARKE",
      descricao: "Faltam só algumas perguntas para o seu acompanhamento. As que você já respondeu continuam valendo.",
      acao: "Completar",
      destino: "/app/mapa",
    };
  }
  if (estado.mapa === "voltar") {
    return {
      chave: "mapa",
      titulo: "Que bom ter você de volta",
      descricao: "Faz 3 meses ou mais desde o fim do seu último ciclo pago. Refaça o seu Mapa ARKE para a equipe ajustar o acompanhamento ao seu momento de hoje.",
      acao: "Refazer o Mapa",
      destino: "/app/mapa",
    };
  }

  // A pré-consulta do Método (D-3): três itens curtos para o mentor chegar à
  // consulta sabendo como foi o caminho. Convite, sem cobrança.
  if (estado.preconsulta) {
    return {
      chave: "preconsulta",
      titulo: "Prepare a sua consulta",
      descricao: `${estado.preconsulta.marco}. Atualize o peso, refaça a leitura postural se quiser e responda 5 perguntas rápidas.`,
      acao: "Preparar",
      destino: `/app/preconsulta/${estado.preconsulta.consultaId}`,
    };
  }

  // O check-in da semana do Método: menos de um minuto, no dia que o aluno escolheu.
  if (estado.checkinSemanal) {
    return {
      chave: "checkin_semanal",
      titulo: "Como foi a sua semana?",
      descricao: "O check-in semanal leva menos de um minuto e ajuda o seu mentor a ajustar o caminho com você.",
      acao: "Responder",
      destino: "/app/checkin-semanal",
    };
  }

  // A academia ainda não publicou a prescrição. O aluno não tem o que fazer, e
  // fingir que tem seria pior do que dizer a verdade.
  if (!estado.temTreinoAtivo) {
    return {
      chave: "aguardando_ficha",
      titulo: "Sua ficha está sendo preparada",
      descricao:
        "A equipe está montando seu treino. Assim que publicar, ele aparece aqui — você recebe o aviso.",
    };
  }

  if (!estado.treinoDeHojeConcluido) {
    return {
      chave: "treinar_hoje",
      titulo: "Treino de hoje",
      descricao: estado.tituloTreino
        ? `${estado.tituloTreino} está esperando por você.`
        : "Seu treino de hoje está pronto.",
      acao: "Abrir treino",
      destino: "/app/treinos",
    };
  }

  // Treino feito: a pergunta da vez é como está sendo seguir o plano — é dela
  // que sai o sinal de barreira para a equipe agir antes do abandono.
  if (!estado.respondeuCheckinHoje) {
    return {
      chave: "check_in",
      titulo: "Como está sendo seguir seu plano?",
      descricao: "Treino de hoje concluído. Conte como está sendo — leva um toque.",
      acao: "Responder",
      ancora: "check-in-do-dia",
    };
  }

  if (estado.metaAguaMl > 0 && estado.aguaMl < estado.metaAguaMl) {
    const faltamMl = estado.metaAguaMl - estado.aguaMl;
    return {
      chave: "hidratacao",
      titulo: "Falta água para fechar o dia",
      descricao: `Faltam ${(faltamMl / 1000).toFixed(1).replace(".", ",")} L para a sua meta de hoje.`,
      acao: "Registrar água",
      // A água saiu da home e passou a morar só na tela de dieta, onde já
      // estava duplicada. Por isso aqui é rota e não âncora: o botão leva o
      // aluno até lá em vez de rolar uma tela que não tem mais o campo.
      destino: "/app/dieta",
    };
  }

  return {
    chave: "em_dia",
    titulo: "Você está em dia",
    descricao: "Treino, check-in e hidratação de hoje estão registrados. Bom trabalho.",
  };
}
