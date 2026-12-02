import { describe, it, expect } from "vitest";
import { estimarComposicao, gorduraMarinha, perimetroElipse, type SilhuetaGravada } from "@/lib/composicaoCorporal";
import type { SilhuetaVista } from "@/lib/leituraPostural";

// 1750 px para 175 cm: 10 px por cm, para conferir as contas à mão.
const vista = (pescoco: number, cintura: number, quadril: number): SilhuetaVista => ({
  alturaPx: 1750,
  pxPorCm: null,
  locais: { pescoco: { px: pescoco, cm: null }, cintura: { px: cintura, cm: null }, quadril: { px: quadril, cm: null } },
});
const base = (extra: Partial<SilhuetaGravada> = {}): SilhuetaGravada => ({
  altura_cm: 175,
  peso_kg: 80,
  sexo: "masculino",
  por_vista: { frente: vista(120, 300, 340), perfil_direito: vista(120, 220, 260) },
  ...extra,
});

describe("perimetroElipse", () => {
  it("círculo: 2πr", () => expect(perimetroElipse(12, 12)).toBeCloseTo(2 * Math.PI * 6, 6));
  it("elipse de 30 por 22 cm, conferida à mão", () => expect(perimetroElipse(30, 22)).toBeCloseTo(82.17, 1));
});

describe("gorduraMarinha", () => {
  it("masculino, conferido à mão (cintura 82,17, pescoço 37,70, altura 175)", () =>
    expect(gorduraMarinha("masculino", 175, 37.7, 82.17, 0)).toBeCloseTo(14.9, 0));
  it("feminino usa o quadril e dá mais que o masculino com as mesmas medidas", () => {
    const f = gorduraMarinha("feminino", 165, 32, 75, 100);
    expect(f).toBeGreaterThan(gorduraMarinha("masculino", 165, 32, 75, 100));
    expect(f).toBeGreaterThan(20);
    expect(f).toBeLessThan(35);
  });
});

describe("estimarComposicao", () => {
  it("monta as medidas, a faixa e as massas", () => {
    const e = estimarComposicao(base());
    expect(e.ok).toBe(true);
    if (!e.ok) return;
    expect(e.medidas.pescoco).toBeCloseTo(37.7, 1);
    expect(e.medidas.cintura).toBeCloseTo(82.2, 1);
    expect(e.gordura).toEqual({ central: 15, min: 12, max: 18 });
    expect(e.massaGorda).toEqual({ min: 9.6, max: 14.4 });
    expect(e.massaMagra).toEqual({ min: 65.6, max: 70.4 });
  });

  it("o perfil esquerdo serve quando falta o direito", () => {
    const s = base({ por_vista: { frente: vista(120, 300, 340), perfil_esquerdo: vista(120, 220, 260) } });
    expect(estimarComposicao(s).ok).toBe(true);
  });

  it("sem altura, peso ou sexo, pede o dado", () => {
    expect(estimarComposicao(base({ altura_cm: null }))).toEqual({ ok: false, motivo: "Informe a altura, em centímetros." });
    expect(estimarComposicao(base({ peso_kg: 0 }))).toEqual({ ok: false, motivo: "Informe o peso, em quilos." });
    expect(estimarComposicao(base({ sexo: null }))).toEqual({ ok: false, motivo: "Informe o sexo para a fórmula." });
    expect(estimarComposicao(null).ok).toBe(false);
  });

  it("sem a foto de frente ou de perfil, não estima", () => {
    expect(estimarComposicao(base({ por_vista: { perfil_direito: vista(120, 220, 260) } }))).toEqual({ ok: false, motivo: "Falta a foto de frente." });
    expect(estimarComposicao(base({ por_vista: { frente: vista(120, 300, 340) } }))).toEqual({ ok: false, motivo: "Falta a foto de perfil." });
  });

  it("local que não deu para medir pede outra foto", () => {
    const frente = vista(120, 300, 340);
    delete frente.locais.cintura;
    const e = estimarComposicao(base({ por_vista: { frente, perfil_direito: vista(120, 220, 260) } }));
    expect(e.ok === false && e.motivo).toMatch(/frente.*cintura/);
  });

  it("perfil tão largo quanto a frente não é perfil", () => {
    const e = estimarComposicao(base({ por_vista: { frente: vista(120, 300, 340), perfil_direito: vista(120, 360, 400) } }));
    expect(e).toEqual({ ok: false, motivo: "A foto de perfil não parece de lado. Tire de novo, virado de lado para o celular." });
  });

  it("medida fora do plausível não vira número", () => {
    // Cintura menor que o pescoço.
    const e = estimarComposicao(base({ por_vista: { frente: vista(400, 300, 340), perfil_direito: vista(300, 220, 260) } }));
    expect(e.ok).toBe(false);
  });

  it("a faixa nunca passa de 3 a 60", () => {
    const magro = estimarComposicao(base({ por_vista: { frente: vista(140, 250, 300), perfil_direito: vista(130, 180, 230) } }));
    if (magro.ok) {
      expect(magro.gordura.min).toBeGreaterThanOrEqual(3);
      expect(magro.gordura.max).toBeLessThanOrEqual(60);
    }
  });
});
