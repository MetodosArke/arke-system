import { describe, expect, it } from "vitest";
import { PILARES, TEXTO_PERFIL, TEXTO_PONTO } from "./conteudo";
import { O_QUE_TRABALHAR, fechoDoRelatorio } from "./relatorio";

describe("relatório do Mapa", () => {
  it("todo pilar tem o que trabalhar, sem promessa de resultado", () => {
    for (const p of PILARES) {
      expect(O_QUE_TRABALHAR[p].length, p).toBeGreaterThan(40);
      expect(O_QUE_TRABALHAR[p], p).not.toMatch(/garant|promet|em \d+ dias|perca \d|perder \d/i);
    }
  });

  it("os textos do Mapa não prometem resultado nem tempo que resolve", () => {
    const textos = [...Object.values(O_QUE_TRABALHAR), ...TEXTO_PONTO, ...Object.values(TEXTO_PERFIL).flatMap((t) => [t.quem, t.acolher, t.ritmo])]; // o "evitar" nomeia a promessa a evitar
    for (const t of textos) expect(t).not.toMatch(/resolve|garant|promet|muda tudo|em \d+ dias|perca \d|perder \d|ganho de/i);
  });

  it("o Método direto e a academia que vende anunciam o Método; a que não vende chama para a equipe", () => {
    expect(fechoDoRelatorio({ tipo: "direto" }, "ArkeFit", false).titulo).toMatch(/Método ARKE/);
    expect(fechoDoRelatorio({ tipo: "academia", organizationId: "o" }, "Ponto Alto", true).convite).toMatch(/Ponto Alto.*Método ARKE/);
    const sem = fechoDoRelatorio({ tipo: "academia", organizationId: "o" }, "Ponto Alto", false);
    expect(JSON.stringify(sem)).not.toMatch(/Método/);
    expect(sem.convite).toMatch(/equipe da Ponto Alto/);
  });
});
