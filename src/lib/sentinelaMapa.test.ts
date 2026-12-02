import { describe, it, expect } from "vitest";
import { textoDoMapa, PERGUNTAS_DO_SENTINELA } from "../../supabase/functions/sentinela-anamnese/mapa";
import { PERGUNTAS } from "@/lib/mapa/conteudo";

/**
 * O que o Sentinela lê de quem entrou pelo Mapa ARKE: só as perguntas do
 * propósito autorizado (o histórico que exige cuidado no treino), com o texto
 * das opções marcadas. Humor e estresse não vão à IA.
 */
describe("textoDoMapa", () => {
  it("monta só as perguntas do Sentinela, com as opções marcadas", () => {
    const t = textoDoMapa({ "4": [0], "19": [3], "20": [3], "23": [2], "24": [2, 4], "26": [1], "37": [1] });
    expect(t.split("\n")).toEqual([
      "O que mais te trouxe até aqui agora? Escolha até 2. Emagrecer com saúde",
      "Você sente alguma dor no dia a dia? Moderada",
      "Onde? Escolha quantas quiser. Costas ou lombar; Joelho",
      "Você usa algum remédio contínuo? Para pressão ou coração",
    ]);
  });

  it("humor, estresse e o que não é do propósito ficam de fora", () => {
    expect(textoDoMapa({ "19": [3], "20": [3], "21": [0], "37": [1], "32": "camarão" })).toBe("");
  });

  it("sem respostas, ou com índice fora das opções, não inventa", () => {
    expect(textoDoMapa(null)).toBe("");
    expect(textoDoMapa({ "23": [99], "26": "texto" })).toBe("");
  });

  it("as perguntas escolhidas existem e nenhuma é de humor ou estresse", () => {
    for (const n of PERGUNTAS_DO_SENTINELA) expect(PERGUNTAS.some((p) => p.n === n)).toBe(true);
    expect(PERGUNTAS_DO_SENTINELA).not.toContain(19);
    expect(PERGUNTAS_DO_SENTINELA).not.toContain(20);
    expect(PERGUNTAS_DO_SENTINELA).not.toContain(21);
  });
});
