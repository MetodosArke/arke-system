import { describe, it, expect } from "vitest";
import { compararExtrato, centavosAsaas } from "../../supabase/functions/asaas-reconciliar/razao";

const m = (pares: [string, number][]) => new Map(pares);

describe("conciliação do razão com o extrato do Asaas", () => {
  it("cobrança que bate: ok", () => {
    const r = compararExtrato(
      [{ paymentId: "p1", tipo: "PAYMENT_RECEIVED", centavos: 15000 }, { paymentId: "p1", tipo: "PAYMENT_FEE", centavos: -299 }],
      m([["p1", 14701]]),
      m([["p1", 14701]]),
    );
    expect(r).toEqual({ ok: true, diferencas: [] });
  });

  it("transferência para o banco vira movimento lançado e não reprova", () => {
    const r = compararExtrato([{ id: "t1", paymentId: null, tipo: "TRANSFER", centavos: -10000 }], m([]), m([]));
    expect(r.ok).toBe(true);
    expect(r.diferencas[0]).toMatchObject({ motivo: "movimento", categoria: "transferencia", movimento: "t1" });
  });

  it("movimento sem cobrança e de tipo desconhecido reprova como sem origem", () => {
    const r = compararExtrato([{ id: "x1", paymentId: null, tipo: "ALGO_NOVO", centavos: -500 }], m([]), m([]));
    expect(r.ok).toBe(false);
    expect(r.diferencas[0]).toMatchObject({ motivo: "sem_origem", tipo: "ALGO_NOVO" });
  });

  it("tarifa sem id do movimento não lança às cegas: vira sem origem", () => {
    expect(compararExtrato([{ paymentId: null, tipo: "INVOICE_FEE", centavos: -50 }], m([]), m([])).diferencas[0].motivo).toBe("sem_origem");
  });

  it("valor diferente reprova com os dois lados", () => {
    const r = compararExtrato([{ paymentId: "p1", tipo: "PAYMENT_RECEIVED", centavos: 14701 }], m([["p1", 14701]]), m([["p1", 15000]]));
    expect(r.ok).toBe(false);
    expect(r.diferencas).toEqual([{ paymentId: "p1", motivo: "valor_diverge", provedor: 14701, razao: 15000 }]);
  });

  it("pago no Asaas e ausente no razão", () => {
    const r = compararExtrato([{ paymentId: "p2", tipo: "PAYMENT_RECEIVED", centavos: 100 }], m([["p2", 100]]), m([]));
    expect(r.diferencas[0].motivo).toBe("falta_no_razao");
  });

  it("cartão: o crédito cai hoje, o razão confirmou dias antes — compara o total da cobrança, não o dia", () => {
    const r = compararExtrato([{ paymentId: "p3", tipo: "PAYMENT_RECEIVED", centavos: 9700 }], m([["p3", 9700]]), m([["p3", 9700]]));
    expect(r.ok).toBe(true);
  });

  it("estorno no dia: o total da cobrança volta a zero nos dois lados", () => {
    const r = compararExtrato([{ paymentId: "p4", tipo: "PAYMENT_REVERSAL", centavos: -14701 }], m([["p4", 0]]), m([["p4", 0]]));
    expect(r.ok).toBe(true);
  });

  it("centavos do Asaas sem erro de ponto flutuante", () => {
    expect(centavosAsaas(-2.99)).toBe(-299);
    expect(centavosAsaas(0.1 + 0.2)).toBe(30);
  });
  it("split na conta da ArkeFit (formato real do sandbox): recebido − taxa − débito do split = repasse − taxa", () => {
    // Método de R$ 129: academia 80, repasse 49, taxa 1,99 → razão da ArkeFit: 4701
    const doDia = [
      { paymentId: "p5", tipo: "PAYMENT_RECEIVED", centavos: 12900 },
      { paymentId: "p5", tipo: "PAYMENT_FEE", centavos: -199 },
      { paymentId: "p5", tipo: "INTERNAL_TRANSFER_DEBIT", centavos: -8000 },
      { id: "f1", paymentId: null, tipo: "INVOICE_FEE", centavos: -50 },
    ];
    const r = compararExtrato(doDia, m([["p5", 4701]]), m([["p5", 4701]]));
    expect(r.ok).toBe(true);
    expect(r.diferencas.map((d) => [d.motivo, d.categoria])).toEqual([["movimento", "tarifa"]]);
  });
});
