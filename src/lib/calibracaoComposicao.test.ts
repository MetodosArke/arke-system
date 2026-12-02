import { describe, expect, it } from "vitest";
import { prontoParaLigar } from "./calibracaoComposicao";

const base = { com_cintura: 50, erro_cintura_cm: 3, com_bio: 0, erro_gordura_pct: null };

describe("estimativa corporal: quando está pronta para ligar", () => {
  it("50 conferências, cintura até 3 cm e sem bioimpedância: pronta", () => {
    expect(prontoParaLigar(base)).toEqual({ pronto: true, faltam: [] });
  });
  it("com bioimpedância, o % de gordura até 3,5 pontos também conta", () => {
    expect(prontoParaLigar({ ...base, com_bio: 10, erro_gordura_pct: 3.5 }).pronto).toBe(true);
    const r = prontoParaLigar({ ...base, com_bio: 10, erro_gordura_pct: 3.6 });
    expect(r.pronto).toBe(false);
    expect(r.faltam[0]).toMatch(/bioimpedância/);
  });
  it("49 conferências ou erro de 3,1 cm na cintura: em calibração, dizendo o que falta", () => {
    expect(prontoParaLigar({ ...base, com_cintura: 49 }).faltam[0]).toMatch(/faltam 1 conferências/);
    expect(prontoParaLigar({ ...base, erro_cintura_cm: 3.1 }).faltam[0]).toMatch(/erro da cintura/);
  });
  it("sem nenhuma conferência: faltam as 50", () => {
    expect(prontoParaLigar({ com_cintura: 0, erro_cintura_cm: null, com_bio: 0, erro_gordura_pct: null }).faltam).toHaveLength(1);
  });
});
