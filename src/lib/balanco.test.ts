import { describe, expect, it } from "vitest";
import { resumoDoBalanco, type Balanco } from "./balanco";

const zero: Balanco = { caixa_bancos: 0, contas_a_receber: 0, equipamentos: 0, outros_ativos: 0, contas_a_pagar: 0, emprestimos_curto: 0, emprestimos_longo: 0, outras_dividas: 0 };

describe("resumoDoBalanco", () => {
  it("vazio não inventa leitura", () => {
    expect(resumoDoBalanco(zero).leitura).toEqual([]);
  });
  it("soma ativo, passivo e liquidez", () => {
    const r = resumoDoBalanco({ ...zero, caixa_bancos: 600, contas_a_receber: 400, equipamentos: 5000, contas_a_pagar: 500, emprestimos_longo: 2000 });
    expect(r.ativo).toBe(6000);
    expect(r.passivo).toBe(2500);
    expect(r.patrimonio).toBe(3500);
    expect(r.liquidez).toBe(2);
    expect(r.leitura[1]).toMatch(/cobre/);
  });
  it("patrimônio negativo e caixa curto", () => {
    const r = resumoDoBalanco({ ...zero, caixa_bancos: 100, emprestimos_curto: 1000 });
    expect(r.patrimonio).toBe(-900);
    expect(r.leitura[0]).toMatch(/negativo/);
    expect(r.leitura[1]).toMatch(/não cobrem/);
  });
  it("sem dívida de curto prazo, liquidez nula", () => {
    expect(resumoDoBalanco({ ...zero, equipamentos: 10 }).liquidez).toBeNull();
  });
});
