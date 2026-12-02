import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { ACHADO_FORA_DA_REGRA, LEITURA_SEM_FOTO, validarLeituraDoMapa } from "../../../supabase/functions/mapa-publico/leitura";
import { montarLeituraDoMapa, quemRetorna, type LeituraDoMapa } from "./autoleitura";
import { VISTAS, type LeituraVista, type Ponto, type Vista } from "@/lib/leituraPostural";

/**
 * A autoleitura postural do Mapa público (01/12/2026): o aparelho manda os
 * pontos, os achados e a silhueta; a edge function recalcula os achados dos
 * pontos pela mesma regra (o espelho byte a byte) e recusa o que não bate,
 * campo fora da lista e foto.
 */
const RAIZ = join(__dirname, "..", "..", "..");
const ler = (...p: string[]) => readFileSync(join(RAIZ, ...p), "utf8").replace(/\r\n/g, "\n");

// Esqueletos sintéticos numa imagem de 1000 × 2000 (os mesmos de leituraPostural.test.ts).
type Px = { x: number; y: number; v?: number };
const frentePx = (ombroEsquerdo = 450): Record<number, Px> => ({
  0: { x: 500, y: 300 }, 2: { x: 520, y: 280 }, 5: { x: 480, y: 280 }, 7: { x: 545, y: 300 }, 8: { x: 455, y: 300 },
  9: { x: 515, y: 340 }, 10: { x: 485, y: 340 }, 11: { x: 600, y: ombroEsquerdo }, 12: { x: 400, y: 450 },
  13: { x: 630, y: 700 }, 14: { x: 370, y: 700 }, 15: { x: 640, y: 920 }, 16: { x: 360, y: 920 },
  23: { x: 560, y: 1000 }, 24: { x: 440, y: 1000 }, 25: { x: 560, y: 1400 }, 26: { x: 440, y: 1400 },
  27: { x: 560, y: 1800 }, 28: { x: 440, y: 1800 }, 29: { x: 560, y: 1840 }, 30: { x: 440, y: 1840 },
  31: { x: 575, y: 1880 }, 32: { x: 425, y: 1880 },
});
function perfilDireitoPx(cabecaGraus = 10): Record<number, Px> {
  const rad = (cabecaGraus * Math.PI) / 180;
  const o = { x: 500 + 160 * Math.sin(rad), y: 450 - 160 * Math.cos(rad) };
  return {
    0: { x: o.x + 60, y: o.y + 5 }, 2: { x: o.x + 45, y: o.y - 15 }, 5: { x: o.x + 45, y: o.y - 15 }, 7: { x: o.x, y: o.y, v: 0.3 }, 8: o,
    9: { x: o.x + 50, y: o.y + 40 }, 10: { x: o.x + 50, y: o.y + 40 }, 11: { x: 505, y: 450, v: 0.4 }, 12: { x: 500, y: 450 },
    13: { x: 505, y: 700, v: 0.4 }, 14: { x: 500, y: 700 }, 15: { x: 505, y: 920, v: 0.4 }, 16: { x: 500, y: 920 },
    23: { x: 505, y: 1000, v: 0.4 }, 24: { x: 500, y: 1000 }, 25: { x: 505, y: 1400, v: 0.4 }, 26: { x: 500, y: 1400 },
    27: { x: 505, y: 1800, v: 0.4 }, 28: { x: 500, y: 1800 }, 29: { x: 485, y: 1840, v: 0.4 }, 30: { x: 480, y: 1840 },
    31: { x: 565, y: 1880, v: 0.4 }, 32: { x: 560, y: 1880 },
  };
}
const TROCA: Record<number, number> = { 2: 5, 5: 2, 7: 8, 8: 7, 9: 10, 10: 9, 11: 12, 12: 11, 13: 14, 14: 13, 15: 16, 16: 15, 23: 24, 24: 23, 25: 26, 26: 25, 27: 28, 28: 27, 29: 30, 30: 29, 31: 32, 32: 31 };
const espelhar = (px: Record<number, Px>, trocar = false) =>
  Object.fromEntries(Object.entries(px).map(([k, p]) => [trocar ? (TROCA[Number(k)] ?? Number(k)) : Number(k), { ...p, x: 1000 - p.x }]));
const vista = (px: Record<number, Px>): LeituraVista => ({
  largura: 1000,
  altura: 2000,
  pontos: Array.from({ length: 33 }, (_, i): Ponto => {
    const p = px[i] ?? px[0];
    return { x: p.x / 1000 + 0.000012345, y: p.y / 2000, z: 0.3, visibility: p.v ?? 0.99 };
  }),
});

/** Ombro esquerdo 5° mais baixo (moderado) e a cabeça 30° à frente no perfil direito (moderado). */
function fotos(): Record<Vista, { leitura: LeituraVista; mascara: null }> {
  const frente = frentePx(450 + 200 * Math.tan((5 * Math.PI) / 180));
  return {
    frente: { leitura: vista(frente), mascara: null },
    costas: { leitura: vista(espelhar(frente)), mascara: null },
    perfil_direito: { leitura: vista(perfilDireitoPx(30)), mascara: null },
    perfil_esquerdo: { leitura: vista(espelhar(perfilDireitoPx(), true)), mascara: null },
  };
}
const TOKEN = "ab".repeat(32);
const pedir = (leitura: unknown, token: unknown = TOKEN) => validarLeituraDoMapa({ token, leitura } as Record<string, unknown>);

describe("o espelho da regra na edge function", () => {
  it("é igual ao do app, e o app não importa nada nele", () => {
    expect(ler("supabase", "functions", "mapa-publico", "leituraPostural.ts")).toBe(ler("src", "lib", "leituraPostural.ts"));
    expect(ler("src", "lib", "leituraPostural.ts")).not.toMatch(/^import /m);
  });
});

describe("o que sai do aparelho", () => {
  it("só os pontos arredondados (sem a profundidade), os achados e nenhuma foto", () => {
    const l = montarLeituraDoMapa(fotos());
    expect(Object.keys(l).sort()).toEqual(["achados", "pontos", "silhueta", "versao_regra"]);
    expect(l.pontos.frente.pontos[0]).toEqual({ x: 0.5, y: 0.15, visibility: 0.99 });
    expect(l.achados.map((a) => `${a.chave}:${a.faixa}`).sort()).toEqual(["cabeca_frente_direito:moderado", "desnivel_ombros:moderado"]);
    expect(JSON.stringify(l)).not.toMatch(/data:image|base64|bitmap/);
  });
});

describe("a conferência da edge function", () => {
  it("aceita a leitura do aparelho e grava os achados recalculados dos pontos", () => {
    const l = montarLeituraDoMapa(fotos());
    const r = pedir(l);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.pedido.token).toBe(TOKEN);
    expect(r.pedido.achados).toEqual(l.achados);
    expect(r.pedido.medidas.lista).toHaveLength(12);
  });

  it("recusa achado que a regra não dá, achado a menos e faixa trocada", () => {
    const l = montarLeituraDoMapa(fotos());
    const falso: LeituraDoMapa = { ...l, achados: [...l.achados, { ...l.achados[0], chave: "desnivel_quadril" }] };
    expect(pedir(falso)).toEqual({ ok: false, erro: ACHADO_FORA_DA_REGRA });
    expect(pedir({ ...l, achados: l.achados.slice(1) })).toEqual({ ok: false, erro: ACHADO_FORA_DA_REGRA });
    expect(pedir({ ...l, achados: l.achados.map((a) => ({ ...a, faixa: "acentuado" })) })).toEqual({ ok: false, erro: ACHADO_FORA_DA_REGRA });
  });

  it("recusa foto, em qualquer lugar, e campo fora da lista", () => {
    const l = montarLeituraDoMapa(fotos());
    expect(pedir({ ...l, foto: "data:image/jpeg;base64,AAAA" })).toEqual({ ok: false, erro: LEITURA_SEM_FOTO });
    expect(pedir({ ...l, pontos: { ...l.pontos, frente: { ...l.pontos.frente, imagem: "x" } } })).toEqual({ ok: false, erro: LEITURA_SEM_FOTO });
    expect(pedir({ ...l, medidas: [] })).toEqual({ ok: false, erro: LEITURA_SEM_FOTO });
  });

  it("recusa token fora do formato, vista faltando e ponto fora da imagem", () => {
    const l = montarLeituraDoMapa(fotos());
    expect(pedir(l, "lead-123").ok).toBe(false);
    expect(pedir(l, null).ok).toBe(false);
    const { perfil_esquerdo: _fora, ...tres } = l.pontos;
    expect(pedir({ ...l, pontos: tres }).ok).toBe(false);
    const torto = structuredClone(l);
    torto.pontos.frente.pontos[3].x = 9;
    expect(pedir(torto).ok).toBe(false);
  });

  it("o pedido nunca leva id de lead: só o token", () => {
    const r = validarLeituraDoMapa({ token: TOKEN, leitura: montarLeituraDoMapa(fotos()), lead_id: "x", lead_comercial_id: "y" });
    expect(r.ok).toBe(true);
    if (r.ok) expect(Object.keys(r.pedido)).not.toContain("lead_id");
  });
});

describe("a altura, o peso e o sexo da estimativa corporal (02/12/2026)", () => {
  const mascara = { largura: 100, altura: 200, dados: new Float32Array(100 * 200).fill(1) };
  const comMascara = () => ({ ...fotos(), ...Object.fromEntries(VISTAS.map((v) => [v, { leitura: fotos()[v].leitura, mascara }])) }) as unknown as Parameters<typeof montarLeituraDoMapa>[0];
  const corpo = { altura_cm: 172, peso_kg: 70.5, sexo: "masculino" as const };
  const comSilhueta = (extra: Record<string, unknown>) => {
    const l = montarLeituraDoMapa(comMascara(), corpo);
    return { ...l, silhueta: { ...l.silhueta!, ...extra } };
  };

  it("vão dentro da silhueta que sai do aparelho, e a edge function os aceita", () => {
    const l = montarLeituraDoMapa(comMascara(), corpo);
    expect(l.silhueta).toMatchObject(corpo);
    expect(Object.keys(l.silhueta!.por_vista)).toHaveLength(4);
    const r = pedir(l);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.pedido.silhueta).toMatchObject(corpo);
  });

  it("sem eles, seguem nulos e a leitura vale do mesmo jeito", () => {
    const l = montarLeituraDoMapa(comMascara());
    expect(l.silhueta).toMatchObject({ altura_cm: null, peso_kg: null, sexo: null });
    expect(pedir(l).ok).toBe(true);
  });

  it("a edge function recusa altura, peso e sexo fora da faixa, e campo extra na silhueta", () => {
    expect(pedir(comSilhueta({ altura_cm: 300 })).ok).toBe(false);
    expect(pedir(comSilhueta({ peso_kg: 10 })).ok).toBe(false);
    expect(pedir(comSilhueta({ sexo: "x" })).ok).toBe(false);
    expect(pedir(comSilhueta({ cpf: "123" })).ok).toBe(false);
  });
});

describe("quem fala com a pessoa depois", () => {
  it("a academia; a ArkeFit no Método direto e no dia de avaliações", () => {
    expect(quemRetorna("Ponto Alto Academia", false)).toBe("Ponto Alto Academia");
    expect(quemRetorna("ArkeFit — Método online", false)).toBe("ArkeFit");
    expect(quemRetorna("ArkeFit — Método online", true)).toBe("ArkeFit");
  });
});
