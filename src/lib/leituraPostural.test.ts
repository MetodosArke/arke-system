import { describe, expect, it } from "vitest";
import {
  achadosDaLeitura,
  checarFoto,
  classificar,
  compararLeituras,
  medirLeitura,
  medirSilhueta,
  regiaoDoRosto,
  textoAluno,
  textoEquipe,
  type LeituraVista,
  type Medida,
  type Ponto,
} from "./leituraPostural";

/**
 * Esqueletos sintéticos em pixels, numa imagem de 1000 × 2000, convertidos
 * para os pontos normalizados que o MediaPipe devolve. Na foto de frente, o
 * lado esquerdo do aluno fica à direita da imagem; nas costas, à esquerda.
 */
const LARGURA = 1000;
const ALTURA = 2000;
type Px = { x: number; y: number; v?: number };

function frentePx(): Record<number, Px> {
  return {
    0: { x: 500, y: 300 },
    2: { x: 520, y: 280 },
    5: { x: 480, y: 280 },
    7: { x: 545, y: 300 },
    8: { x: 455, y: 300 },
    9: { x: 515, y: 340 },
    10: { x: 485, y: 340 },
    11: { x: 600, y: 450 },
    12: { x: 400, y: 450 },
    13: { x: 630, y: 700 },
    14: { x: 370, y: 700 },
    15: { x: 640, y: 920 },
    16: { x: 360, y: 920 },
    23: { x: 560, y: 1000 },
    24: { x: 440, y: 1000 },
    25: { x: 560, y: 1400 },
    26: { x: 440, y: 1400 },
    27: { x: 560, y: 1800 },
    28: { x: 440, y: 1800 },
    29: { x: 560, y: 1840 },
    30: { x: 440, y: 1840 },
    31: { x: 575, y: 1880 },
    32: { x: 425, y: 1880 },
  };
}

/** Perfil direito: o lado direito para a câmera, o rosto para a direita da imagem. */
function perfilDireitoPx(cabecaGraus = 10): Record<number, Px> {
  const rad = (cabecaGraus * Math.PI) / 180;
  const orelha = { x: 500 + 160 * Math.sin(rad), y: 450 - 160 * Math.cos(rad) };
  return {
    0: { x: orelha.x + 60, y: orelha.y + 5 },
    2: { x: orelha.x + 45, y: orelha.y - 15 },
    5: { x: orelha.x + 45, y: orelha.y - 15 },
    7: { x: orelha.x, y: orelha.y, v: 0.3 },
    8: orelha,
    9: { x: orelha.x + 50, y: orelha.y + 40 },
    10: { x: orelha.x + 50, y: orelha.y + 40 },
    11: { x: 505, y: 450, v: 0.4 },
    12: { x: 500, y: 450 },
    13: { x: 505, y: 700, v: 0.4 },
    14: { x: 500, y: 700 },
    15: { x: 505, y: 920, v: 0.4 },
    16: { x: 500, y: 920 },
    23: { x: 505, y: 1000, v: 0.4 },
    24: { x: 500, y: 1000 },
    25: { x: 505, y: 1400, v: 0.4 },
    26: { x: 500, y: 1400 },
    27: { x: 505, y: 1800, v: 0.4 },
    28: { x: 500, y: 1800 },
    29: { x: 485, y: 1840, v: 0.4 },
    30: { x: 480, y: 1840 },
    31: { x: 565, y: 1880, v: 0.4 },
    32: { x: 560, y: 1880 },
  };
}

/** O perfil esquerdo é o direito espelhado, com os lados trocados. */
function perfilEsquerdoPx(cabecaGraus = 10): Record<number, Px> {
  const d = perfilDireitoPx(cabecaGraus);
  const trocar: Record<number, number> = { 2: 5, 5: 2, 7: 8, 8: 7, 9: 10, 10: 9, 11: 12, 12: 11, 13: 14, 14: 13, 15: 16, 16: 15, 23: 24, 24: 23, 25: 26, 26: 25, 27: 28, 28: 27, 29: 30, 30: 29, 31: 32, 32: 31 };
  const e: Record<number, Px> = {};
  for (const [k, p] of Object.entries(d)) e[trocar[Number(k)] ?? Number(k)] = { ...p, x: 1000 - p.x };
  return e;
}

/** Costas: a frente espelhada (o lado esquerdo passa para a esquerda da imagem). */
function espelhar(px: Record<number, Px>): Record<number, Px> {
  const r: Record<number, Px> = {};
  for (const [k, p] of Object.entries(px)) r[Number(k)] = { ...p, x: LARGURA - p.x };
  return r;
}

function leitura(px: Record<number, Px>, largura = LARGURA, altura = ALTURA): LeituraVista {
  const pontos: Ponto[] = Array.from({ length: 33 }, (_, i) => {
    const p = px[i] ?? px[0];
    return { x: p.x / largura, y: p.y / altura, z: 0, visibility: p.v ?? 0.99 };
  });
  return { pontos, largura, altura };
}

const tan = (graus: number) => Math.tan((graus * Math.PI) / 180);
const achar = (medidas: Medida[], chave: Medida["chave"]) => medidas.find((m) => m.chave === chave)!;

function ombroEsquerdoMaisBaixo(graus: number, px = frentePx()) {
  px[11] = { ...px[11], y: 450 + 200 * tan(graus) };
  return px;
}

const completa = () => ({
  frente: leitura(frentePx()),
  costas: leitura(espelhar(frentePx())),
  perfil_direito: leitura(perfilDireitoPx()),
  perfil_esquerdo: leitura(perfilEsquerdoPx()),
});

describe("classificar", () => {
  it("usa as faixas iniciais, com a borda de baixo de cada faixa dentro dela", () => {
    expect(classificar("desnivel_ombros", 1.99)).toBeNull();
    expect(classificar("desnivel_ombros", 2)).toBe("leve");
    expect(classificar("desnivel_ombros", 4)).toBe("moderado");
    expect(classificar("desnivel_ombros", 7)).toBe("acentuado");
    expect(classificar("cabeca_frente", 30)).toBe("moderado");
    expect(classificar("alinhamento_joelho", 12)).toBe("moderado");
    expect(classificar("hiperextensao_joelho", 10.5)).toBe("moderado");
    expect(classificar("hiperextensao_joelho", 40)).toBe("moderado");
    expect(classificar("desvio_tronco", 2.9)).toBeNull();
  });

  it("versão desconhecida da regra não classifica pela versão errada", () => {
    expect(() => classificar("desnivel_ombros", 5, "99")).toThrow(/versão/);
  });
});

describe("medirLeitura", () => {
  it("postura reta: tudo medido, nada fora do esperado", () => {
    const medidas = medirLeitura(completa());
    expect(medidas).toHaveLength(12);
    for (const m of medidas) {
      expect(m.situacao, m.chave).toBe("medida");
      expect(m.faixa, `${m.chave}: ${m.valor}`).toBeNull();
    }
  });

  it("ombro esquerdo 5° mais baixo, na frente e nas costas: moderado, lado esquerdo", () => {
    const medidas = medirLeitura({
      ...completa(),
      frente: leitura(ombroEsquerdoMaisBaixo(5)),
      costas: leitura(espelhar(ombroEsquerdoMaisBaixo(5))),
    });
    const m = achar(medidas, "desnivel_ombros");
    expect(m.situacao).toBe("medida");
    expect(m.valor).toBeCloseTo(5, 1);
    expect(m.faixa).toBe("moderado");
    expect(m.lado).toBe("esquerdo");
    expect(m.porVista).toEqual({ frente: expect.closeTo(5, 1), costas: expect.closeTo(5, 1) });
  });

  it("o ombro direito mais baixo sai como direito, mesmo só nas costas", () => {
    const px = frentePx();
    px[12] = { ...px[12], y: 450 + 200 * tan(3) };
    const medidas = medirLeitura({ costas: leitura(espelhar(px)) });
    const m = achar(medidas, "desnivel_ombros");
    expect(m.lado).toBe("direito");
    expect(m.faixa).toBe("leve");
  });

  it("joelho direito 12° para dentro: moderado, para dentro", () => {
    const px = frentePx();
    px[26] = { x: 440 + 400 * tan(6), y: 1400 };
    const m = achar(medirLeitura({ ...completa(), frente: leitura(px) }), "joelho_direito");
    expect(m.valor).toBeCloseTo(12, 1);
    expect(m.faixa).toBe("moderado");
    expect(m.direcao).toBe("dentro");
    expect(m.lado).toBe("direito");
  });

  it("joelho esquerdo para fora", () => {
    const px = frentePx();
    px[25] = { x: 560 + 400 * tan(4), y: 1400 };
    const m = achar(medirLeitura({ frente: leitura(px) }), "joelho_esquerdo");
    expect(m.valor).toBeCloseTo(8, 1);
    expect(m.faixa).toBe("leve");
    expect(m.direcao).toBe("fora");
  });

  it("cabeça 30° à frente no perfil direito: moderado, lado direito", () => {
    const m = achar(medirLeitura({ ...completa(), perfil_direito: leitura(perfilDireitoPx(30)) }), "cabeca_frente_direito");
    expect(m.valor).toBeCloseTo(30, 1);
    expect(m.faixa).toBe("moderado");
    expect(m.lado).toBe("direito");
  });

  it("cabeça à frente também no perfil esquerdo, espelhado", () => {
    const m = achar(medirLeitura({ perfil_esquerdo: leitura(perfilEsquerdoPx(20)) }), "cabeca_frente_esquerdo");
    expect(m.valor).toBeCloseTo(20, 1);
    expect(m.faixa).toBe("leve");
  });

  it("ombro à frente da linha quadril–tornozelo, em % do tronco", () => {
    const px = perfilDireitoPx();
    px[12] = { x: 500 + 0.12 * 550, y: 450 };
    const m = achar(medirLeitura({ perfil_direito: leitura(px) }), "ombro_frente_direito");
    expect(m.unidade).toBe("pct_tronco");
    expect(m.valor).toBeCloseTo(12, 1);
    expect(m.faixa).toBe("moderado");
  });

  it("joelho estendido demais (atrás da linha) conta; joelho dobrado para a frente, não", () => {
    const atras = perfilDireitoPx();
    atras[26] = { x: 500 - 400 * tan(4), y: 1400 };
    expect(achar(medirLeitura({ perfil_direito: leitura(atras) }), "hiperextensao_joelho_direito").faixa).toBe("leve");
    const frente = perfilDireitoPx();
    frente[26] = { x: 500 + 400 * tan(8), y: 1400 };
    const m = achar(medirLeitura({ perfil_direito: leitura(frente) }), "hiperextensao_joelho_direito");
    expect(m.valor).toBe(0);
    expect(m.faixa).toBeNull();
  });

  it("ponto pouco visível: a medida fica não medida, com o motivo, e nunca zero", () => {
    const px = frentePx();
    px[28] = { ...px[28], v: 0.5 };
    const medidas = medirLeitura({ ...completa(), frente: leitura(px) });
    const joelho = achar(medidas, "joelho_direito");
    expect(joelho.situacao).toBe("nao_medida");
    expect(joelho.valor).toBeNull();
    expect(joelho.faixa).toBeNull();
    expect(joelho.motivo).toBe("o tornozelo direito ficou pouco visível na foto de frente");
    expect(achar(medidas, "desnivel_quadril").situacao).toBe("medida");
  });

  it("orelhas pouco visíveis: a inclinação da cabeça usa os olhos", () => {
    const px = frentePx();
    px[7] = { ...px[7], v: 0.2 };
    px[8] = { ...px[8], v: 0.2 };
    px[2] = { x: 520, y: 280 + 40 * tan(8) };
    const m = achar(medirLeitura({ frente: leitura(px) }), "inclinacao_cabeca");
    expect(m.situacao).toBe("medida");
    expect(m.valor).toBeCloseTo(8, 1);
    expect(m.lado).toBe("esquerdo");
  });

  it("frente e costas divergentes em mais de 3°: conferir, e não achado", () => {
    const m = achar(
      medirLeitura({ frente: leitura(ombroEsquerdoMaisBaixo(2)), costas: leitura(espelhar(ombroEsquerdoMaisBaixo(6))) }),
      "desnivel_ombros",
    );
    expect(m.situacao).toBe("conferir");
    expect(m.faixa).toBeNull();
    expect(m.motivo).toMatch(/frente \(2°\) e costas \(6°\)/);
  });

  it("frente e costas próximas: a média", () => {
    const m = achar(
      medirLeitura({ frente: leitura(ombroEsquerdoMaisBaixo(3)), costas: leitura(espelhar(ombroEsquerdoMaisBaixo(5))) }),
      "desnivel_ombros",
    );
    expect(m.situacao).toBe("medida");
    expect(m.valor).toBeCloseTo(4, 1);
    expect(m.faixa).toBe("moderado");
  });

  it("vista que falta: não medida, com o motivo", () => {
    const medidas = medirLeitura({ frente: leitura(frentePx()) });
    expect(achar(medidas, "cabeca_frente_direito")).toMatchObject({ situacao: "nao_medida", motivo: "a foto de perfil direito não foi tirada" });
    expect(achar(medidas, "desnivel_ombros").situacao).toBe("medida");
  });

  it("corrige a proporção da imagem: o ângulo é o mesmo em qualquer formato", () => {
    // Os pontos normalizados de uma imagem 3:4. Sem a correção, o ângulo sairia pela metade.
    const px = ombroEsquerdoMaisBaixo(5);
    const m = achar(medirLeitura({ frente: leitura(px, 1500, 2000) }), "desnivel_ombros");
    expect(m.valor).toBeCloseTo(5, 1);
  });
});

describe("achados e textos", () => {
  const m = (parcial: Partial<Medida> & Pick<Medida, "chave">): Medida => ({
    situacao: "medida",
    valor: 0,
    unidade: "graus",
    faixa: null,
    lado: null,
    ...parcial,
  });

  it("os textos dos exemplos da especificação", () => {
    const cabeca = m({ chave: "cabeca_frente_direito", valor: 22, faixa: "leve", lado: "direito" });
    expect(textoEquipe(cabeca)).toBe("Anteriorização da cabeça, 22° (leve), lado direito");
    expect(textoAluno(cabeca)).toBe(
      "Sua cabeça fica um pouco à frente da linha dos ombros. Vamos trabalhar o fortalecimento do pescoço e das costas.",
    );
    const ombro = m({ chave: "desnivel_ombros", valor: 5, faixa: "moderado", lado: "esquerdo" });
    expect(textoEquipe(ombro)).toBe("Ombro esquerdo 5° mais baixo (moderado)");
    expect(textoAluno(ombro)).toBe("Um dos seus ombros fica um pouco mais baixo que o outro. É comum, e o treino ajuda a equilibrar.");
    const joelho = m({ chave: "joelho_direito", valor: 11.3, faixa: "moderado", lado: "direito", direcao: "dentro" });
    expect(textoEquipe(joelho)).toBe("Valgo de joelho direito, 11° (moderado)");
    expect(textoAluno(joelho)).toBe("Seu joelho direito tende a ir para dentro. Vamos cuidar disso nos exercícios de perna.");
  });

  it("o desvio em % do tronco sai com %", () => {
    expect(textoEquipe(m({ chave: "desvio_tronco", valor: 7.4, unidade: "pct_tronco", faixa: "moderado", lado: "direito" }))).toBe(
      "Desvio lateral do tronco para a direita, 7% do tronco (moderado)",
    );
  });

  it("só vira achado o que foi medido e passou da faixa leve", () => {
    const achados = achadosDaLeitura([
      m({ chave: "desnivel_ombros", valor: 5, faixa: "moderado", lado: "esquerdo" }),
      m({ chave: "desnivel_quadril", valor: 1, faixa: null }),
      m({ chave: "desvio_tronco", situacao: "conferir", valor: 5, unidade: "pct_tronco", motivo: "x" }),
      m({ chave: "joelho_direito", situacao: "nao_medida", valor: null, motivo: "x" }),
    ]);
    expect(achados).toHaveLength(1);
    expect(achados[0]).toMatchObject({ chave: "desnivel_ombros", faixa: "moderado", textoEquipe: "Ombro esquerdo 5° mais baixo (moderado)" });
  });
});

describe("compararLeituras", () => {
  const med = (chave: Medida["chave"], valor: number | null, faixa: Medida["faixa"] = null, situacao: Medida["situacao"] = "medida"): Medida => ({
    chave,
    situacao,
    valor,
    unidade: chave === "desvio_tronco" ? "pct_tronco" : "graus",
    faixa,
    lado: "direito",
  });

  it("até 2 de diferença é igual", () => {
    const [c] = compararLeituras([med("cabeca_frente_direito", 22, "leve")], [med("cabeca_frente_direito", 21, "leve")]);
    expect(c.situacao).toBe("igual");
    expect(c.textoAluno).toMatch(/igual/);
  });

  it("melhorou, com o valor", () => {
    const [c] = compararLeituras([med("cabeca_frente_direito", 22, "leve")], [med("cabeca_frente_direito", 16, "leve")]);
    expect(c).toMatchObject({ situacao: "melhorou", diferenca: 6 });
    expect(c.textoAluno).toBe("A cabeça voltou 6°. Continue assim: o treino está fazendo efeito.");
  });

  it("piorou aparece para a equipe, sem texto para o aluno", () => {
    const [c] = compararLeituras([med("desvio_tronco", 4, "leve")], [med("desvio_tronco", 8, "moderado")]);
    expect(c.situacao).toBe("piorou");
    expect(c.textoAluno).toBeNull();
    expect(c.textoEquipe).toMatch(/piorou 4% .*conversa/);
  });

  it("trocou de lado: a equipe vê \"mudou de lado\", e o aluno nunca vê \"igual\"", () => {
    const antes = { ...med("desnivel_ombros", 4, "leve"), lado: "esquerdo" as const };
    const depois = { ...med("desnivel_ombros", 4, "leve"), lado: "direito" as const };
    const [c] = compararLeituras([antes], [depois]);
    expect(c.situacao).toBe("mudou_lado");
    expect(c.mudouDeLado).toBe(true);
    expect(c.diferenca).toBe(8); // com sinal: +4 (esquerdo) → −4 (direito)
    expect(c.textoEquipe).toMatch(/mudou de lado.*esquerdo.*direito/);
    expect(c.textoAluno).toBeNull();
  });

  it("o joelho que passou de dentro para fora também mudou de lado", () => {
    const antes = { ...med("joelho_direito", 8, "leve"), direcao: "dentro" as const };
    const depois = { ...med("joelho_direito", 8, "leve"), direcao: "fora" as const };
    const [c] = compararLeituras([antes], [depois]);
    expect(c.situacao).toBe("mudou_lado");
    expect(c.textoAluno).toBeNull();
  });

  it("do mesmo lado, não mudou de lado", () => {
    const [c] = compararLeituras([med("desnivel_ombros", 4, "leve")], [med("desnivel_ombros", 3, "leve")]);
    expect(c.mudouDeLado).toBe(false);
    expect(c.situacao).toBe("igual");
  });

  it("só compara o que foi medido nas duas leituras", () => {
    const r = compararLeituras(
      [med("desnivel_ombros", 5, "moderado"), med("joelho_direito", null, null, "nao_medida")],
      [med("desnivel_ombros", 5, "moderado"), med("joelho_direito", 12, "moderado")],
    );
    expect(r.map((c) => c.chave)).toEqual(["desnivel_ombros"]);
  });
});

describe("checarFoto", () => {
  const checar = (vista: Parameters<typeof checarFoto>[0], ...pxs: Record<number, Px>[]) =>
    checarFoto(vista, pxs.map((p) => leitura(p).pontos), LARGURA, ALTURA);

  it("as quatro vistas certas passam", () => {
    expect(checar("frente", frentePx())).toEqual({ ok: true });
    expect(checar("costas", espelhar(frentePx()))).toEqual({ ok: true });
    expect(checar("perfil_direito", perfilDireitoPx())).toEqual({ ok: true });
    expect(checar("perfil_esquerdo", perfilEsquerdoPx())).toEqual({ ok: true });
  });

  it("uma pessoa só", () => {
    expect(checar("frente")).toMatchObject({ ok: false, motivo: expect.stringMatching(/Ninguém apareceu/) });
    expect(checar("frente", frentePx(), frentePx())).toMatchObject({ ok: false, motivo: expect.stringMatching(/mais de uma pessoa/) });
  });

  it("o corpo inteiro no quadro", () => {
    const pes = frentePx();
    pes[29] = { ...pes[29], y: 1990 };
    expect(checar("frente", pes)).toMatchObject({ ok: false, motivo: "Os pés ficaram fora da foto. Afaste um pouco e tire de novo." });
    const escondido = frentePx();
    escondido[30] = { ...escondido[30], v: 0.4 };
    expect(checar("frente", escondido)).toMatchObject({ ok: false, motivo: expect.stringMatching(/pés ficaram fora/) });
    const cabeca = frentePx();
    cabeca[2] = { ...cabeca[2], y: 10 };
    expect(checar("frente", cabeca)).toMatchObject({ ok: false, motivo: expect.stringMatching(/cabeça ficou fora/) });
  });

  it("a vista certa", () => {
    expect(checar("frente", espelhar(frentePx()))).toMatchObject({ ok: false, motivo: expect.stringMatching(/foto de costas/) });
    expect(checar("costas", frentePx())).toMatchObject({ ok: false, motivo: expect.stringMatching(/foto de frente/) });
    expect(checar("perfil_direito", frentePx())).toMatchObject({ ok: false, motivo: expect.stringMatching(/um ombro tampa o outro/) });
    expect(checar("frente", perfilDireitoPx())).toMatchObject({ ok: false, motivo: expect.stringMatching(/de perfil/) });
    expect(checar("perfil_direito", perfilEsquerdoPx())).toMatchObject({ ok: false, motivo: expect.stringMatching(/lado direito/) });
  });

  it("um ponto usado pouco visível", () => {
    const px = frentePx();
    px[25] = { ...px[25], v: 0.5 };
    expect(checar("frente", px)).toMatchObject({ ok: false, motivo: "O joelho esquerdo ficou escondido. Ajuste a roupa ou a posição e tire de novo." });
  });
});

describe("regiaoDoRosto", () => {
  it("cobre nariz, olhos, boca e orelhas, com folga, sem descer até os ombros", () => {
    const l = leitura(frentePx());
    const r = regiaoDoRosto(l)!;
    for (const i of [0, 2, 5, 7, 8, 9, 10]) {
      const p = frentePx()[i];
      expect(p.x).toBeGreaterThan(r.x);
      expect(p.x).toBeLessThan(r.x + r.largura);
      expect(p.y).toBeGreaterThan(r.y);
      expect(p.y).toBeLessThan(r.y + r.altura);
    }
    expect(r.y).toBeLessThan(280 - 40);
    expect(r.y + r.altura).toBeLessThan(450);
  });

  it("fica dentro da imagem", () => {
    const px = frentePx();
    for (const i of [0, 2, 5, 7, 8, 9, 10]) px[i] = { ...px[i], y: px[i].y - 250 };
    const r = regiaoDoRosto(leitura(px))!;
    expect(r.y).toBe(0);
    expect(r.x).toBeGreaterThanOrEqual(0);
    expect(r.x + r.largura).toBeLessThanOrEqual(LARGURA);
  });
});

describe("medirSilhueta (fase 1b, só para calibrar)", () => {
  // Máscara de 100 × 200 (a imagem é 1000 × 2000): um bloco de 20 colunas, da
  // linha 20 (o alto da cabeça, y = 200 px) até o fim dos pés.
  const mascara = () => {
    const dados = new Float32Array(100 * 200);
    for (let y = 20; y < 190; y++) for (let x = 40; x < 60; x++) dados[y * 100 + x] = 0.9;
    return { largura: 100, altura: 200, dados };
  };

  it("mede a largura em px e em cm, pela altura do aluno", () => {
    const s = medirSilhueta("frente", leitura(frentePx()), mascara(), 168)!;
    expect(s.alturaPx).toBe(1680);
    expect(s.pxPorCm).toBe(10);
    expect(s.locais.cintura).toEqual({ px: 200, cm: 20 });
    expect(s.locais.quadril).toEqual({ px: 200, cm: 20 });
    expect(s.locais.pescoco).toEqual({ px: 200, cm: 20 });
    expect(s.locais.coxa).toEqual({ px: 200, cm: 20 });
    // O braço fica fora do bloco: sem silhueta ali, sem número.
    expect(s.locais.braco).toBeUndefined();
  });

  it("sem altura, só pixels", () => {
    const s = medirSilhueta("frente", leitura(frentePx()), mascara(), null)!;
    expect(s.pxPorCm).toBeNull();
    expect(s.locais.cintura).toEqual({ px: 200, cm: null });
  });

  it("máscara vazia: nada", () => {
    expect(medirSilhueta("frente", leitura(frentePx()), { largura: 10, altura: 20, dados: new Float32Array(200) }, 170)).toBeNull();
  });
});
