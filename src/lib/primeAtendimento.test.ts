import { describe, expect, it } from "vitest";
import { createHmac } from "node:crypto";
import { assinarAviso, assinaturaConfere, avisoDaEquipe, lerAviso, primeiroNome } from "../../supabase/functions/prime-webhook/fluxo";
import { linkDoAtendimento, ORIGEM_ATENDIMENTO, pedidoParaPrime, respostaParaTela } from "../../supabase/functions/prime-prospeccao/fluxo";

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
  it("só abre o Prime; o resto é recusado; o erro do Prime vira mensagem", () => {
    expect(pedidoParaPrime({ acao: "resumo" })).toEqual({ erro: "Ação desconhecida." });
    expect(pedidoParaPrime(null)).toEqual({ erro: "Pedido inválido." });
    expect(respostaParaTela(500, null).status).toBe(502);
    expect(respostaParaTela(401, { ok: false, erro: "Chave inválida." }).status).toBe(502);
    expect(respostaParaTela(429, null).status).toBe(429);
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

