import { afterEach, describe, expect, it, vi } from "vitest";
import {
  asaasGet,
  chamarAsaas,
  FalhaIndefinida,
  listarTodas,
  provedorAsaas,
  situacaoArkeFit,
  centavosDe,
} from "../../supabase/functions/_shared/pagamentos/asaas";

const conexao = { api: "https://asaas.teste/v3", chave: "$aact_hmlg_teste" };
type Pedido = { url: string; init: RequestInit };

/** Asaas falso: responde em ordem e guarda o que recebeu. */
function asaasFalso(respostas: { status?: number; corpo?: unknown; falha?: boolean }[]) {
  const pedidos: Pedido[] = [];
  let i = 0;
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    pedidos.push({ url, init });
    const r = respostas[Math.min(i++, respostas.length - 1)];
    if (r.falha) throw new DOMException("tempo esgotado", "TimeoutError");
    return new Response(r.corpo === undefined ? "" : JSON.stringify(r.corpo), { status: r.status ?? 200 });
  });
  return pedidos;
}

afterEach(() => vi.unstubAllGlobals());

describe("adaptador do Asaas — cliente HTTP", () => {
  it("manda a chave, o corpo em JSON e um prazo", async () => {
    const pedidos = asaasFalso([{ corpo: { id: "x" } }]);
    const r = await chamarAsaas<{ id: string }>(conexao, "POST", "/customers", { name: "A" });
    expect(r).toMatchObject({ ok: true, status: 200, corpo: { id: "x" } });
    expect(pedidos[0].url).toBe("https://asaas.teste/v3/customers");
    expect((pedidos[0].init.headers as Record<string, string>).access_token).toBe(conexao.chave);
    expect(pedidos[0].init.body).toBe('{"name":"A"}');
    expect(pedidos[0].init.signal).toBeInstanceOf(AbortSignal);
  });

  it("falha de rede vira FalhaIndefinida (o Asaas pode ter feito o pedido)", async () => {
    asaasFalso([{ falha: true }]);
    await expect(chamarAsaas(conexao, "POST", "/payments", {})).rejects.toBeInstanceOf(FalhaIndefinida);
  });

  it("não-2xx não lança na chamada, mas lança no GET da conferência", async () => {
    asaasFalso([{ status: 401, corpo: { errors: [{ description: "chave inválida" }] } }]);
    expect((await chamarAsaas(conexao, "GET", "/payments")).status).toBe(401);
    asaasFalso([{ status: 401 }]);
    await expect(asaasGet(conexao, "/payments?status=OVERDUE")).rejects.toThrow("Asaas respondeu 401 em /payments");
  });

  it("listarTodas pagina de 100 em 100 e para no hasMore falso", async () => {
    const pedidos = asaasFalso([{ corpo: { data: [1, 2], hasMore: true } }, { corpo: { data: [3], hasMore: false } }]);
    expect(await listarTodas(conexao, "/payments?status=OVERDUE")).toEqual([1, 2, 3]);
    expect(pedidos.map((p) => p.url.split("?")[1])).toEqual([
      "status=OVERDUE&limit=100&offset=0",
      "status=OVERDUE&limit=100&offset=100",
    ]);
  });

  it("hasMore que nunca vira falso lança em vez de laço sem fim", async () => {
    asaasFalso([{ corpo: { data: [1], hasMore: true } }]);
    await expect(listarTodas(conexao, "/payments", 3)).rejects.toThrow("passou de 3 páginas");
  });
});

describe("adaptador do Asaas — vocabulário da ArkeFit", () => {
  it("traduz os status, e removida é cancelada", () => {
    expect(situacaoArkeFit("RECEIVED")).toBe("confirmado");
    expect(situacaoArkeFit("RECEIVED_IN_CASH")).toBe("confirmado");
    expect(situacaoArkeFit("OVERDUE")).toBe("atrasado");
    expect(situacaoArkeFit("CHARGEBACK_REQUESTED")).toBe("estornado");
    expect(situacaoArkeFit("AWAITING_RISK_ANALYSIS")).toBeNull();
    expect(situacaoArkeFit("PENDING", true)).toBe("cancelado");
  });

  it("centavos sem erro de arredondamento", () => {
    expect(centavosDe(129.9)).toBe(12990);
    expect(centavosDe(0.1 + 0.2)).toBe(30);
    expect(centavosDe(-2.99)).toBe(-299);
    expect(centavosDe(null)).toBe(0);
  });

  it("cobrancaPorReferencia ignora a removida e traduz", async () => {
    asaasFalso([{ corpo: { data: [
      { id: "p0", status: "PENDING", deleted: true, value: 10 },
      { id: "p1", status: "RECEIVED", value: 129.9, dueDate: "2026-12-10", externalReference: "avulsa:1", invoiceUrl: "https://f" },
    ] } }]);
    expect(await provedorAsaas(conexao).cobrancaPorReferencia("avulsa:1")).toEqual({
      idNoProvedor: "p1", situacao: "confirmado", centavos: 12990, vencimento: "2026-12-10",
      referencia: "avulsa:1", linkPagamento: "https://f", removida: false,
    });
  });

  it("consultarCobranca: 404 é nula, outro erro é indefinido", async () => {
    asaasFalso([{ status: 404 }]);
    expect(await provedorAsaas(conexao).consultarCobranca("p9")).toBeNull();
    asaasFalso([{ status: 503 }]);
    await expect(provedorAsaas(conexao).consultarCobranca("p9")).rejects.toBeInstanceOf(FalhaIndefinida);
  });

  it("extrato em centavos, com a cobrança ligada", async () => {
    const pedidos = asaasFalso([{ corpo: { data: [
      { value: 150, type: "PAYMENT_RECEIVED", paymentId: "p1" },
      { value: -2.99, type: "PAYMENT_FEE", paymentId: "p1" },
      { value: -0.5, type: "INVOICE_FEE" },
    ], hasMore: false } }]);
    expect(await provedorAsaas(conexao).extrato("2026-12-08", "2026-12-08")).toEqual([
      { paymentId: "p1", tipo: "PAYMENT_RECEIVED", centavos: 15000 },
      { paymentId: "p1", tipo: "PAYMENT_FEE", centavos: -299 },
      { paymentId: null, tipo: "INVOICE_FEE", centavos: -50 },
    ]);
    expect(pedidos[0].url).toContain("/financialTransactions?startDate=2026-12-08&finishDate=2026-12-08&limit=100&offset=0");
  });
});

describe("adaptador do Asaas — B2B", async () => {
  const { garantirClienteB2b, emitirCobrancaB2b } = await import("../../supabase/functions/_shared/pagamentos/b2b");
  const cli = { orgId: "o1", nome: "Academia", cpfCnpj: "12345678000190", email: "g@x.com", telefone: "11999999999" };

  it("cliente: pula o removido, acha pelo CNPJ e não cria outro", async () => {
    const p = asaasFalso([{ corpo: { data: [{ id: "c0", deleted: true }] } }, { corpo: { data: [{ id: "c1" }] } }]);
    expect(await garantirClienteB2b(conexao.api, conexao.chave, cli)).toEqual({ ok: true, id: "c1" });
    expect(p.map((x) => x.init.method)).toEqual(["GET", "GET"]);
  });

  it("cliente: documento em branco não consulta (filtro vazio devolve a conta inteira)", async () => {
    const p = asaasFalso([{ corpo: {} }]);
    expect((await garantirClienteB2b(conexao.api, conexao.chave, { ...cli, cpfCnpj: "" })).ok).toBe(false);
    expect(p).toHaveLength(0);
  });

  it("avulsa PIX: emite com b2b:<org> e traz o QR; QR que falha não desfaz", async () => {
    const a = { customer: "c1", valor: 99.9, vencimento: "2026-12-14", descricao: "Implantação", forma: "PIX", orgId: "o1" };
    let p = asaasFalso([{ corpo: { id: "pay1", invoiceUrl: "u" } }, { corpo: { payload: "copia", encodedImage: "img" } }]);
    expect(await emitirCobrancaB2b(conexao.api, conexao.chave, a)).toMatchObject({ ok: true, id: "pay1", pixCopiaCola: "copia" });
    expect(JSON.parse(String(p[0].init.body))).toMatchObject({ externalReference: "b2b:o1", value: 99.9, billingType: "PIX" });
    p = asaasFalso([{ corpo: { id: "pay2" } }, { falha: true }]);
    expect(await emitirCobrancaB2b(conexao.api, conexao.chave, a)).toMatchObject({ ok: true, id: "pay2", pixCopiaCola: null });
  });

  it("avulsa recusada devolve a mensagem do Asaas", async () => {
    asaasFalso([{ status: 400, corpo: { errors: [{ description: "valor inválido" }] } }]);
    const r = await emitirCobrancaB2b(conexao.api, conexao.chave, { customer: "c1", valor: 0, vencimento: "2026-12-14", descricao: "x", forma: "BOLETO", orgId: "o1" });
    expect(r).toEqual({ ok: false, erro: "Asaas: valor inválido" });
  });
});

describe("adaptador do Asaas — cartão na assinatura", async () => {
  const { ligarCartaoNaAssinatura } = await import("../../supabase/functions/_shared/pagamentos/cartao");
  const dados = {
    creditCard: { holderName: "A", number: "4444", expiryMonth: "12", expiryYear: "2030", ccv: "123" },
    creditCardHolderInfo: { name: "A", email: "a@x", cpfCnpj: "1", postalCode: "1", addressNumber: "1", phone: "1", mobilePhone: "1" },
    remoteIp: "1.1.1.1",
  };

  it("tipo primeiro, depois o cartão", async () => {
    const p = asaasFalso([{ corpo: { billingType: "UNDEFINED" } }, { corpo: {} }, { corpo: { creditCard: { creditCardBrand: "VISA" } } }]);
    expect(await ligarCartaoNaAssinatura(conexao.api, conexao.chave, "sub1", dados)).toEqual({ ok: true, bandeira: "visa" });
    expect(p.map((x) => `${x.init.method} ${x.url.replace(conexao.api, "")}`)).toEqual([
      "GET /subscriptions/sub1",
      "PUT /subscriptions/sub1",
      "PUT /subscriptions/sub1/creditCard",
    ]);
  });

  it("cartão recusado desfaz a troca de tipo que fizemos", async () => {
    const p = asaasFalso([{ corpo: { billingType: "BOLETO" } }, { corpo: {} }, { status: 400, corpo: { errors: [{ description: "recusado" }] } }, { corpo: {} }]);
    expect(await ligarCartaoNaAssinatura(conexao.api, conexao.chave, "sub1", dados)).toMatchObject({ ok: false, status: 422 });
    expect(JSON.parse(String(p[3].init.body))).toEqual({ billingType: "BOLETO", updatePendingPayments: true });
  });

  it("troca de cartão recusada não mexe no tipo (já era cartão)", async () => {
    const p = asaasFalso([{ corpo: { billingType: "CREDIT_CARD" } }, { status: 400, corpo: { errors: [{ description: "Troca em andamento" }] } }]);
    expect(await ligarCartaoNaAssinatura(conexao.api, conexao.chave, "sub1", dados)).toMatchObject({ ok: false, status: 409 });
    expect(p).toHaveLength(2);
  });
});

describe("adaptador do Asaas — aviso do webhook", async () => {
  const { traduzirAviso } = await import("../../supabase/functions/_shared/pagamentos/asaas");
  it("traduz o evento; removida é cancelada, não estorno; criada só emite", () => {
    expect(traduzirAviso("PAYMENT_RECEIVED")).toEqual({ situacao: "confirmado", emitida: false, disputa: null });
    expect(traduzirAviso("PAYMENT_CHARGEBACK_REQUESTED").disputa).toBe("aberta");
    expect(traduzirAviso("PAYMENT_AWAITING_CHARGEBACK_REVERSAL").disputa).toBe("ganha");
    expect(traduzirAviso("PAYMENT_CHARGEBACK_REQUESTED").situacao).toBe("estornado");
    expect(traduzirAviso("PAYMENT_DELETED").situacao).toBe("cancelado");
    expect(traduzirAviso("PAYMENT_CREATED")).toEqual({ situacao: null, emitida: true, disputa: null });
    expect(traduzirAviso("PAYMENT_ANTICIPATED")).toEqual({ situacao: null, emitida: false, disputa: null });
  });
});
