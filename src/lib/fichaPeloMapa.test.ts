import { describe, expect, it } from "vitest";
import { fichaParaOEditor, semanasDeTreino } from "./fichaPeloMapa";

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
