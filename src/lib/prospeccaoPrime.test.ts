import { describe, expect, it } from "vitest";
import { createHmac } from "node:crypto";
import { assinarAviso, assinaturaConfere, avisoDaEquipe, lerAviso, primeiroNome } from "../../supabase/functions/prime-webhook/fluxo";
import { JANELA_FECHADA, linkDoAtendimento, ORIGEM_ATENDIMENTO, pedidoParaPrime, respostaParaTela } from "../../supabase/functions/prime-prospeccao/fluxo";
import { emLotes, escolherTelefone, filtrarGarimpo, lerCsv, linhasDoGarimpo, paraOPrime } from "./importarBasePrime";

describe("a assinatura do aviso do Prime", () => {
  const corpo = JSON.stringify({ id: 1234, evento: "ligacao_resultado", quando: "2026-11-24T14:05:00.000Z", dados: {} });
  const segredo = "segredo-de-exemplo";

  it("é a mesma do Prime (sha256= mais o HMAC do corpo cru)", async () => {
    const doPrime = `sha256=${createHmac("sha256", segredo).update(corpo).digest("hex")}`;
    expect(await assinarAviso(corpo, segredo)).toBe(doPrime);
    expect(await assinaturaConfere(corpo, segredo, doPrime)).toBe(true);
  });

  it("recusa a errada, a ausente, o corpo mexido e o segredo vazio", async () => {
    const certa = await assinarAviso(corpo, segredo);
    expect(await assinaturaConfere(corpo, segredo, certa.replace(/.$/, (c) => (c === "0" ? "1" : "0")))).toBe(false);
    expect(await assinaturaConfere(corpo, segredo, null)).toBe(false);
    expect(await assinaturaConfere(corpo + " ", segredo, certa)).toBe(false);
    expect(await assinaturaConfere(corpo, "", certa)).toBe(false);
    expect(await assinaturaConfere(corpo, "outro", certa)).toBe(false);
  });
});

describe("o aviso do Prime", () => {
  it("lê o formato e recusa evento desconhecido", () => {
    expect(lerAviso('{"id":7,"evento":"contato_novo","quando":"2026-11-24T10:00:00Z","dados":{"a":1}}')).toEqual({
      primeId: "7",
      evento: "contato_novo",
      quando: "2026-11-24T10:00:00Z",
      dados: { a: 1 },
    });
    expect(lerAviso('{"id":7,"evento":"outro","dados":{}}')).toBeNull();
    expect(lerAviso("não é json")).toBeNull();
    expect(lerAviso('{"evento":"contato_novo"}')).toBeNull();
  });

  it("o push do aceite vai com o primeiro nome e a academia, sem telefone", () => {
    const aviso = lerAviso(
      JSON.stringify({
        id: 1,
        evento: "ligacao_resultado",
        dados: {
          resultado: "aceitou",
          empresa_da_base: { nome: "Academia Força Total" },
          contato: { id: "0601c9bf-fe15-4c17-a574-6530691d9151", nome: "Mariana Souza Lima", telefone: "5515999999999" },
        },
      }),
    )!;
    const push = avisoDaEquipe(aviso)!;
    expect(push.body).toBe("Mariana, da Academia Força Total, aceitou conversar no WhatsApp.");
    expect(JSON.stringify(push)).not.toContain("5515999999999");
    expect(JSON.stringify(push)).not.toContain("Souza");
  });

  it("só o aceite e a mensagem que chega viram push; a mensagem sem o texto", () => {
    const naoAceitou = lerAviso(JSON.stringify({ id: 2, evento: "ligacao_resultado", dados: { resultado: "sem_interesse" } }))!;
    expect(avisoDaEquipe(naoAceitou)).toBeNull();
    const msg = lerAviso(JSON.stringify({ id: 3, evento: "mensagem_recebida", dados: { contato: { nome: "João" }, mensagem: { texto: "quero saber o preço" } } }))!;
    expect(avisoDaEquipe(msg)?.body).toBe("João mandou uma mensagem.");
    expect(JSON.stringify(avisoDaEquipe(msg))).not.toContain("preço");
    expect(avisoDaEquipe(lerAviso(JSON.stringify({ id: 4, evento: "horario_marcado", dados: {} }))!)).toBeNull();
    expect(primeiroNome("  ")).toBeNull();
  });
});

describe("o pedido da tela ao Prime", () => {
  it("monta as ações e recusa o que não é delas", () => {
    expect(pedidoParaPrime({ acao: "resumo" })).toEqual({ metodo: "GET", caminho: "/base/resumo" });
    expect(pedidoParaPrime({ acao: "listar_base", status: "aceitou", cidade: "Sorocaba", limite: 50 })).toEqual({
      metodo: "GET",
      caminho: "/base?status=aceitou&cidade=Sorocaba&limite=50",
    });
    expect(pedidoParaPrime({ acao: "listar_base", status: "qualquer" })).toEqual({ erro: "Status inválido." });
    expect(pedidoParaPrime({ acao: "listar_base", limite: 500 })).toEqual({ erro: "Filtro inválido." });
    expect(pedidoParaPrime({ acao: "listar_contatos" })).toEqual({ metodo: "GET", caminho: "/contatos?origem=ligacao" });
    expect(pedidoParaPrime({ acao: "ver_contato", contato_id: "../base" })).toEqual({ erro: "Contato inválido." });
    expect(pedidoParaPrime({ acao: "enviar_mensagem", contato_id: "0601c9bf-fe15-4c17-a574-6530691d9151", texto: "  " })).toEqual({ erro: "Escreva a mensagem." });
    expect(pedidoParaPrime({ acao: "subir_base", base: "Teste", empresas: Array(1001).fill({}) })).toEqual({ erro: "Até 1000 academias por envio." });
    expect(pedidoParaPrime({ acao: "apagar_tudo" })).toEqual({ erro: "Ação desconhecida." });
  });

  it("a janela fechada volta clara; o 5xx vira 502", () => {
    expect(respostaParaTela(409, { ok: false, erro: "janela_fechada: o contato não escreveu" })).toEqual({
      status: 409,
      corpo: { error: JANELA_FECHADA, codigo: "janela_fechada" },
    });
    expect(respostaParaTela(200, { ok: true, resumo: { total: 3 } })).toEqual({ status: 200, corpo: { resumo: { total: 3 } } });
    expect(respostaParaTela(500, null).status).toBe(502);
    expect(respostaParaTela(401, { ok: false, erro: "Chave inválida." }).status).toBe(502);
  });

  it("abrir o Prime embutido: a caixa ou a conversa, e o link só do atendimento", () => {
    expect(pedidoParaPrime({ acao: "abrir_prime" })).toEqual({ metodo: "POST", caminho: "/sessao", corpo: { volta: "/plataforma" } });
    expect(pedidoParaPrime({ acao: "abrir_prime", conversa_id: null })).toEqual({ metodo: "POST", caminho: "/sessao", corpo: { volta: "/plataforma" } });
    expect(pedidoParaPrime({ acao: "abrir_prime", conversa_id: "0601c9bf-fe15-4c17-a574-6530691d9151" })).toEqual({
      metodo: "POST",
      caminho: "/sessao",
      corpo: { volta: "/plataforma?c=0601c9bf-fe15-4c17-a574-6530691d9151" },
    });
    expect(pedidoParaPrime({ acao: "abrir_prime", conversa_id: "1&volta=//fora" })).toEqual({ erro: "Conversa inválida." });
    expect(pedidoParaPrime({ acao: "abrir_prime", email: "outra@pessoa" })).toEqual({ metodo: "POST", caminho: "/sessao", corpo: { volta: "/plataforma" } });

    expect(linkDoAtendimento(`${ORIGEM_ATENDIMENTO}/plataforma/entrar?t=x`)).toBe(`${ORIGEM_ATENDIMENTO}/plataforma/entrar?t=x`);
    expect(linkDoAtendimento("https://atendimento.arkefit.com.br.fora.com/entrar")).toBeNull();
    expect(linkDoAtendimento("http://atendimento.arkefit.com.br/entrar")).toBeNull();
    expect(linkDoAtendimento("javascript:alert(1)")).toBeNull();
    expect(linkDoAtendimento(undefined)).toBeNull();

    const ok = { ok: true, url: `${ORIGEM_ATENDIMENTO}/plataforma/entrar?t=x`, expira_em: "2026-11-25T12:02:00Z" };
    expect(respostaParaTela(200, ok)).toEqual({ status: 200, corpo: { url: ok.url, expira_em: ok.expira_em } });
    expect(respostaParaTela(200, { ok: true, url: "https://iconprime.com.br/entrar?t=x" }).status).toBe(502);
  });
});

describe("o CSV do garimpo", () => {
  const csv =
    "﻿CNPJ;Razão social;Nome fantasia;UF;Município;Bairro;Tipo;Perfil;Celular (provável WhatsApp);Telefone 1;Telefone 2;E-mail\r\n" +
    '12.345.678/0001-90;ACADEMIA X LTDA;Academia X;SP;Sorocaba;Centro;Academia;Independente;"(15) 99111-2222 / (15) 99333-4444";(15) 3222-1111;;contato@x.com.br\r\n' +
    "98.765.432/0001-10;PILATES Y ME;;SP;Sorocaba;Campolim;Estúdio de pilates;Independente;;(15) 3111-0000;(15) 3111-0001;\r\n" +
    "11.111.111/0001-11;REDE Z SA;Rede Z;SP;Sorocaba;;Academia;Rede ou franquia;15999990000;;;\r\n" +
    "22.222.222/0001-22;SEM FONE;Sem Fone;SP;Sorocaba;;Academia;Independente;;;;\r\n" +
    "33.333.333/0001-33;OUTRA;Outra;RJ;Niterói;;Academia;Independente;21999990000;;;\r\n";

  const { linhas, semTelefone } = linhasDoGarimpo(lerCsv(csv));

  it("faz o de-para e escolhe o primeiro celular", () => {
    expect(semTelefone).toBe(1);
    const x = linhas.find((l) => l.cnpj === "12345678000190")!;
    expect(paraOPrime(x)).toEqual({
      cnpj: "12345678000190",
      nome: "Academia X",
      telefone: "15991112222",
      celular: true,
      cidade: "Sorocaba",
      bairro: "Centro",
      segmento: "Academia",
      email: "contato@x.com.br",
    });
  });

  it("sem celular vale o Telefone 1, e o 2 vai em telefone2; sem fantasia, a razão social", () => {
    const y = linhas.find((l) => l.cnpj === "98765432000110")!;
    expect(y.nome).toBe("PILATES Y ME");
    expect(escolherTelefone(undefined, "(15) 3111-0000", "(15) 3111-0001")).toEqual({ telefone: "1531110000", celular: false, telefone2: "1531110001" });
    expect(y.telefone).toBe("1531110000");
  });

  it("filtra UF, cidade e, por padrão, tira as redes", () => {
    const sorocaba = filtrarGarimpo(linhas, { uf: "SP", cidade: "sorocaba", tirarRedes: true });
    expect(sorocaba.map((l) => l.nome)).toEqual(["Academia X", "PILATES Y ME"]);
    expect(filtrarGarimpo(linhas, { uf: "SP", cidade: null, tirarRedes: false })).toHaveLength(3);
    expect(filtrarGarimpo(linhas, { uf: "RJ", cidade: "Niteroi", tirarRedes: true })).toHaveLength(1);
  });

  it("divide em lotes de 1000", () => {
    expect(emLotes(Array.from({ length: 2500 }, (_, i) => i)).map((l) => l.length)).toEqual([1000, 1000, 500]);
  });
});
