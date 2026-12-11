import { describe, expect, it } from "vitest";
import { compararMapas } from "./evolucao";

describe("compararMapas", () => {
  const antes = { "15": [3], "18": [3] };
  const agora = { "15": [0], "18": [1] };

  it("o Índice e cada pilar, antes e agora", () => {
    const e = compararMapas(antes, agora);
    expect(e.indiceAgora! > e.indiceAntes!).toBe(true);
    expect(e.pilares.map((p) => p.pilar)).toEqual(["sono", "energia"]);
    expect(e.pilares[0]).toMatchObject({ antes: 0, agora: 100, diferenca: 100 });
  });

  it("os ganhos em ordem, com a resposta que mudou", () => {
    const e = compararMapas(antes, agora);
    expect(e.ganhos[0]).toMatchObject({ pilar: "sono", respostaAntes: "Exausto(a)", respostaAgora: "Descansado(a)" });
    expect(e.ganhos[1].pilar).toBe("energia");
    expect(e.paraCuidar).toEqual([]);
  });

  it("o que não subiu fica para cuidar, e sem ganho não inventa", () => {
    const e = compararMapas(agora, agora);
    expect(e.ganhos).toEqual([]);
    expect(e.paraCuidar).toEqual(["sono", "energia"]);
  });

  it("pilar sem resposta em um dos Mapas fica fora", () => {
    expect(compararMapas({ "15": [3] }, { "18": [0] }).pilares.map((p) => p.pilar)).toEqual(["energia"]);
  });
});
