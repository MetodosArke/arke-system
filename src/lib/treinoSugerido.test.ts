import { describe, expect, it } from "vitest";
import { MOBILIDADE, faseComTeto, faseDasSemanas, nomesDoAcervo, sugerirTreino } from "../../supabase/functions/publicar-treino-boas-vindas/fluxo";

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

describe("banco de fichas por fase e perfil (08/12/2026)", () => {
  const fichas = (s: ReturnType<typeof sugerirTreino>) => (s.tipo === "treino" ? s.itens.filter((i) => i.nome !== MOBILIDADE && i.series > 1) : []);

  it("a fase sai do tempo de treino", () => {
    expect([0, 3, 4, 11, 12, 40].map(faseDasSemanas)).toEqual(["adaptacao", "adaptacao", "base", "base", "evolucao", "evolucao"]);
  });

  it("Base: 3 séries de 10 a 12; Evolução: 4 de 8 a 10, e quem treina 4 dias ganha o C", () => {
    const base = fichas(sugerirTreino({ "12": [2] }, { fase: "base" }));
    expect(base.every((i) => i.series === 3 && i.repeticoes === "10 a 12")).toBe(true);
    const evo = sugerirTreino({ "12": [2] }, { fase: "evolucao" });
    expect(fichas(evo).every((i) => i.series === 4 && i.repeticoes === "8 a 10")).toBe(true);
    expect(new Set(fichas(evo).map((i) => i.divisao))).toEqual(new Set(["A", "B", "C"]));
  });

  it("Recomeço e Vitalidade não passam da Base; Cuidado Especial fica na Adaptação", () => {
    expect(faseComTeto("evolucao", "recomeco")).toBe("base");
    expect(faseComTeto("evolucao", "vitalidade")).toBe("base");
    expect(faseComTeto("base", "cuidado_especial")).toBe("adaptacao");
    expect(faseComTeto("evolucao", "alta_performance")).toBe("evolucao");
    expect(faseComTeto("evolucao", null)).toBe("evolucao");
  });

  it("Rotina Intensa: um exercício a menos e descanso menor; Alta Performance: um a mais", () => {
    const r = { "12": [0], "13": [1] };
    const padrao = fichas(sugerirTreino(r, { fase: "base" }));
    const intensa = fichas(sugerirTreino(r, { fase: "base", perfil: "rotina_intensa" }));
    const alta = fichas(sugerirTreino(r, { fase: "base", perfil: "alta_performance" }));
    expect(intensa).toHaveLength(padrao.length - 1);
    expect(intensa[0].descanso_seg).toBeLessThan(padrao[0].descanso_seg);
    expect(alta).toHaveLength(padrao.length + 1);
  });

  it("sem fase nem perfil, a ficha é a do primeiro treino de sempre", () => {
    expect(sugerirTreino({ "12": [1] })).toEqual(sugerirTreino({ "12": [1] }, { fase: "adaptacao", perfil: null }));
  });
});

describe("onde treina (pergunta 41, 10/12/2026)", () => {
  const nomes = (s: ReturnType<typeof sugerirTreino>) => (s.tipo === "treino" ? s.itens.map((i) => i.nome) : []);

  it("sem a pergunta, ou com a academia marcada, a ficha é a da academia", () => {
    expect(nomes(sugerirTreino({ "12": [0], "13": [0] }))).toEqual(nomes(sugerirTreino({ "12": [0], "13": [0], "41": [1, 0] })));
  });

  it("em casa só com o corpo, nada de máquina, e a rosca sai", () => {
    const n = nomes(sugerirTreino({ "12": [2], "13": [3], "41": [1] }));
    expect(n).toContain("Agachamento no banco (sentar e levantar)");
    expect(n).toContain("Marcha estacionária");
    expect(n.some((x) => /máquina|pulley|Leg press|cabo|Rosca|Esteira/.test(x))).toBe(false);
  });

  it("em casa com elástico, os exercícios de elástico; sem a pergunta 42, conta o elástico", () => {
    const n = nomes(sugerirTreino({ "12": [2], "13": [3], "41": [2], "42": [0, 1] }));
    expect(n).toContain("Agachamento com elástico");
    expect(n).toContain("Abdução em pé com miniband");
    expect(nomes(sugerirTreino({ "12": [2], "13": [3], "41": [2] }))).toContain("Agachamento com elástico");
    expect(nomes(sugerirTreino({ "12": [2], "13": [3], "41": [2], "42": [2] }))).toContain("Agachamento no banco (sentar e levantar)");
  });

  it("vale o local mais equipado: studio e casa dão a ficha de studio", () => {
    expect(nomes(sugerirTreino({ "12": [0], "13": [0], "41": [1, 3] }))).toContain("Agachamento goblet com halter");
  });

  it("no box, a dor na lombar não traz a remada com barra de volta", () => {
    const n = nomes(sugerirTreino({ "12": [2], "13": [3], "41": [4], "23": [1], "24": [2] }));
    expect(n).not.toContain("Remada curvada com barra");
    expect(n).toContain("Remada no TRX");
  });

  it("todo local usa só nomes da lista aprovada", () => {
    const lista = new Set(nomesDoAcervo());
    for (const onde of [0, 1, 2, 3, 4]) for (const dias of [0, 2]) for (const regiao of [0, 2, 4, 5]) {
      const s = sugerirTreino({ "12": [dias], "13": [3], "41": [onde], "23": [1], "24": [regiao] });
      if (s.tipo === "treino") for (const i of s.itens) expect(lista.has(i.nome), i.nome).toBe(true);
    }
  });
});
