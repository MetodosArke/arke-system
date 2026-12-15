import { describe, it, expect } from "vitest";
import { conferirAtacado, dividirCobranca, excecaoDoNivel, repasseArke, resolverRepasse, type RepasseConfig } from "./repasse";

const FIXO_45: RepasseConfig = { tipo: "fixo", valor: 45 };
const PCT_30: RepasseConfig = { tipo: "percentual", valor: 30 };
const NAO_NEGOCIADO: RepasseConfig = { tipo: "fixo", valor: null };

describe("repasse do Método ARKE", () => {
  // Os mesmos números que public.repasse_arke devolve desde 20261512010000.
  it("a ArkeFit fica com o negociado, sem taxa por cima, e a academia com o resto", () => {
    expect(dividirCobranca(119, FIXO_45)).toEqual({ repasseArke: 45, liquidoAcademia: 74, cobreORepasse: true, semRepasseNegociado: false });
    expect(repasseArke(299, FIXO_45)).toBe(45);
  });

  it("no percentual, a retenção acompanha o valor cobrado", () => {
    expect(repasseArke(149, PCT_30)).toBe(44.7);
    expect(repasseArke(299, PCT_30)).toBe(89.7);
  });

  it("valor que não cobre o repasse é sinalizado", () => {
    expect(dividirCobranca(14, { tipo: "fixo", valor: 15 }).cobreORepasse).toBe(false);
  });

  it("sem valor digitado, o repasse não é coberto", () => {
    expect(dividirCobranca(0, FIXO_45)).toEqual({
      repasseArke: 45,
      liquidoAcademia: -45,
      cobreORepasse: false,
      semRepasseNegociado: false,
    });
  });

  it("a exceção do nível vence o padrão da academia, e só quando tem valor", () => {
    const padrao: RepasseConfig = { tipo: "fixo", valor: 45 };
    const excecaoElite: RepasseConfig = { tipo: "fixo", valor: 85 };
    expect(repasseArke(199, resolverRepasse(padrao, excecaoElite))).toBe(85);
    expect(repasseArke(199, resolverRepasse(padrao, null))).toBe(45);
    // Linha de nível sem exceção gravada não pode suprimir o padrão.
    expect(repasseArke(199, resolverRepasse(padrao, { tipo: "fixo", valor: null }))).toBe(45);
  });

  it("a exceção do nível basta mesmo sem padrão da academia", () => {
    const semPadrao: RepasseConfig = { tipo: "fixo", valor: null };
    expect(repasseArke(119, resolverRepasse(semPadrao, { tipo: "fixo", valor: 60 }))).toBe(60);
    expect(repasseArke(119, resolverRepasse(semPadrao, null))).toBeNull();
  });

  it("academia sem repasse negociado não vira divisão inventada", () => {
    // Cair num padrão cobraria o aluno com uma divisão que ninguém acordou, e
    // o erro só apareceria no extrato.
    expect(repasseArke(119, NAO_NEGOCIADO)).toBeNull();
    const d = dividirCobranca(119, NAO_NEGOCIADO);
    expect(d.semRepasseNegociado).toBe(true);
    expect(d.cobreORepasse).toBe(false);
    expect(d.repasseArke).toBeNull();
  });
});

describe("tabela de atacado de referência", () => {
  it("a linha da precificação vira exceção só quando tem valor", () => {
    expect(excecaoDoNivel({ repasse_tipo: "fixo", repasse_valor: "85.00" })).toEqual({ tipo: "fixo", valor: 85 });
    expect(excecaoDoNivel({ repasse_tipo: "percentual", repasse_valor: 30 })).toEqual({ tipo: "percentual", valor: 30 });
    expect(excecaoDoNivel({ repasse_tipo: null, repasse_valor: null })).toBeNull();
    expect(excecaoDoNivel(undefined)).toBeNull();
  });

  it("o Elite com exceção não usa a divisão do padrão", () => {
    // O mesmo caso de 20261307010000: padrão 45, Elite 90, a R$ 199.
    const efetivo = resolverRepasse(FIXO_45, excecaoDoNivel({ repasse_tipo: "fixo", repasse_valor: 90 }));
    expect(dividirCobranca(199, efetivo).repasseArke).toBe(90);
    expect(dividirCobranca(199, FIXO_45).repasseArke).toBe(45);
  });

  it("confere a referência contra o varejo sugerido", () => {
    expect(conferirAtacado(45, 119)).toBeNull();
    expect(conferirAtacado(85, 199)).toBeNull();
    expect(conferirAtacado(0, 119)).toBe("Informe o repasse de referência.");
    expect(conferirAtacado(45, 0)).toBe("Informe o varejo sugerido.");
    const erro = conferirAtacado(45, 44);
    expect(erro).toContain("não cobre o repasse");
    expect(erro).toContain("45,00");
  });
});

describe("o Método direto, sem academia (11/11/2026)", () => {
  it("a ArkeFit fica com o valor inteiro, e a academia com zero", () => {
    const direto: RepasseConfig = { tipo: "fixo", valor: null, direto: true };
    expect(repasseArke(200, direto)).toBe(200);
    const divisao = dividirCobranca(200, direto);
    expect(divisao.liquidoAcademia).toBe(0);
    expect(divisao.cobreORepasse).toBe(true);
  });
  it("a exceção de nível não vale no direto", () => {
    const direto: RepasseConfig = { tipo: "fixo", valor: null, direto: true };
    expect(resolverRepasse(direto, { tipo: "fixo", valor: 50 })).toBe(direto);
  });
});
