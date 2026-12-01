import { describe, expect, it } from "vitest";
import { desfechoDaMedia, itensDaNota, mapaPendente, marcosDoMapa, mediaDasNotas, roteiroCheckRota, tamanhoAlvoDoMapa } from "./checkRota";

describe("Check de Rota", () => {
  it("os marcos", () => {
    expect(marcosDoMapa(30)).toEqual([30, 60, 90]);
    expect(marcosDoMapa(21)).toEqual([21, 60, 90]);
  });

  it("o roteiro abre com a frase do marco e usa o que move, a conquista e as prioridades", () => {
    const r = roteiroCheckRota({ nome: "Maria Souza", marco: 30, move: 1, conquista: 1, prioridades: ["sono", "dor"], notaAnterior: null });
    expect(r[0]).toBe("Já faz um mês que você começou, Maria. Como está sendo seguir o seu plano?");
    expect(r.join(" ")).toMatch(/família/);
    expect(r.join(" ")).toMatch(/dormir melhor/);
    expect(r.join(" ")).toMatch(/Sono e recuperação: de 0 a 10/);
    expect(r.join(" ")).not.toMatch(/conversa anterior/);
  });

  it("60 e 90 lembram a nota anterior; 90 convida a refazer o Mapa", () => {
    const r60 = roteiroCheckRota({ nome: "Ana", marco: 60, move: null, conquista: null, prioridades: [], notaAnterior: 6.5 });
    expect(r60[0]).toMatch(/^Já são nove semanas/);
    expect(r60.join(" ")).toMatch(/média foi 6,5/);
    const r90 = roteiroCheckRota({ nome: "Ana", marco: 90, move: null, conquista: null, prioridades: [], notaAnterior: 8 });
    expect(r90[0]).toMatch(/^Fechamos 90 dias/);
    expect(r90.join(" ")).toMatch(/refazer o Mapa/);
  });

  it("até 4 notas: a conquista e as 3 prioridades", () => {
    expect(itensDaNota(0, ["sono", "dor", "mente", "energia"]).map((i) => i.chave)).toEqual(["conquista", "sono", "dor", "mente"]);
  });

  it("a média e o desfecho", () => {
    expect(mediaDasNotas({ a: 6, b: 7 })).toBe(6.5);
    expect(mediaDasNotas({})).toBeNull();
    expect([0, 6, 6.9, 7, 8, 8.9, 9, 10].map(desfechoDaMedia)).toEqual(["ajuste", "ajuste", "ajuste", "segue", "segue", "segue", "indicacao", "indicacao"]);
  });

  it("a home pede fazer o Mapa, ou refazer aos 90 dias", () => {
    expect(mapaPendente(null, "2026-11-26")).toBe("fazer");
    expect(mapaPendente("2026-08-29", "2026-11-26")).toBeNull(); // 89 dias
    expect(mapaPendente("2026-08-28", "2026-11-26")).toBe("refazer");
  });

  it("quem volta a pagar depois de 3 meses ou mais refaz o Mapa, mesmo recente", () => {
    expect(mapaPendente("2026-11-01", "2026-11-26", { voltaPedeMapaNovo: true })).toBe("voltar");
    expect(mapaPendente("2026-11-01", "2026-11-26", { voltaPedeMapaNovo: false })).toBeNull();
    // Sem Mapa, é "fazer", com ou sem volta.
    expect(mapaPendente(null, "2026-11-26", { voltaPedeMapaNovo: true })).toBe("fazer");
  });

  it("o tamanho que a home pede: Completo no Método sem acolhimento; nada para quem já fez; o da academia no Free", () => {
    const base = { metodoArkeAtivo: true, anamneseCompleta: false as boolean | null, consentimentoSaudeRetirado: false, tamanhoDaAcademia: "padrao" as const };
    expect(tamanhoAlvoDoMapa(base)).toBe("completo");
    expect(tamanhoAlvoDoMapa({ ...base, anamneseCompleta: true })).toBeNull();
    expect(tamanhoAlvoDoMapa({ ...base, anamneseCompleta: null })).toBeNull();
    expect(tamanhoAlvoDoMapa({ ...base, consentimentoSaudeRetirado: true })).toBeNull();
    expect(tamanhoAlvoDoMapa({ ...base, metodoArkeAtivo: false })).toBe("padrao");
  });

  it("o Mapa recente menor que o de agora pede completar (a Padrão de quem entrou no Método)", () => {
    const recente = "2026-11-01";
    expect(mapaPendente(recente, "2026-11-26", { tamanhoDoUltimo: "padrao", tamanhoAlvo: "completo" })).toBe("completar");
    expect(mapaPendente(recente, "2026-11-26", { tamanhoDoUltimo: "essencial", tamanhoAlvo: "padrao" })).toBe("completar");
    expect(mapaPendente(recente, "2026-11-26", { tamanhoDoUltimo: "completo", tamanhoAlvo: "completo" })).toBeNull();
    expect(mapaPendente(recente, "2026-11-26", { tamanhoDoUltimo: "completo", tamanhoAlvo: "padrao" })).toBeNull();
    // Sem alvo (o aluno do Método com o acolhimento antigo), não pede.
    expect(mapaPendente(recente, "2026-11-26", { tamanhoDoUltimo: "padrao", tamanhoAlvo: null })).toBeNull();
    // Aos 90 dias e na volta, refaz inteiro.
    expect(mapaPendente("2026-08-28", "2026-11-26", { tamanhoDoUltimo: "padrao", tamanhoAlvo: "completo" })).toBe("refazer");
    expect(mapaPendente(recente, "2026-11-26", { voltaPedeMapaNovo: true, tamanhoDoUltimo: "padrao", tamanhoAlvo: "completo" })).toBe("voltar");
  });
});
