import { describe, expect, it } from "vitest";
import { baseDoMapa, type MapaDoAluno } from "./baseDoMapa";

const m = (alunoId: string, respostas: MapaDoAluno["respostas"], extra: Partial<MapaDoAluno> = {}): MapaDoAluno => ({
  alunoId,
  nome: alunoId,
  respondidoEm: "2026-12-01",
  respostas,
  ultimoDesfecho: null,
  ...extra,
});

describe("a base pelo Mapa", () => {
  it("conta as dores por região só de quem relatou dor, sem o 'Outro lugar'", () => {
    const b = baseDoMapa([m("a", { "23": [1], "24": [4, 7] }), m("b", { "23": [0], "24": [4] }), m("c", { "23": [2], "24": [4, 2] })], "2026-12-08");
    expect(b.dores).toEqual([{ regiao: "Joelho", total: 2 }, { regiao: "Costas ou lombar", total: 1 }]);
    expect(b.mapeados).toBe(3);
  });

  it("o perfil principal de cada um soma no máximo o total de mapeados", () => {
    const b = baseDoMapa([m("a", { "7": [0] }), m("b", { "7": [2] }), m("c", {})], "2026-12-08");
    expect(b.perfis.find((p) => p.perfil === "recomeco")?.total).toBe(2);
    expect(b.perfis.reduce((s, p) => s + p.total, 0)).toBeLessThanOrEqual(3);
  });

  it("as listas: quem indica, quem pede ajuste e quem passou dos 90 dias", () => {
    const b = baseDoMapa(
      [
        m("Bia", {}, { ultimoDesfecho: "indicacao" }),
        m("Ana", {}, { ultimoDesfecho: "ajuste", respondidoEm: "2026-08-01" }),
        m("Caio", {}, { respondidoEm: "2026-09-09" }),
      ],
      "2026-12-08",
    );
    expect(b.listas.indicam.map((x) => x.nome)).toEqual(["Bia"]);
    expect(b.listas.pedemAjuste.map((x) => x.nome)).toEqual(["Ana"]);
    expect(b.listas.refazerMapa.map((x) => x.nome)).toEqual(["Ana"]);
  });
});
