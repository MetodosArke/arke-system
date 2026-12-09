import { describe, expect, it } from "vitest";
import { LIMITE_MUDANCA, fichaParaOEditor, mudancaDaFicha, semanasDeTreino } from "./fichaPeloMapa";

describe("a ficha do banco no editor", () => {
  it("acha o exercício pelo nome, repete a série e devolve o que falta no acervo", () => {
    const r = fichaParaOEditor(
      [
        { nome: "Leg press 45°", divisao: "A", series: 3, repeticoes: "10 a 12", descanso_seg: 90, observacoes: "x" },
        { nome: "Inexistente", divisao: "A", series: 3, repeticoes: "10", descanso_seg: 60, observacoes: null },
      ],
      [{ id: "1", nome: "leg press 45° " }],
    );
    expect(r.itens).toHaveLength(1);
    expect(r.itens[0].series_lista).toEqual([{ reps: "10 a 12", descanso_seg: 90 }, { reps: "10 a 12", descanso_seg: 90 }, { reps: "10 a 12", descanso_seg: 90 }]);
    expect(r.faltando).toEqual(["Inexistente"]);
  });

  it("conta as semanas desde o primeiro treino", () => {
    expect(semanasDeTreino(null)).toBe(0);
    expect(semanasDeTreino("2026-11-01T12:00:00Z", new Date("2026-12-08T12:00:00Z"))).toBe(5);
  });
});

describe("quanto a ficha mudou da sugerida", () => {
  const i = (id: string, reps = "10", div = "A") => ({ exercicio_id: id, divisao: div, series_lista: [{ reps, descanso_seg: 60 }] });
  const sugerida = [i("a"), i("b"), i("c"), i("d"), i("e")];

  it("igual é zero; ajustar 2 de 5 é 40% e ainda não passa do limite", () => {
    expect(mudancaDaFicha(sugerida, sugerida)).toBe(0);
    const m = mudancaDaFicha(sugerida, [i("a", "12"), i("b"), i("c", "8"), i("d"), i("e")]);
    expect(m).toBeCloseTo(0.4);
    expect(m > LIMITE_MUDANCA).toBe(false);
  });

  it("trocar 3 exercícios passa do limite (cada troca conta a saída e a entrada)", () => {
    expect(mudancaDaFicha(sugerida, [i("a"), i("b"), i("x")])).toBeGreaterThan(LIMITE_MUDANCA);
  });

  it("mudar o dia do exercício conta como mudança; sem sugerida, zero", () => {
    expect(mudancaDaFicha(sugerida, [i("a", "10", "B"), i("b"), i("c"), i("d"), i("e")])).toBeCloseTo(0.4);
    expect(mudancaDaFicha([], [i("a")])).toBe(0);
  });
});
