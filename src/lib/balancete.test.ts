import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { centavosDoAjuste, centavosNoCsv, conferirBalancete, linhasDoBalancete, rotuloConta, saldoParaLeitura, separarPorDono, type LinhaBalancete } from "./balancete";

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
    expect(rotuloConta("receita_repasse_metodo")).toBe("Repasse do Método ARKE");
    expect(rotuloConta("receita_avulsa")).toBe("Receita (avulsa)");
  });

  it("o CSV da ArkeFit não leva conta de academia, e cada parte fecha sozinha", () => {
    const ls = [
      linha({ conta_id: "a", debitos: 4900, saldo_final: 4900 }),
      linha({ conta_id: "b", tipo: "receita_metodo", creditos: 4900, saldo_final: -4900 }),
      linha({ conta_id: "c", organization_id: "o1", debitos: 8000, saldo_final: 8000 }),
      linha({ conta_id: "d", organization_id: "o1", tipo: "receita_repasse_metodo", creditos: 8000, saldo_final: -8000 }),
    ];
    const { arkefit, academias } = separarPorDono(ls);
    expect(arkefit.map((l) => l.conta_id)).toEqual(["a", "b"]);
    expect(academias.map((l) => l.conta_id)).toEqual(["c", "d"]);
    expect(conferirBalancete(arkefit)).toEqual([]);
    expect(conferirBalancete(academias)).toEqual([]);
  });

  it("o estorno soma por conta antes de gravar (o unique recusava a segunda linha de a_receber)", () => {
    const sql = readFileSync("supabase/migrations/20261509020000_razao_pagamentos.sql", "utf8");
    const lancar = sql.slice(sql.indexOf("function public.razao_lancar("), sql.indexOf("-- ── 6. Gatilhos"));
    expect(lancar).toMatch(/group by x\.dono, x\.tipo having sum\(x\.centavos\) <> 0/);
  });

  it("a receita, credora no razão, é lida positiva fora do balancete; as outras contas não mudam", () => {
    expect(saldoParaLeitura("receita_mensalidade", -9887070)).toBe(9887070);
    expect(saldoParaLeitura("receita_b2b", 0)).toBe(0);
    expect(saldoParaLeitura("saldo_provedor", -80200)).toBe(-80200);
  });

  it("a academia fictícia fica fora dos saldos e do balancete que vai ao contador", () => {
    const sql = readFileSync("supabase/migrations/20261510020000_razao_backoffice.sql", "utf8");
    const saldos = sql.slice(sql.indexOf("create view public.razao_saldos"), sql.indexOf("comment on view public.razao_saldos"));
    const balancete = sql.slice(sql.indexOf("function public.razao_balancete"), sql.indexOf("revoke execute on function public.razao_balancete"));
    for (const corpo of [saldos, balancete]) expect(corpo).toMatch(/not coalesce\(o\.ficticia, false\)/);
  });
});
