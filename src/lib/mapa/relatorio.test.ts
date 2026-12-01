import { describe, expect, it } from "vitest";
import { PERFIS, PILARES, TEXTO_PERFIL, TEXTO_PONTO } from "./conteudo";
import {
  FRASE_DO_PERFIL,
  FRASE_SEM_PERFIL,
  O_QUE_TRABALHAR,
  POR_QUE_IMPORTA,
  TEXTO_DA_SESSAO,
  fechoDoRelatorio,
  fraseDaCapa,
  medidasDoRelatorio,
  planoDeEvolucao,
} from "./relatorio";

describe("relatório do Mapa", () => {
  it("todo pilar tem o que trabalhar, sem promessa de resultado", () => {
    for (const p of PILARES) {
      expect(O_QUE_TRABALHAR[p].length, p).toBeGreaterThan(40);
      expect(O_QUE_TRABALHAR[p], p).not.toMatch(/garant|promet|em \d+ dias|perca \d|perder \d/i);
    }
  });

  it("os textos do Mapa não prometem resultado nem tempo que resolve", () => {
    const textos = [...Object.values(O_QUE_TRABALHAR), ...Object.values(POR_QUE_IMPORTA), ...Object.values(FRASE_DO_PERFIL), FRASE_SEM_PERFIL, TEXTO_DA_SESSAO, ...TEXTO_PONTO, ...Object.values(TEXTO_PERFIL).flatMap((t) => [t.quem, t.acolher, t.ritmo])]; // o "evitar" nomeia a promessa a evitar
    for (const t of textos) expect(t).not.toMatch(/resolve|garant|promet|muda tudo|em \d+ dias|perca \d|perder \d|ganho de/i);
  });

  it("a frase da capa vem do primeiro perfil, sem o nome dele; sem perfil, a frase geral", () => {
    for (const p of PERFIS) expect(FRASE_DO_PERFIL[p], p).not.toContain(TEXTO_PERFIL[p].nome);
    expect(fraseDaCapa(["rotina_intensa", "recomeco"])).toBe(
      "Sua rotina exige bastante de você. O primeiro passo não é acrescentar cobranças, mas construir uma estratégia realista que caiba na sua semana.",
    );
    expect(fraseDaCapa([])).toBe(FRASE_SEM_PERFIL);
  });

  it("as medidas: sem avaliação, nada; com uma, sem diferença; com duas, a diferença; nada estimado", () => {
    expect(medidasDoRelatorio([])).toBeNull();
    expect(medidasDoRelatorio([{ data_avaliacao: "2026-11-20", peso_kg: null, perim_cintura: null }])).toBeNull();
    const uma = medidasDoRelatorio([{ data_avaliacao: "2026-11-20", peso_kg: 80.4, perim_cintura: null }]);
    expect(uma).toEqual({ data: "2026-11-20", dataAnterior: null, cartoes: [{ rotulo: "Peso", unidade: "kg", valor: 80.4, diferenca: null }] });
    const duas = medidasDoRelatorio([
      { data_avaliacao: "2026-11-20", peso_kg: 80.4, perim_cintura: 90 },
      { data_avaliacao: "2026-10-20", peso_kg: 82, perim_cintura: null },
    ]);
    expect(duas?.dataAnterior).toBe("2026-10-20");
    expect(duas?.cartoes).toEqual([
      { rotulo: "Peso", unidade: "kg", valor: 80.4, diferenca: -1.6 },
      { rotulo: "Cintura", unidade: "cm", valor: 90, diferenca: null },
    ]);
  });

  it("o plano de evolução segue o Check de Rota (21 ou 30, 60 e 90), com metas de processo", () => {
    const plano = planoDeEvolucao(21, ["sono", "dor", "alimentacao"]);
    expect(plano.map((e) => e.dias)).toEqual([21, 60, 90]);
    expect(plano[0].texto).toMatch(/constância.*rotina de sono e a de alimentação/);
    expect(planoDeEvolucao(30, ["movimento"])[0].texto).not.toMatch(/sono|alimentação/);
    expect(plano[2].texto).toMatch(/Mapa outra vez/);
    expect(JSON.stringify(plano)).not.toMatch(/peso|quilo|corrig|emagre/i);
  });

  it("o convite por caso: direto e academia que vende citam o Método; a que não vende, a equipe", () => {
    const direto = fechoDoRelatorio({ tipo: "direto" }, "ArkeFit", false);
    expect(direto.texto).toBe(TEXTO_DA_SESSAO);
    expect(direto.convite).toMatch(/ArkeFit.*Método ARKE/);
    expect(fechoDoRelatorio({ tipo: "academia", organizationId: "o" }, "Ponto Alto", true).convite).toMatch(/Ponto Alto.*Método ARKE/);
    const sem = fechoDoRelatorio({ tipo: "academia", organizationId: "o" }, "Ponto Alto", false);
    expect(JSON.stringify(sem)).not.toMatch(/Método/);
    expect(sem.convite).toMatch(/equipe da Ponto Alto/);
    expect(sem.titulo).toMatch(/sessão estratégica/);
  });
});
