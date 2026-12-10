import { describe, expect, it } from "vitest";
import { PERGUNTAS, PERGUNTAS_DE_SAUDE, TEXTO_PONTO, perguntasDoTamanho, faixaDaIdade } from "./conteudo";
import { calcularMapa, calcularPilares, doresDoMapa, faixaDoValor, mapaParaOAluno, type Respostas } from "./calculo";

const r = (o: Record<number, number[] | string>): Respostas => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v]));

describe("o conteúdo", () => {
  it("42 perguntas, numeradas de 1 a 42, sem repetir", () => {
    expect([...PERGUNTAS.map((p) => p.n)].sort((a, b) => a - b)).toEqual(Array.from({ length: 42 }, (_, i) => i + 1));
  });

  it("Essencial 11, Padrão 17, Completo 42, e uma contém a outra", () => {
    const e = perguntasDoTamanho("essencial").map((p) => p.n);
    const p = perguntasDoTamanho("padrao").map((q) => q.n);
    const c = perguntasDoTamanho("completo").map((q) => q.n);
    expect(e).toEqual([1, 4, 9, 12, 41, 15, 18, 23, 28, 33, 37]);
    expect(p).toHaveLength(17);
    expect(c).toHaveLength(42);
    expect(e.every((n) => p.includes(n))).toBe(true);
    expect(p.every((n) => c.includes(n))).toBe(true);
    expect(new Set(c).size).toBe(42);
  });

  it("as perguntas de saúde são as da especificação, e a 23 está na Essencial", () => {
    expect(PERGUNTAS_DE_SAUDE).toEqual([11, 16, 19, 20, 21, 23, 24, 25, 26, 27]);
    expect(perguntasDoTamanho("essencial").find((p) => p.n === 23)?.saude).toBe(true);
  });

  it("todo peso aponta para uma opção que existe", () => {
    for (const q of PERGUNTAS) {
      for (const p of q.pesos) {
        if (p.tipo === "opcao") expect(p.pontos, `pergunta ${q.n}`).toHaveLength(q.opcoes.length);
        if (p.tipo === "alguma") expect(Math.max(...p.opcoes), `pergunta ${q.n}`).toBeLessThan(q.opcoes.length);
      }
    }
  });

  it("a faixa da idade", () => {
    expect([15, 18, 25, 26, 45, 46, 59, 60].map(faixaDaIdade)).toEqual([0, 1, 1, 2, 3, 4, 4, 5]);
  });
});

describe("os pilares", () => {
  it("sono: soma sobre o máximo das respondidas", () => {
    // 15 "cansado" (3 de 4) e 16 "com frequência" (3 de 4): sono 6/8.
    expect(calcularPilares(r({ 15: [2], 16: [2] })).sono).toBe(75);
    // Só a 15: sono 3/4, energia 3/4.
    const p = calcularPilares(r({ 15: [2] }));
    expect(p.sono).toBe(75);
    expect(p.energia).toBe(75);
  });

  it("cada pilar tem conta", () => {
    expect(calcularPilares(r({ 23: [3] })).dor).toBe(100);
    expect(calcularPilares(r({ 23: [2] })).dor).toBe(75); // moderada: 3 de 4
    expect(calcularPilares(r({ 19: [1] })).mente).toBe(25);
    expect(calcularPilares(r({ 28: [2] })).alimentacao).toBe(75);
    expect(calcularPilares(r({ 33: [0], 12: [3] })).movimento).toBe(67); // 4/6
    expect(calcularPilares(r({ 9: [4] })).trabalho).toBe(100);
    expect(calcularPilares(r({ 2: [0] })).vinculos).toBe(100);
  });

  it("marcas com teto e a opção que não conta", () => {
    expect(calcularPilares(r({ 24: [0, 1, 2, 3, 4, 5] })).dor).toBe(100); // teto 4
    expect(calcularPilares(r({ 21: [5] })).mente).toBe(0); // "nada marcante"
    expect(calcularPilares(r({ 29: [7] })).alimentacao).toBe(0); // "nada disso"
    expect(calcularPilares(r({ 38: [] , 2: [1] })).vinculos).toBe(0);
    expect(calcularPilares(r({ 38: [0, 1] })).vinculos).toBe(0); // duas marcas: 0 de 3
    expect(calcularPilares(r({ 38: [0] })).vinculos).toBe(33); // uma: 1 de 3
  });

  it("pilar sem dado é nulo, e não zero; a 37 sozinha não dá dado", () => {
    const p = calcularPilares(r({ 37: [0] }));
    expect(p.vinculos).toBeNull();
    expect(p.sono).toBeNull();
  });

  it("as faixas", () => {
    expect([0, 24, 25, 49, 50, 74, 75, 100].map(faixaDoValor)).toEqual([
      "em_dia",
      "em_dia",
      "atencao",
      "atencao",
      "prioridade",
      "prioridade",
      "cuidado",
      "cuidado",
    ]);
  });
});

describe("o índice e as prioridades", () => {
  it("100 menos a média dos pilares com dado; prioridades só a partir de 25, até 3", () => {
    // sono e energia 100 (15 exausto), dor 0 (23 não), alimentação 25 (28 razoável), mente 75.
    const m = calcularMapa(r({ 15: [3], 23: [0], 28: [1], 19: [2] }));
    expect(m.pilares.sono.valor).toBe(100);
    expect(m.indice).toBe(Math.round(100 - (100 + 100 + 0 + 25 + 75) / 5));
    expect(m.prioridades).toEqual(["sono", "energia", "mente"]);
    expect(calcularMapa(r({ 23: [0] })).prioridades).toEqual([]);
    expect(calcularMapa(r({})).indice).toBeNull();
  });
});

describe("os pontos para conversar", () => {
  const ponto = (o: Record<number, number[]>) => calcularMapa(r(o)).pontos;
  it("os sete, quando as duas respostas existem", () => {
    expect(ponto({ 15: [0], 16: [3] })).toEqual([TEXTO_PONTO[0]]);
    expect(ponto({ 23: [0], 11: [2] })).toEqual([TEXTO_PONTO[1]]);
    expect(ponto({ 4: [0], 5: [2], 12: [0], 13: [0] })).toEqual([TEXTO_PONTO[2]]);
    expect(ponto({ 20: [0], 22: [3] })).toEqual([TEXTO_PONTO[3]]);
    expect(ponto({ 28: [0], 29: [0, 2, 4] })).toEqual([TEXTO_PONTO[4]]);
    expect(ponto({ 28: [0], 29: [0, 2, 7] })).toEqual([]);
    expect(ponto({ 7: [2], 8: [1] })).toEqual([TEXTO_PONTO[5]]);
    expect(ponto({ 18: [0], 15: [3] })).toEqual([TEXTO_PONTO[6]]);
    expect(ponto({ 15: [0] })).toEqual([]);
  });

  it("o ponto 6 traz a primeira conversa para os 21 dias", () => {
    expect(calcularMapa(r({ 7: [2], 8: [1] })).primeiroCheck).toBe(21);
    expect(calcularMapa(r({ 7: [2], 8: [0] })).primeiroCheck).toBe(30);
  });
});

describe("os perfis", () => {
  const perfis = (o: Record<number, number[]>) => calcularMapa(r(o)).perfis;
  it("cada um", () => {
    expect(perfis({ 25: [1] })).toEqual(["cuidado_especial"]);
    expect(perfis({ 25: [7] })).toEqual([]);
    expect(perfis({ 26: [1] })).toEqual(["cuidado_especial"]);
    expect(perfis({ 23: [3] })).toEqual(["cuidado_especial"]);
    expect(perfis({ 7: [0] })).toEqual(["recomeco"]);
    expect(perfis({ 8: [3] })).toEqual(["recomeco"]);
    expect(perfis({ 9: [3] })).toEqual(["rotina_intensa"]);
    expect(perfis({ 3: [2], 12: [0] })).toEqual(["rotina_intensa"]);
    expect(perfis({ 19: [2] })).toEqual(["equilibrio"]);
    expect(perfis({ 21: [0] })).toEqual(["equilibrio"]);
    expect(perfis({ 1: [4], 4: [7] })).toEqual(["vitalidade"]);
    expect(perfis({ 1: [3], 4: [7] })).toEqual([]);
    expect(perfis({ 4: [5] })).toEqual(["alta_performance"]);
    expect(perfis({ 34: [0] })).toEqual(["alta_performance"]);
  });

  it("até 2, na ordem de prioridade", () => {
    expect(perfis({ 4: [1], 9: [4], 23: [3], 7: [0] })).toEqual(["cuidado_especial", "recomeco"]);
    expect(perfis({ 4: [1], 9: [4] })).toEqual(["rotina_intensa", "alta_performance"]);
  });
});

describe("o caminho e a Primeira Conquista", () => {
  it("a primeira escolha da 4 dá o caminho", () => {
    expect(calcularMapa(r({ 4: [3, 0] })).caminho).toBe("Alívio de dores");
    expect(calcularMapa(r({ 4: [6] })).caminho).toBe("Maturidade ativa");
    expect(calcularMapa(r({})).caminho).toBeNull();
  });

  it("a conquista vem da 6, ou deduzida da 4", () => {
    expect(calcularMapa(r({ 4: [0], 6: [3] })).conquista).toBe(3);
    expect(calcularMapa(r({ 4: [0] })).conquista).toBe(0); // roupa servindo
    expect(calcularMapa(r({ 4: [4] })).conquista).toBe(1); // cabeça → dormir melhor
  });
});

describe("Seu Mapa", () => {
  it("fortes e para fortalecer, sem número", () => {
    const v = mapaParaOAluno(calcularMapa(r({ 15: [3], 23: [0] })));
    expect(v.fortes).toEqual(["dor"]);
    expect(v.fortalecer).toEqual(["sono", "energia"]);
  });
});

describe("as dores do Mapa para a prescrição", () => {
  it("junta a dor, o lugar, a condição e o movimento, sem as respostas de nenhuma", () => {
    expect(doresDoMapa(r({ 23: [2], 24: [4, 2], 25: [7], 27: [1] }))).toBe(
      "Dor no dia a dia: Moderada\nOnde: Joelho, Costas ou lombar\nMovimento que não consegue ou evita: Sim, mas consigo adaptar",
    );
  });

  it("sem dor nem restrição, ou só o Essencial sem dor, é nulo", () => {
    expect(doresDoMapa(r({ 23: [0], 25: [7], 27: [0] }))).toBeNull();
    expect(doresDoMapa(r({ 1: [0], 32: "texto" }))).toBeNull();
  });
});
