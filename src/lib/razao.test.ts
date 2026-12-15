import { readFileSync } from "node:fs";
import { describe, it, expect } from "vitest";
import { pernas, centavos, type Cobranca } from "./razao";

const soma = (p: { centavos: number }[]) => p.reduce((s, x) => s + x.centavos, 0);
const base: Cobranca = { origem: "mensalidades", organizationId: "o1", valor: 150, taxa: 2.99,
  liquidoAcademia: 150, repasseArke: 0, conta: "academia", foraDoProvedor: false, confirmadaAntes: false };

describe("razão", () => {
  it("centavos arredonda uma vez", () => { expect(centavos(0.1 + 0.2)).toBe(30); });
  it("emitida na academia: a receber contra receita", () => {
    expect(pernas(base, "emitida")).toEqual([
      { dono: "academia", tipo: "a_receber", centavos: 15000 },
      { dono: "academia", tipo: "receita_mensalidade", centavos: -15000 },
    ]);
  });
  it("confirmada: saldo líquido + taxa contra a receber", () => {
    const p = pernas(base, "confirmada");
    expect(p).toContainEqual({ dono: "academia", tipo: "saldo_provedor", centavos: 14701 });
    expect(p).toContainEqual({ dono: "academia", tipo: "taxas_provedor", centavos: 299 });
    expect(soma(p)).toBe(0);
  });
  it("taxa nula confirma com taxa 0", () => {
    const p = pernas({ ...base, taxa: null }, "confirmada");
    expect(p.find((x) => x.tipo === "taxas_provedor")).toBeUndefined();
    expect(soma(p)).toBe(0);
  });
  it("taxa que chega depois: taxa_ajuste soma zero", () => {
    const p = pernas(base, "taxa_ajuste");
    expect(p).toEqual([
      { dono: "academia", tipo: "taxas_provedor", centavos: 299 },
      { dono: "academia", tipo: "saldo_provedor", centavos: -299 },
    ]);
  });
  it("dinheiro vai para caixa fora do provedor, sem taxa", () => {
    const p = pernas({ ...base, foraDoProvedor: true }, "confirmada");
    expect(p.map((x) => x.tipo)).toEqual(["caixa_fora_provedor", "a_receber"]);
  });
  it("cancelada antes de confirmar desfaz só a emitida", () => {
    expect(pernas(base, "cancelada")).toEqual(pernas(base, "emitida").map((x) => ({ ...x, centavos: -x.centavos })));
  });
  it("estornada depois de confirmada desfaz as duas", () => {
    const c = { ...base, confirmadaAntes: true };
    const tudo = [...pernas(c, "emitida"), ...pernas(c, "confirmada"), ...pernas(c, "estornada")];
    const porConta = new Map<string, number>();
    tudo.forEach((x) => porConta.set(x.tipo, (porConta.get(x.tipo) ?? 0) + x.centavos));
    expect([...porConta.values()].every((v) => v === 0)).toBe(true);
  });
  it("Método na conta da ArkeFit: dois donos, soma zero", () => {
    const c: Cobranca = { ...base, origem: "pagamentos", conta: "arkefit", valor: 129, taxa: 1.99, liquidoAcademia: 80, repasseArke: 49 };
    const p = pernas(c, "confirmada");
    expect(p).toContainEqual({ dono: "academia", tipo: "saldo_provedor", centavos: 8000 });
    expect(p).toContainEqual({ dono: "academia", tipo: "receita_repasse_metodo", centavos: -8000 });
    expect(p).toContainEqual({ dono: "arkefit", tipo: "receita_metodo", centavos: -4900 });
    // Cada dono fecha sozinho: é o que permite separar o CSV da ArkeFit do das academias.
    expect(soma(p.filter((x) => x.dono === "arkefit"))).toBe(0);
    expect(soma(p)).toBe(0);
  });
  it("B2B só lança na confirmada", () => {
    const c: Cobranca = { ...base, origem: "cobrancas_b2b", conta: "arkefit", liquidoAcademia: 0, repasseArke: 0 };
    expect(pernas(c, "emitida")).toEqual([]);
    expect(soma(pernas(c, "confirmada"))).toBe(0);
  });
  it("split que não fecha (L+R≠V) é recusado", () => {
    const c: Cobranca = { ...base, origem: "pagamentos", conta: "arkefit", valor: 129, taxa: 0, liquidoAcademia: 80, repasseArke: 40 };
    expect(() => pernas(c, "confirmada")).toThrow(/split/);
  });
  it("dinheiro numa matrícula da conta ArkeFit: sem split, ciclo fecha", () => {
    const c: Cobranca = { ...base, conta: "arkefit", foraDoProvedor: true, liquidoAcademia: 120, repasseArke: 30 };
    const tudo = [...pernas(c, "emitida"), ...pernas(c, "confirmada")];
    expect(tudo.every((x) => x.dono === "academia")).toBe(true);
    expect(tudo.find((x) => x.tipo === "caixa_fora_provedor")?.centavos).toBe(15000);
    expect(tudo.filter((x) => x.tipo === "a_receber").reduce((s, x) => s + x.centavos, 0)).toBe(0);
  });
});

describe("o razão não trava a saída de uma academia", () => {
  const sql = ["20261509020000_razao_pagamentos", "20261510020000_razao_backoffice", "20261511010000_razao_avulsa_nunca_por_fora"]
    .map((f) => readFileSync(`supabase/migrations/${f}.sql`, "utf8"))
    .join("\n");

  it("nenhuma tabela dele tem chave para organizations: eliminar_organizacao falharia", () => {
    expect(sql).not.toMatch(/references\s+public\.organizations/i);
  });

  // A versão que vale de razao_lancar é a da última migration que a recria.
  const lancar = sql.slice(sql.lastIndexOf("create or replace function public.razao_lancar("));

  it("a cobrança de teste não entra na receita da ArkeFit", () => {
    expect(lancar).toContain("if v_trial and not v_ficticia then return; end if;");
    expect(lancar).toContain("where not (coalesce(v_ficticia, false) and x.dono = 'arkefit')");
  });

  it("a avulsa, que nasce sem o id do Asaas, não é tomada por recebida por fora", () => {
    expect(lancar).toContain("v_fora := p_tabela in ('mensalidades', 'pagamentos') and c.asaas_payment_id is null;");
  });
});
