import { describe, expect, it } from "vitest";
import { MOBILIDADE, nomesDoAcervo, sugerirTreino } from "../../supabase/functions/publicar-treino-boas-vindas/fluxo";

const forca = (s: ReturnType<typeof sugerirTreino>, div: string) =>
  s.tipo === "treino" ? s.itens.filter((i) => i.divisao === div && i.series === 2).map((i) => i.nome) : [];

describe("treino sugerido (regras do Jean, 08/12/2026)", () => {
  it("iniciante com 2 dias e 30 minutos: corpo inteiro A com 4 exercícios", () => {
    const s = sugerirTreino({ "12": [0], "13": [0] });
    expect(forca(s, "A")).toEqual(["Leg press 45°", "Supino na máquina", "Puxada frontal (pulley)", "Ponte de glúteo"]);
    expect(forca(s, "B")).toEqual([]);
  });

  it("4 dias, mais de 60 min: superior e inferior com 7 cada", () => {
    const s = sugerirTreino({ "12": [2], "13": [3] });
    expect(forca(s, "A")).toHaveLength(7);
    expect(forca(s, "B")).toHaveLength(7);
    expect(forca(s, "C")).toEqual([]);
  });

  it("5 dias ganha o dia C de aeróbio e mobilidade", () => {
    const s = sugerirTreino({ "12": [3] });
    expect(s.tipo === "treino" && s.itens.filter((i) => i.divisao === "C").map((i) => i.nome)).toEqual([MOBILIDADE, "Esteira caminhando"]);
  });

  it("dor leve no joelho: sai o que carrega o joelho, entra a alternativa que não carrega", () => {
    const s = sugerirTreino({ "12": [2], "13": [3], "23": [1], "24": [4] });
    const b = forca(s, "B");
    expect(b).not.toContain("Leg press 45°");
    expect(b).not.toContain("Cadeira extensora");
    expect(b).not.toContain("Mesa flexora");
    expect(b).toContain("Ponte de glúteo");
    expect(s.tipo === "treino" && s.itens.some((i) => i.nome === "Esteira caminhando" || i.nome === "Bicicleta ergométrica")).toBe(false);
    expect(s.tipo === "treino" && s.linhas.join(" ")).toContain("dor em joelho");
  });

  it("gestação, coração, cirurgia recente, dor forte e 'preciso de orientação' não geram treino", () => {
    for (const r of [{ "25": [5] }, { "25": [2] }, { "25": [6] }, { "23": [3] }, { "27": [2] }]) {
      expect(sugerirTreino(r).tipo).toBe("orientacao");
    }
  });

  it("pressão alta gera o treino com a linha de cuidado, no aquecimento", () => {
    const s = sugerirTreino({ "25": [0] });
    expect(s.tipo).toBe("treino");
    const aq = s.tipo === "treino" ? s.itens.find((i) => i.nome === MOBILIDADE)!.observacoes : "";
    expect(aq).toContain("ritmo em que você consiga conversar");
  });

  it("toda sugestão usa só nomes da lista aprovada", () => {
    const lista = new Set(nomesDoAcervo());
    for (const dias of [0, 1, 2, 3]) for (const tempo of [0, 1, 2, 3]) for (const regiao of [0, 1, 2, 3, 4, 5, 6]) {
      const s = sugerirTreino({ "12": [dias], "13": [tempo], "23": [2], "24": [regiao] });
      if (s.tipo === "treino") for (const i of s.itens) expect(lista.has(i.nome)).toBe(true);
    }
  });
});
