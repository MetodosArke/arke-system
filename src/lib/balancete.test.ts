import { describe, expect, it } from "vitest";
import { centavosDoAjuste, centavosNoCsv, conferirBalancete, linhasDoBalancete, rotuloConta, type LinhaBalancete } from "./balancete";

const linha = (p: Partial<LinhaBalancete>): LinhaBalancete => ({
  conta_id: "c",
  organization_id: null,
  organizacao: null,
  tipo: "saldo_provedor",
  natureza: "ativo",
  recurso: "proprio",
  saldo_inicial: 0,
  debitos: 0,
  creditos: 0,
  saldo_final: 0,
  ...p,
});

describe("balancete do mês", () => {
  it("ajuste digitado: aceita sinal e vírgula, recusa vazio, zero e texto", () => {
    expect(centavosDoAjuste("-2,99")).toBe(-299);
    expect(centavosDoAjuste("1.234,50")).toBe(123450);
    expect(centavosDoAjuste("")).toBeNull();
    expect(centavosDoAjuste("0,00")).toBeNull();
    expect(centavosDoAjuste("abc")).toBeNull();
  });

  it("centavos exatos, com sinal e sem ponto flutuante", () => {
    expect(centavosNoCsv(14701)).toBe("147,01");
    expect(centavosNoCsv(-299)).toBe("-2,99");
    expect(centavosNoCsv(5)).toBe("0,05");
  });

  it("razão que soma zero fecha", () => {
    const ls = [
      linha({ conta_id: "a", debitos: 15000, saldo_final: 15000 }),
      linha({ conta_id: "b", tipo: "receita_metodo", natureza: "receita", creditos: 15000, saldo_final: -15000 }),
    ];
    expect(conferirBalancete(ls)).toEqual([]);
  });

  it("acusa o mês que não fecha e a conta que não anda", () => {
    const ls = [linha({ conta_id: "a", debitos: 100, saldo_final: 90 })];
    expect(conferirBalancete(ls)).toEqual([
      "débitos e créditos do mês não batem",
      "a soma dos saldos finais não é zero",
      "a conta a não fecha no mês",
    ]);
  });

  it("linhas do CSV: vírgula decimal, o dono e o nome da conta para gente", () => {
    const [cab, l1] = linhasDoBalancete("2026-12-01", [
      linha({ organization_id: "o1", organizacao: "Academia Centro", recurso: "cliente", debitos: 100, saldo_final: 100 }),
    ]);
    expect(cab.slice(0, 3)).toEqual(["Competência", "Dono", "Conta"]);
    expect(l1).toEqual(["2026-12", "Academia Centro", "Saldo no Asaas", "ativo", "de cliente", "0,00", "1,00", "0,00", "1,00"]);
    expect(rotuloConta("receita_repasse_metodo")).toBe("Receita (repasse metodo)");
  });
});
