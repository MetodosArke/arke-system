import { describe, expect, it } from "vitest";
import { categoriaDoChamado, corDoChamado, filtrarPorCor, textoDeReconhecimento } from "./semaforoMentor";

describe("semáforo da fila do mentor", () => {
  it("vermelho: sem sinal e score em queda", () => {
    expect(corDoChamado({ tipo: "inercia", origem_evento: "inercia:x" })).toBe("vermelho");
    expect(corDoChamado({ tipo: "engajamento_baixo", origem_evento: "engajamento:x" })).toBe("vermelho");
    expect(corDoChamado({ tipo: "outro", origem_evento: "score_queda:a:2026-11-29" })).toBe("vermelho");
  });

  it("amarelo: dor, check-in com alerta ou faltando, pré-consulta pendente", () => {
    expect(corDoChamado({ tipo: "dor", origem_evento: "dor:x" })).toBe("amarelo");
    expect(corDoChamado({ tipo: "outro", origem_evento: "checkin_alerta:x" })).toBe("amarelo");
    expect(corDoChamado({ tipo: "outro", origem_evento: "checkin_falta:a:2026-11-29" })).toBe("amarelo");
    expect(corDoChamado({ tipo: "outro", origem_evento: "preconsulta:c" })).toBe("amarelo");
  });

  it("o trabalho com prazo fica sem cor", () => {
    expect(corDoChamado({ tipo: "outro", origem_evento: "consulta:c" })).toBe("neutro");
    expect(corDoChamado({ tipo: "outro", origem_evento: "chat:a:m" })).toBe("neutro");
    expect(corDoChamado({ tipo: "ajuste_plano", origem_evento: "revisao_plano:treino:a:2026-10-05" })).toBe("neutro");
    expect(corDoChamado({ tipo: "outro", origem_evento: null })).toBe("neutro");
  });

  it("a origem decide a categoria; o filtro não muda a ordem", () => {
    expect(categoriaDoChamado("consulta:c")).toBe("consulta");
    expect(categoriaDoChamado("preconsulta:c")).toBe("preconsulta");
    expect(categoriaDoChamado("checkin_falta:a")).toBe("checkin");
    expect(categoriaDoChamado("metodo_entrada:a")).toBe("outro");
    const fila = [
      { id: 1, tipo: "outro", origem_evento: "consulta:c" },
      { id: 2, tipo: "dor", origem_evento: "dor:x" },
      { id: 3, tipo: "outro", origem_evento: "checkin_alerta:y" },
    ];
    expect(filtrarPorCor(fila, "amarelo").map((c) => c.id)).toEqual([2, 3]);
    expect(filtrarPorCor(fila, "todos")).toBe(fila);
  });

  it("o reconhecimento é um convite, sem comparação com a turma", () => {
    const t = textoDeReconhecimento("Ana Souza");
    expect(t).toMatch(/^Oi, Ana!/);
    expect(t).toMatch(/Como está sendo seguir o plano/);
    expect(t).not.toMatch(/turma|ranking|melhor que/i);
  });
});
