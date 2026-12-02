import { describe, it, expect } from "vitest";
import { canalDaMensagemNova, definirProximaAcao, type EstadoAluno } from "./proximaAcao";

const BASE: EstadoAluno = {
  temTreinoAtivo: true,
  treinoDeHojeConcluido: false,
  respondeuCheckinHoje: false,
  aguaMl: 0,
  metaAguaMl: 2000,
  tituloTreino: "Treino A — Superiores",
};

describe("definirProximaAcao", () => {
  // Regressão real: a home chamava esta função antes das consultas
  // responderem, `undefined` virava `false` num `Boolean()`, e todo aluno
  // lia "Sua ficha está sendo preparada" a cada carregamento — inclusive
  // quem treinava há meses. Os dois testes abaixo existem para que
  // "ainda não sei" nunca mais seja confundido com "não tem".
  it("devolve estado de carregando enquanto não sabe se há treino", () => {
    const acao = definirProximaAcao({ ...BASE, temTreinoAtivo: undefined });
    expect(acao.chave).toBe("carregando");
    expect(acao.acao).toBeUndefined();
  });

  it("não confunde desconhecido com ausência de ficha", () => {
    const desconhecido = definirProximaAcao({ ...BASE, temTreinoAtivo: undefined });
    const semFicha = definirProximaAcao({ ...BASE, temTreinoAtivo: false });
    expect(desconhecido.chave).not.toBe(semFicha.chave);
    // Nada de conselho inventado enquanto a resposta não chegou.
    expect(desconhecido.titulo).toBe("");
  });

  it("diz que a ficha está sendo preparada quando não há treino publicado", () => {
    const acao = definirProximaAcao({ ...BASE, temTreinoAtivo: false });
    expect(acao.chave).toBe("aguardando_ficha");
    // Sem botão: a bola está com a academia, não com o aluno.
    expect(acao.acao).toBeUndefined();
    expect(acao.destino).toBeUndefined();
  });

  it("manda para o treino quando ele ainda não foi registrado hoje", () => {
    const acao = definirProximaAcao(BASE);
    expect(acao.chave).toBe("treinar_hoje");
    expect(acao.destino).toBe("/app/treinos");
    expect(acao.descricao).toContain("Treino A — Superiores");
  });

  it("cai para o check-in depois do treino concluído", () => {
    const acao = definirProximaAcao({ ...BASE, treinoDeHojeConcluido: true });
    expect(acao.chave).toBe("check_in");
    expect(acao.ancora).toBe("check-in-do-dia");
    expect(acao.titulo).toBe("Como está sendo seguir seu plano?");
  });

  it("sugere água quando treino e check-in já foram feitos", () => {
    const acao = definirProximaAcao({
      ...BASE,
      treinoDeHojeConcluido: true,
      respondeuCheckinHoje: true,
      aguaMl: 500,
    });
    expect(acao.chave).toBe("hidratacao");
    // Rota, não âncora: a água saiu da home e mora só na tela de dieta.
    // Rolar a home atrás de um card que não existe mais seria pior do que
    // não oferecer botão nenhum.
    expect(acao.destino).toBe("/app/dieta");
    expect(acao.ancora).toBeUndefined();
    expect(acao.descricao).toContain("1,5 L");
  });

  it("reconhece o dia em dia em vez de inventar pendência", () => {
    const acao = definirProximaAcao({
      ...BASE,
      treinoDeHojeConcluido: true,
      respondeuCheckinHoje: true,
      aguaMl: 2000,
    });
    expect(acao.chave).toBe("em_dia");
    expect(acao.acao).toBeUndefined();
  });

  it("não cobra água quando não há meta definida", () => {
    const acao = definirProximaAcao({
      ...BASE,
      treinoDeHojeConcluido: true,
      respondeuCheckinHoje: true,
      aguaMl: 0,
      metaAguaMl: 0,
    });
    expect(acao.chave).toBe("em_dia");
  });

  it("não trata o treino não registrado como falha do aluno", () => {
    const acao = definirProximaAcao(BASE);
    const texto = `${acao.titulo} ${acao.descricao}`.toLowerCase();
    for (const punicao of ["falhou", "perdeu", "atrasado", "faltou", "pendência"]) {
      expect(texto).not.toContain(punicao);
    }
  });
});

describe("mensagem nova da equipe na home (10/10/2026)", () => {
  it("vira a Próxima Ação, antes do treino de hoje, com o atalho para a conversa", () => {
    const acao = definirProximaAcao({ ...BASE, mensagemNova: "treino" });
    expect(acao.chave).toBe("mensagem_nova");
    expect(acao.titulo).toBe("Nova mensagem do seu treinador");
    expect(acao.destino).toBe("/app/treinos");
    expect(definirProximaAcao({ ...BASE, mensagemNova: "dieta" }).destino).toBe("/app/dieta");
    expect(definirProximaAcao({ ...BASE, mensagemNova: "mentor" }).titulo).toContain("mentor");
  });

  it("vale também para quem ainda espera a ficha ou já está em dia", () => {
    expect(definirProximaAcao({ ...BASE, temTreinoAtivo: false, mensagemNova: "treino" }).chave).toBe("mensagem_nova");
    const emDia = { ...BASE, treinoDeHojeConcluido: true, respondeuCheckinHoje: true, aguaMl: 2000 };
    expect(definirProximaAcao({ ...emDia, mensagemNova: "dieta" }).chave).toBe("mensagem_nova");
  });

  it("sem mensagem, ou sem saber ainda, a home segue como antes", () => {
    expect(definirProximaAcao({ ...BASE, mensagemNova: null }).chave).toBe("treinar_hoje");
    expect(definirProximaAcao({ ...BASE, mensagemNova: undefined }).chave).toBe("treinar_hoje");
    expect(definirProximaAcao({ ...BASE, temTreinoAtivo: undefined, mensagemNova: "treino" }).chave).toBe("carregando");
  });

  it("o mentor vem primeiro, depois o treino, depois a nutrição", () => {
    expect(canalDaMensagemNova({ mentor: 1, treino: 3, dieta: 2 })).toBe("mentor");
    expect(canalDaMensagemNova({ mentor: 0, treino: 1, dieta: 2 })).toBe("treino");
    expect(canalDaMensagemNova({ mentor: 0, treino: 0, dieta: 1 })).toBe("dieta");
    expect(canalDaMensagemNova({ mentor: 0, treino: 0, dieta: 0 })).toBeNull();
  });
});

describe("mensalidade em aberto na home (15/10/2026)", () => {
  const vencida = { vencimento: "2026-10-14", faturaUrl: "https://www.asaas.com/i/abc" };

  it("vira a Próxima Ação, com o botão que abre a fatura", () => {
    const acao = definirProximaAcao({ ...BASE, mensalidadeEmAberto: vencida });
    expect(acao.chave).toBe("mensalidade_em_aberto");
    expect(acao.acao).toBe("Pagar mensalidade");
    expect(acao.link).toBe(vencida.faturaUrl);
    expect(acao.descricao).toContain("14/10/2026");
    expect(acao.destino).toBeUndefined();
  });

  it("vem antes da mensagem nova e do treino, porque o acesso tem prazo", () => {
    expect(definirProximaAcao({ ...BASE, mensagemNova: "treino", mensalidadeEmAberto: vencida }).chave).toBe("mensalidade_em_aberto");
  });

  it("sem fatura ainda, leva aos pagamentos em vez de um botão sem destino", () => {
    const acao = definirProximaAcao({ ...BASE, mensalidadeEmAberto: { ...vencida, faturaUrl: null } });
    expect(acao.link).toBeUndefined();
    expect(acao.destino).toBe("/app/perfil");
  });

  it("sem mensalidade vencida, ou sem resposta ainda, segue o resto", () => {
    expect(definirProximaAcao({ ...BASE, mensalidadeEmAberto: null }).chave).toBe("treinar_hoje");
    expect(definirProximaAcao({ ...BASE, mensalidadeEmAberto: undefined }).chave).toBe("treinar_hoje");
    expect(definirProximaAcao({ ...BASE, temTreinoAtivo: undefined, mensalidadeEmAberto: vencida }).chave).toBe("carregando");
  });

  it("o texto informa, sem valor e sem ameaça", () => {
    const { titulo, descricao } = definirProximaAcao({ ...BASE, mensalidadeEmAberto: vencida });
    expect(`${titulo} ${descricao}`).not.toMatch(/R\$|bloque|suspens/i);
  });
});

describe("o Mapa ARKE na Próxima Ação", () => {
  it("sem Mapa, convida a fazer; aos 90 dias, a refazer; depois da mensagem nova", () => {
    expect(definirProximaAcao({ ...BASE, mapa: "fazer" })).toMatchObject({ chave: "mapa", destino: "/app/mapa", titulo: "Faça o seu Mapa ARKE" });
    expect(definirProximaAcao({ ...BASE, mapa: "refazer" }).titulo).toBe("Refaça o seu Mapa ARKE");
    expect(definirProximaAcao({ ...BASE, mapa: "completar" })).toMatchObject({ chave: "mapa", destino: "/app/mapa", titulo: "Complete o seu Mapa ARKE" });
    expect(definirProximaAcao({ ...BASE, mapa: "voltar" })).toMatchObject({ chave: "mapa", destino: "/app/mapa", titulo: "Que bom ter você de volta" });
    // A mensalidade vencida vem antes de qualquer questionário (01/12/2026).
    expect(
      definirProximaAcao({ ...BASE, mapa: "voltar", mensalidadeEmAberto: { vencimento: "2026-11-10", faturaUrl: null } }).chave,
    ).toBe("mensalidade_em_aberto");
    expect(definirProximaAcao({ ...BASE, mapa: "fazer", mensagemNova: "treino" }).chave).toBe("mensagem_nova");
    expect(definirProximaAcao({ ...BASE, mapa: null }).chave).toBe("treinar_hoje");
    expect(definirProximaAcao({ ...BASE }).chave).toBe("treinar_hoje");
  });
});


describe("a operação do Método na Próxima Ação (01/12/2026)", () => {
  const pre = { consultaId: "c1", marco: "Revisão de 30 dias: 05/12, às 19h" };

  it("a pré-consulta do D-3 vira a Próxima Ação, depois do Mapa e antes do treino", () => {
    expect(definirProximaAcao({ ...BASE, preconsulta: pre })).toMatchObject({
      chave: "preconsulta",
      titulo: "Prepare a sua consulta",
      destino: "/app/preconsulta/c1",
    });
    expect(definirProximaAcao({ ...BASE, preconsulta: pre }).descricao).toMatch(/^Revisão de 30 dias: 05\/12, às 19h\./);
    expect(definirProximaAcao({ ...BASE, preconsulta: pre, mapa: "fazer" }).chave).toBe("mapa");
    expect(definirProximaAcao({ ...BASE, preconsulta: pre, mensagemNova: "mentor" }).chave).toBe("mensagem_nova");
    expect(definirProximaAcao({ ...BASE, preconsulta: pre, temTreinoAtivo: false }).chave).toBe("preconsulta");
  });

  it("o check-in semanal vem depois da pré-consulta, com a pergunta construtiva", () => {
    expect(definirProximaAcao({ ...BASE, checkinSemanal: true })).toMatchObject({ chave: "checkin_semanal", destino: "/app/checkin-semanal" });
    expect(definirProximaAcao({ ...BASE, checkinSemanal: true, preconsulta: pre }).chave).toBe("preconsulta");
    expect(definirProximaAcao({ ...BASE, checkinSemanal: false }).chave).toBe("treinar_hoje");
    const { titulo, descricao } = definirProximaAcao({ ...BASE, checkinSemanal: true });
    expect(`${titulo} ${descricao}`).not.toMatch(/atras|falt|obrigat/i);
  });
});
