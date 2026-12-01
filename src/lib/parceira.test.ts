import { describe, expect, it } from "vitest";
import { ganhosPorMes, nomeDoMes, rotuloEtapa, situacaoDoGanho, type Ganho } from "./parceira";

const g = (p: Partial<Ganho>): Ganho => ({
  id: "x", indicado: "Maria", data_pagamento: "2026-11-05", valor_mensalidade: 199.9, percentual: 10, valor: 19.99,
  status: "confirmada", forma: "repasse", situacao: "a_receber", previsto_em: "2026-12-10", pago_em: null, motivo: null, ...p,
});

describe("a tela da parceira", () => {
  it("diz a situação de cada ganho", () => {
    expect(situacaoDoGanho(g({}))).toBe("A receber em 10/12/2026");
    expect(situacaoDoGanho(g({ situacao: "em_conferencia" }))).toBe("Em conferência");
    expect(situacaoDoGanho(g({ situacao: "pago", pago_em: "2026-12-11" }))).toBe("Pago em 11/12/2026");
    expect(situacaoDoGanho(g({ situacao: "segurado", motivo: "conferir o estorno" }))).toBe("Segurado: conferir o estorno");
    expect(situacaoDoGanho(g({ situacao: "pago_no_split" }))).toMatch(/split do Asaas/);
  });

  it("soma por mês sem a estornada, com o saldo a compensar, do mais novo ao mais velho", () => {
    const meses = ganhosPorMes([
      g({ id: "1", valor: 19.99 }),
      g({ id: "2", valor: 10.01 }),
      g({ id: "3", valor: 5, status: "estornada", situacao: "estornada" }),
      g({ id: "4", data_pagamento: "2026-12-01", valor: -20, status: "saldo_devedor", situacao: "saldo_devedor" }),
    ]);
    expect(meses.map((m) => [m.mes, m.total])).toEqual([["2026-12", -20], ["2026-11", 30]]);
    expect(nomeDoMes("2026-11")).toBe("Novembro de 2026");
    expect(rotuloEtapa("aderiu")).toBe("Aderiu ao Método");
  });
});
