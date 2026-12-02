/**
 * Leitura Postural ARKE (especificação de 25/11/2026): a regra pura.
 *
 * Entram os 33 pontos normalizados que o MediaPipe Pose Landmarker devolve
 * para cada foto (x e y de 0 a 1, com a visibilidade de cada ponto) e o
 * tamanho da imagem, para corrigir a proporção. Saem medidas em graus ou em
 * porcentagem da altura do tronco, já classificadas pelas faixas da versão da
 * regra. Só ângulos 2D no plano da foto: a profundidade do modelo não é
 * métrica.
 *
 * Os lados são sempre os do aluno, tirados dos pontos anatômicos, e nunca da
 * posição na imagem: na foto de frente o lado esquerdo do aluno aparece à
 * direita, e nas costas, à esquerda.
 *
 * Resultado é triagem: o professor confere, e nenhum texto diz diagnóstico.
 */

/** A versão da regra gravada em cada leitura. Mudou uma faixa, muda a versão. */
export const VERSAO_REGRA = "1";
/** Abaixo disto, o ponto não serve para medir: a medida fica "não medida". */
export const VISIBILIDADE_MINIMA = 0.7;
/** Frente e costas medem as mesmas coisas; acima disto de diferença, "conferir". */
export const DIVERGENCIA_MAXIMA = 3;

export type Vista = "frente" | "costas" | "perfil_direito" | "perfil_esquerdo";
export const VISTAS: readonly Vista[] = ["frente", "costas", "perfil_direito", "perfil_esquerdo"];
export const ROTULO_VISTA: Record<Vista, string> = {
  frente: "de frente",
  costas: "de costas",
  perfil_direito: "de perfil direito",
  perfil_esquerdo: "de perfil esquerdo",
};

export type Ponto = { x: number; y: number; z?: number; visibility?: number };
export type LeituraVista = { pontos: Ponto[]; largura: number; altura: number };
export type Lado = "direito" | "esquerdo";
export type Faixa = "leve" | "moderado" | "acentuado";

export type TipoMedida =
  | "desnivel_ombros"
  | "desnivel_quadril"
  | "inclinacao_cabeca"
  | "desvio_tronco"
  | "alinhamento_joelho"
  | "cabeca_frente"
  | "ombro_frente"
  | "hiperextensao_joelho";

export type ChaveMedida =
  | "desnivel_ombros"
  | "desnivel_quadril"
  | "inclinacao_cabeca"
  | "desvio_tronco"
  | "joelho_direito"
  | "joelho_esquerdo"
  | "cabeca_frente_direito"
  | "cabeca_frente_esquerdo"
  | "ombro_frente_direito"
  | "ombro_frente_esquerdo"
  | "hiperextensao_joelho_direito"
  | "hiperextensao_joelho_esquerdo";

export const CHAVES_MEDIDA: readonly ChaveMedida[] = [
  "desnivel_ombros",
  "desnivel_quadril",
  "inclinacao_cabeca",
  "desvio_tronco",
  "joelho_direito",
  "joelho_esquerdo",
  "cabeca_frente_direito",
  "cabeca_frente_esquerdo",
  "ombro_frente_direito",
  "ombro_frente_esquerdo",
  "hiperextensao_joelho_direito",
  "hiperextensao_joelho_esquerdo",
];

export const TIPO_DA_CHAVE: Record<ChaveMedida, TipoMedida> = {
  desnivel_ombros: "desnivel_ombros",
  desnivel_quadril: "desnivel_quadril",
  inclinacao_cabeca: "inclinacao_cabeca",
  desvio_tronco: "desvio_tronco",
  joelho_direito: "alinhamento_joelho",
  joelho_esquerdo: "alinhamento_joelho",
  cabeca_frente_direito: "cabeca_frente",
  cabeca_frente_esquerdo: "cabeca_frente",
  ombro_frente_direito: "ombro_frente",
  ombro_frente_esquerdo: "ombro_frente",
  hiperextensao_joelho_direito: "hiperextensao_joelho",
  hiperextensao_joelho_esquerdo: "hiperextensao_joelho",
};

export type Unidade = "graus" | "pct_tronco";
export const UNIDADE_DO_TIPO: Record<TipoMedida, Unidade> = {
  desnivel_ombros: "graus",
  desnivel_quadril: "graus",
  inclinacao_cabeca: "graus",
  desvio_tronco: "pct_tronco",
  alinhamento_joelho: "graus",
  cabeca_frente: "graus",
  ombro_frente: "pct_tronco",
  hiperextensao_joelho: "graus",
};

export type Medida = {
  chave: ChaveMedida;
  situacao: "medida" | "nao_medida" | "conferir";
  /** O módulo, em graus ou % do tronco; nulo quando não medida. */
  valor: number | null;
  unidade: Unidade;
  /** Nula: dentro do esperado, não medida ou conferir. */
  faixa: Faixa | null;
  /** O lado mais baixo, o lado para onde vai o desvio, ou o lado da vista. */
  lado: Lado | null;
  direcao?: "dentro" | "fora";
  motivo?: string;
  /** Frente e costas: o valor de cada uma, com sinal (positivo = lado esquerdo). */
  porVista?: Partial<Record<Vista, number>>;
};

/**
 * As faixas por versão da regra: o começo do leve, do moderado e do
 * acentuado. Abaixo do leve, dentro do esperado. Valores iniciais da
 * especificação, para a equipe técnica calibrar com os primeiros casos.
 */
export const FAIXAS: Record<string, Record<TipoMedida, readonly [number, number, number | null]>> = {
  "1": {
    desnivel_ombros: [2, 4, 7],
    desnivel_quadril: [2, 4, 7],
    inclinacao_cabeca: [3, 6, 10],
    desvio_tronco: [3, 6, 10],
    alinhamento_joelho: [5, 10, 15],
    cabeca_frente: [15, 25, 35],
    ombro_frente: [5, 10, 15],
    hiperextensao_joelho: [5, 10, null],
  },
};

export function classificar(tipo: TipoMedida, valor: number, versao: string = VERSAO_REGRA): Faixa | null {
  const tabela = FAIXAS[versao];
  if (!tabela) throw new Error(`Faixas da versão ${versao} da regra não existem.`);
  const [leve, moderado, acentuado] = tabela[tipo];
  if (valor < leve) return null;
  if (valor < moderado) return "leve";
  if (acentuado == null || valor < acentuado) return "moderado";
  return "acentuado";
}

// ── Os pontos do BlazePose ──────────────────────────────────────────────────
export const PONTO = {
  nariz: 0,
  olhoE: 2,
  olhoD: 5,
  orelhaE: 7,
  orelhaD: 8,
  bocaE: 9,
  bocaD: 10,
  ombroE: 11,
  ombroD: 12,
  cotoveloE: 13,
  cotoveloD: 14,
  punhoE: 15,
  punhoD: 16,
  quadrilE: 23,
  quadrilD: 24,
  joelhoE: 25,
  joelhoD: 26,
  tornozeloE: 27,
  tornozeloD: 28,
  calcanharE: 29,
  calcanharD: 30,
  peE: 31,
  peD: 32,
} as const;

const NOME_PONTO: Record<number, string> = {
  0: "o nariz",
  2: "o olho esquerdo",
  5: "o olho direito",
  7: "a orelha esquerda",
  8: "a orelha direita",
  11: "o ombro esquerdo",
  12: "o ombro direito",
  13: "o cotovelo esquerdo",
  14: "o cotovelo direito",
  23: "o quadril esquerdo",
  24: "o quadril direito",
  25: "o joelho esquerdo",
  26: "o joelho direito",
  27: "o tornozelo esquerdo",
  28: "o tornozelo direito",
  29: "o calcanhar esquerdo",
  30: "o calcanhar direito",
};

type Xy = { x: number; y: number };

const px = (l: LeituraVista, i: number): Xy => ({ x: l.pontos[i].x * l.largura, y: l.pontos[i].y * l.altura });
const visibilidade = (p: Ponto | undefined) => (p ? (p.visibility ?? 1) : 0);
const graus = (rad: number) => (rad * 180) / Math.PI;
const arred = (v: number) => Math.round(v * 10) / 10;
const meio = (a: Xy, b: Xy): Xy => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

/** O primeiro ponto pouco visível da lista, ou nulo. */
function pontoInvisivel(l: LeituraVista, indices: number[]): number | null {
  for (const i of indices) if (visibilidade(l.pontos[i]) < VISIBILIDADE_MINIMA) return i;
  return null;
}

/** Ângulo da linha a–b com a horizontal, de 0 a 90. */
function anguloComHorizontal(a: Xy, b: Xy): number {
  return graus(Math.atan2(Math.abs(b.y - a.y), Math.abs(b.x - a.x)));
}

/** Ângulo no vértice v entre v→a e v→b, de 0 a 180. */
function anguloNoVertice(a: Xy, v: Xy, b: Xy): number {
  const ux = a.x - v.x;
  const uy = a.y - v.y;
  const wx = b.x - v.x;
  const wy = b.y - v.y;
  const cos = (ux * wx + uy * wy) / (Math.hypot(ux, uy) * Math.hypot(wx, wy));
  return graus(Math.acos(Math.min(1, Math.max(-1, cos))));
}

/** O x da reta a–b na altura y (a reta é quase vertical: quadril–tornozelo). */
function xNaAltura(a: Xy, b: Xy, y: number): number {
  if (b.y === a.y) return a.x;
  return a.x + ((b.x - a.x) * (y - a.y)) / (b.y - a.y);
}

type Parcial = { ok: number; direcao?: "dentro" | "fora" } | { motivo: string };

function motivoInvisivel(i: number, vista: Vista): string {
  return `${NOME_PONTO[i] ?? "um ponto"} ficou pouco visível na foto ${ROTULO_VISTA[vista]}`;
}

function exigir(l: LeituraVista, vista: Vista, indices: number[]): { motivo: string } | null {
  const i = pontoInvisivel(l, indices);
  return i == null ? null : { motivo: motivoInvisivel(i, vista) };
}

// ── Frente e costas ─────────────────────────────────────────────────────────

/** Desnível entre dois pontos pares, com sinal: positivo quando o esquerdo está mais baixo. */
function desnivel(l: LeituraVista, vista: Vista, iE: number, iD: number): Parcial {
  const falta = exigir(l, vista, [iE, iD]);
  if (falta) return falta;
  const e = px(l, iE);
  const d = px(l, iD);
  const valor = anguloComHorizontal(e, d);
  return { ok: e.y > d.y ? valor : e.y < d.y ? -valor : 0 };
}

function inclinacaoCabeca(l: LeituraVista, vista: Vista): Parcial {
  if (pontoInvisivel(l, [PONTO.orelhaE, PONTO.orelhaD]) == null) return desnivel(l, vista, PONTO.orelhaE, PONTO.orelhaD);
  return desnivel(l, vista, PONTO.olhoE, PONTO.olhoD);
}

/** Meio dos ombros fora do meio do quadril, em % do tronco; positivo = para a esquerda do aluno. */
function desvioTronco(l: LeituraVista, vista: Vista): Parcial {
  const falta = exigir(l, vista, [PONTO.ombroE, PONTO.ombroD, PONTO.quadrilE, PONTO.quadrilD]);
  if (falta) return falta;
  const oE = px(l, PONTO.ombroE);
  const oD = px(l, PONTO.ombroD);
  const ombros = meio(oE, oD);
  const quadril = meio(px(l, PONTO.quadrilE), px(l, PONTO.quadrilD));
  const tronco = Math.abs(quadril.y - ombros.y);
  if (tronco === 0) return { motivo: `o tronco não ficou claro na foto ${ROTULO_VISTA[vista]}` };
  const dx = ombros.x - quadril.x;
  const valor = (Math.abs(dx) / tronco) * 100;
  // O lado esquerdo do aluno fica do lado do ombro esquerdo na imagem, na frente e nas costas.
  const paraEsquerda = Math.sign(dx) === Math.sign(oE.x - oD.x);
  return { ok: dx === 0 ? 0 : paraEsquerda ? valor : -valor };
}

/** Desvio do ângulo quadril–joelho–tornozelo em relação a 180°, para dentro ou para fora. */
function alinhamentoJoelho(l: LeituraVista, lado: Lado): Parcial {
  const [iQ, iJ, iT, iOutroQ] =
    lado === "direito"
      ? [PONTO.quadrilD, PONTO.joelhoD, PONTO.tornozeloD, PONTO.quadrilE]
      : [PONTO.quadrilE, PONTO.joelhoE, PONTO.tornozeloE, PONTO.quadrilD];
  const falta = exigir(l, "frente", [iQ, iJ, iT, iOutroQ]);
  if (falta) return falta;
  const q = px(l, iQ);
  const j = px(l, iJ);
  const t = px(l, iT);
  const desvio = 180 - anguloNoVertice(q, j, t);
  const medial = Math.sign(px(l, iOutroQ).x - q.x);
  const fora = j.x - xNaAltura(q, t, j.y);
  return { ok: desvio, direcao: fora * medial > 0 ? "dentro" : "fora" };
}

// ── Perfil ──────────────────────────────────────────────────────────────────

const pontosDoPerfil = (lado: Lado) =>
  lado === "direito"
    ? { orelha: PONTO.orelhaD, ombro: PONTO.ombroD, quadril: PONTO.quadrilD, joelho: PONTO.joelhoD, tornozelo: PONTO.tornozeloD }
    : { orelha: PONTO.orelhaE, ombro: PONTO.ombroE, quadril: PONTO.quadrilE, joelho: PONTO.joelhoE, tornozelo: PONTO.tornozeloE };

/** Para onde o rosto aponta na imagem: +1 para a direita, -1 para a esquerda. */
function frenteDoPerfil(l: LeituraVista, orelha: number): number {
  return Math.sign(px(l, PONTO.nariz).x - px(l, orelha).x) || 1;
}

function cabecaFrente(l: LeituraVista, lado: Lado, vista: Vista): Parcial {
  const p = pontosDoPerfil(lado);
  const falta = exigir(l, vista, [PONTO.nariz, p.orelha, p.ombro]);
  if (falta) return falta;
  const orelha = px(l, p.orelha);
  const ombro = px(l, p.ombro);
  const frente = frenteDoPerfil(l, p.orelha);
  const angulo = graus(Math.atan2(Math.abs(orelha.x - ombro.x), Math.abs(ombro.y - orelha.y)));
  return { ok: (orelha.x - ombro.x) * frente > 0 ? angulo : 0 };
}

function ombroFrente(l: LeituraVista, lado: Lado, vista: Vista): Parcial {
  const p = pontosDoPerfil(lado);
  const falta = exigir(l, vista, [PONTO.nariz, p.orelha, p.ombro, p.quadril, p.tornozelo]);
  if (falta) return falta;
  const ombro = px(l, p.ombro);
  const quadril = px(l, p.quadril);
  const tornozelo = px(l, p.tornozelo);
  const tronco = Math.abs(quadril.y - ombro.y);
  if (tronco === 0) return { motivo: `o tronco não ficou claro na foto ${ROTULO_VISTA[vista]}` };
  const aFrente = (ombro.x - xNaAltura(quadril, tornozelo, ombro.y)) * frenteDoPerfil(l, p.orelha);
  return { ok: (Math.max(0, aFrente) / tronco) * 100 };
}

function hiperextensaoJoelho(l: LeituraVista, lado: Lado, vista: Vista): Parcial {
  const p = pontosDoPerfil(lado);
  const falta = exigir(l, vista, [PONTO.nariz, p.orelha, p.quadril, p.joelho, p.tornozelo]);
  if (falta) return falta;
  const q = px(l, p.quadril);
  const j = px(l, p.joelho);
  const t = px(l, p.tornozelo);
  const desvio = 180 - anguloNoVertice(q, j, t);
  const aFrente = (j.x - xNaAltura(q, t, j.y)) * frenteDoPerfil(l, p.orelha);
  // Joelho atrás da linha quadril–tornozelo: estendido além de 180°. À frente, é só dobrado.
  return { ok: aFrente < 0 ? desvio : 0 };
}

// ── A montagem ──────────────────────────────────────────────────────────────

function semVista(vista: Vista): { motivo: string } {
  return { motivo: `a foto ${ROTULO_VISTA[vista]} não foi tirada` };
}

function naoMedida(chave: ChaveMedida, motivo: string, lado: Lado | null = null): Medida {
  return { chave, situacao: "nao_medida", valor: null, unidade: UNIDADE_DO_TIPO[TIPO_DA_CHAVE[chave]], faixa: null, lado, motivo };
}

function medida(chave: ChaveMedida, valor: number, lado: Lado | null, versao: string, extra: Partial<Medida> = {}): Medida {
  const tipo = TIPO_DA_CHAVE[chave];
  const v = arred(Math.abs(valor));
  return { chave, situacao: "medida", valor: v, unidade: UNIDADE_DO_TIPO[tipo], faixa: classificar(tipo, v, versao), lado, ...extra };
}

const ladoDoSinal = (v: number): Lado | null => (v > 0 ? "esquerdo" : v < 0 ? "direito" : null);

/** Frente e costas medem a mesma coisa: média quando concordam, "conferir" quando divergem. */
function frenteECostas(
  chave: ChaveMedida,
  vistas: Partial<Record<Vista, LeituraVista>>,
  medir: (l: LeituraVista, vista: Vista) => Parcial,
  versao: string,
): Medida {
  const partes: [Vista, Parcial][] = (["frente", "costas"] as const).map((v) => [v, vistas[v] ? medir(vistas[v]!, v) : semVista(v)]);
  const ok = partes.filter((p): p is [Vista, { ok: number }] => "ok" in p[1]);
  if (ok.length === 0) return naoMedida(chave, (partes[0][1] as { motivo: string }).motivo);
  const porVista = Object.fromEntries(ok.map(([v, p]) => [v, arred(p.ok)])) as Partial<Record<Vista, number>>;
  if (ok.length === 2 && Math.abs(ok[0][1].ok - ok[1][1].ok) > DIVERGENCIA_MAXIMA) {
    const unidade = UNIDADE_DO_TIPO[TIPO_DA_CHAVE[chave]] === "graus" ? "°" : "%";
    const fmt = (v: number) => `${Math.round(Math.abs(v))}${unidade}`;
    return {
      chave,
      situacao: "conferir",
      valor: arred(Math.abs((ok[0][1].ok + ok[1][1].ok) / 2)),
      unidade: UNIDADE_DO_TIPO[TIPO_DA_CHAVE[chave]],
      faixa: null,
      lado: null,
      porVista,
      motivo: `frente (${fmt(ok[0][1].ok)}) e costas (${fmt(ok[1][1].ok)}) divergem: confira as duas fotos`,
    };
  }
  const media = ok.reduce((s, [, p]) => s + p.ok, 0) / ok.length;
  return medida(chave, media, ladoDoSinal(media), versao, { porVista });
}

function deUmaVista(chave: ChaveMedida, vista: Vista, l: LeituraVista | undefined, medir: (l: LeituraVista) => Parcial, lado: Lado | null, versao: string): Medida {
  const r = l ? medir(l) : semVista(vista);
  if ("motivo" in r) return naoMedida(chave, r.motivo, lado);
  return medida(chave, r.ok, lado, versao, r.direcao ? { direcao: r.direcao } : {});
}

/** Todas as medidas da leitura, na ordem de `CHAVES_MEDIDA`. */
export function medirLeitura(vistas: Partial<Record<Vista, LeituraVista>>, versao: string = VERSAO_REGRA): Medida[] {
  if (!FAIXAS[versao]) throw new Error(`Faixas da versão ${versao} da regra não existem.`);
  const frente = vistas.frente;
  const inclinacao = deUmaVista("inclinacao_cabeca", "frente", frente, (l) => inclinacaoCabeca(l, "frente"), null, versao);
  if (inclinacao.situacao === "medida") {
    const r = inclinacaoCabeca(frente!, "frente") as { ok: number };
    inclinacao.lado = ladoDoSinal(r.ok);
  }
  return [
    frenteECostas("desnivel_ombros", vistas, (l, v) => desnivel(l, v, PONTO.ombroE, PONTO.ombroD), versao),
    frenteECostas("desnivel_quadril", vistas, (l, v) => desnivel(l, v, PONTO.quadrilE, PONTO.quadrilD), versao),
    inclinacao,
    frenteECostas("desvio_tronco", vistas, desvioTronco, versao),
    deUmaVista("joelho_direito", "frente", frente, (l) => alinhamentoJoelho(l, "direito"), "direito", versao),
    deUmaVista("joelho_esquerdo", "frente", frente, (l) => alinhamentoJoelho(l, "esquerdo"), "esquerdo", versao),
    deUmaVista("cabeca_frente_direito", "perfil_direito", vistas.perfil_direito, (l) => cabecaFrente(l, "direito", "perfil_direito"), "direito", versao),
    deUmaVista("cabeca_frente_esquerdo", "perfil_esquerdo", vistas.perfil_esquerdo, (l) => cabecaFrente(l, "esquerdo", "perfil_esquerdo"), "esquerdo", versao),
    deUmaVista("ombro_frente_direito", "perfil_direito", vistas.perfil_direito, (l) => ombroFrente(l, "direito", "perfil_direito"), "direito", versao),
    deUmaVista("ombro_frente_esquerdo", "perfil_esquerdo", vistas.perfil_esquerdo, (l) => ombroFrente(l, "esquerdo", "perfil_esquerdo"), "esquerdo", versao),
    deUmaVista("hiperextensao_joelho_direito", "perfil_direito", vistas.perfil_direito, (l) => hiperextensaoJoelho(l, "direito", "perfil_direito"), "direito", versao),
    deUmaVista("hiperextensao_joelho_esquerdo", "perfil_esquerdo", vistas.perfil_esquerdo, (l) => hiperextensaoJoelho(l, "esquerdo", "perfil_esquerdo"), "esquerdo", versao),
  ];
}

// ── Os textos ───────────────────────────────────────────────────────────────

export const ROTULO_MEDIDA: Record<ChaveMedida, string> = {
  desnivel_ombros: "Desnível dos ombros",
  desnivel_quadril: "Desnível do quadril",
  inclinacao_cabeca: "Inclinação da cabeça",
  desvio_tronco: "Desvio lateral do tronco",
  joelho_direito: "Alinhamento do joelho direito",
  joelho_esquerdo: "Alinhamento do joelho esquerdo",
  cabeca_frente_direito: "Cabeça à frente (perfil direito)",
  cabeca_frente_esquerdo: "Cabeça à frente (perfil esquerdo)",
  ombro_frente_direito: "Ombro à frente (perfil direito)",
  ombro_frente_esquerdo: "Ombro à frente (perfil esquerdo)",
  hiperextensao_joelho_direito: "Joelho direito estendido demais",
  hiperextensao_joelho_esquerdo: "Joelho esquerdo estendido demais",
};

export const RODAPE_LEITURA =
  "Triagem feita por foto, conferida pelo seu professor. Não substitui avaliação médica ou fisioterapêutica.";

const sufixo = (u: Unidade) => (u === "graus" ? "°" : "%");
/** O valor como aparece no texto: inteiro, com a unidade. */
export const valorComUnidade = (valor: number, unidade: Unidade) => `${Math.round(valor)}${sufixo(unidade)}`;
const paraO = (lado: Lado | null) => (lado === "esquerdo" ? "para a esquerda" : lado === "direito" ? "para a direita" : "para um dos lados");
const doLado = (lado: Lado | null) => (lado ? ` ${lado}` : "");

/** O texto técnico, para a equipe. */
export function textoEquipe(m: Medida): string {
  const v = valorComUnidade(m.valor ?? 0, m.unidade);
  const f = m.faixa ?? "dentro do esperado";
  switch (TIPO_DA_CHAVE[m.chave]) {
    case "desnivel_ombros":
      return `Ombro${doLado(m.lado)} ${v} mais baixo (${f})`;
    case "desnivel_quadril":
      return `Quadril${doLado(m.lado)} ${v} mais baixo (${f})`;
    case "inclinacao_cabeca":
      return `Inclinação da cabeça ${paraO(m.lado)}, ${v} (${f})`;
    case "desvio_tronco":
      return `Desvio lateral do tronco ${paraO(m.lado)}, ${v} do tronco (${f})`;
    case "alinhamento_joelho":
      return `${m.direcao === "fora" ? "Varo" : "Valgo"} de joelho${doLado(m.lado)}, ${v} (${f})`;
    case "cabeca_frente":
      return `Anteriorização da cabeça, ${v} (${f})${m.lado ? `, lado ${m.lado}` : ""}`;
    case "ombro_frente":
      return `Anteriorização do ombro, ${v} do tronco (${f})${m.lado ? `, lado ${m.lado}` : ""}`;
    case "hiperextensao_joelho":
      return `Hiperextensão de joelho${doLado(m.lado)}, ${v} (${f})`;
  }
}

/**
 * O texto simples, para o aluno: sem diagnóstico, lesão nem problema, e
 * terminando com o que o treino faz por aquilo (`leituraPostural.guarda`).
 */
export function textoAluno(m: Medida): string {
  const joelho = `Seu joelho${doLado(m.lado)}`;
  switch (TIPO_DA_CHAVE[m.chave]) {
    case "desnivel_ombros":
      return "Um dos seus ombros fica um pouco mais baixo que o outro. É comum, e o treino ajuda a equilibrar.";
    case "desnivel_quadril":
      return "Um lado do seu quadril fica um pouco mais baixo que o outro. É comum, e o treino ajuda a equilibrar.";
    case "inclinacao_cabeca":
      return "Sua cabeça tende a inclinar um pouco para um dos lados. Vamos trabalhar a mobilidade e o fortalecimento do pescoço.";
    case "desvio_tronco":
      return "Seu tronco tende a ficar um pouco deslocado para um dos lados. Vamos trabalhar o fortalecimento do abdômen e das costas.";
    case "alinhamento_joelho":
      return `${joelho} tende a ir para ${m.direcao === "fora" ? "fora" : "dentro"}. Vamos cuidar disso nos exercícios de perna.`;
    case "cabeca_frente":
      return "Sua cabeça fica um pouco à frente da linha dos ombros. Vamos trabalhar o fortalecimento do pescoço e das costas.";
    case "ombro_frente":
      return "Seu ombro fica um pouco à frente da linha do corpo. Vamos trabalhar o fortalecimento das costas e a mobilidade do peito.";
    case "hiperextensao_joelho":
      return `${joelho} tende a se esticar além da linha da perna. Vamos trabalhar o controle e o fortalecimento das pernas.`;
  }
}

export type Achado = {
  chave: ChaveMedida;
  valor: number;
  unidade: Unidade;
  faixa: Faixa;
  lado: Lado | null;
  direcao?: "dentro" | "fora";
  textoEquipe: string;
  textoAluno: string;
};

/** O que passou da faixa leve vira achado; dentro do esperado, "conferir" e "não medida", não. */
export function achadosDaLeitura(medidas: Medida[]): Achado[] {
  return medidas
    .filter((m): m is Medida & { valor: number; faixa: Faixa } => m.situacao === "medida" && m.faixa != null && m.valor != null)
    .map((m) => ({
      chave: m.chave,
      valor: m.valor,
      unidade: m.unidade,
      faixa: m.faixa,
      lado: m.lado,
      ...(m.direcao ? { direcao: m.direcao } : {}),
      textoEquipe: textoEquipe(m),
      textoAluno: textoAluno(m),
    }));
}

// ── A comparação ────────────────────────────────────────────────────────────

/** Até isto de diferença (graus ou % do tronco) é ruído de medida: igual. */
export const TOLERANCIA_COMPARACAO = 2;

export type Comparacao = {
  chave: ChaveMedida;
  /**
   * "mudou_lado": o desvio trocou de lado (o ombro mais baixo era o
   * esquerdo e agora é o direito; o joelho ia para dentro e agora vai para
   * fora). Revisão de 26/11: a comparação pelo módulo dizia "igual" de 4°
   * esquerdo a 4° direito.
   */
  situacao: "igual" | "melhorou" | "piorou" | "mudou_lado";
  mudouDeLado: boolean;
  anterior: number;
  atual: number;
  /** Com sinal: de 4 à esquerda a 4 à direita, 8. */
  diferenca: number;
  unidade: Unidade;
  /** Uma das duas leituras tinha achado nesta medida. */
  relevante: boolean;
  textoEquipe: string;
  /** Nulo quando piorou ou mudou de lado: isso a equipe conversa com o aluno. */
  textoAluno: string | null;
};

function melhoraParaOAluno(chave: ChaveMedida, lado: Lado | null, diferenca: string): string {
  const joelho = `O joelho${doLado(lado)}`;
  switch (TIPO_DA_CHAVE[chave]) {
    case "desnivel_ombros":
      return `Os ombros ficaram ${diferenca} mais nivelados`;
    case "desnivel_quadril":
      return `O quadril ficou ${diferenca} mais nivelado`;
    case "inclinacao_cabeca":
      return `A cabeça ficou ${diferenca} mais alinhada`;
    case "desvio_tronco":
      return `O tronco ficou ${diferenca} mais centrado`;
    case "alinhamento_joelho":
    case "hiperextensao_joelho":
      return `${joelho} ficou ${diferenca} mais alinhado`;
    case "cabeca_frente":
      return `A cabeça voltou ${diferenca}`;
    case "ombro_frente":
      return `O ombro voltou ${diferenca}`;
  }
}

/** As medidas em que o lado é o do desvio; nas outras (joelho direito, perfil esquerdo) é o da medida. */
const LADO_DO_DESVIO = new Set<ChaveMedida>(["desnivel_ombros", "desnivel_quadril", "inclinacao_cabeca", "desvio_tronco"]);

/** O lado da medida como sinal (esquerdo ou "para fora" positivo); nulo quando a medida não tem lado. */
function sentido(m: Medida): 1 | -1 | null {
  if (m.direcao) return m.direcao === "fora" ? 1 : -1;
  if (m.lado && LADO_DO_DESVIO.has(m.chave)) return m.lado === "esquerdo" ? 1 : -1;
  return null;
}

const descreverLado = (m: Medida) => (m.direcao ? (m.direcao === "fora" ? "para fora" : "para dentro") : (m.lado ?? ""));

/** Medida por medida, só o que foi medido nas duas leituras, com o lado (o sinal) contando. */
export function compararLeituras(anterior: Medida[], atual: Medida[]): Comparacao[] {
  const antes = new Map(anterior.filter((m) => m.situacao === "medida" && m.valor != null).map((m) => [m.chave, m]));
  const resultado: Comparacao[] = [];
  for (const m of atual) {
    const a = antes.get(m.chave);
    if (!a || m.situacao !== "medida" || m.valor == null || a.valor == null) continue;
    const sa = sentido(a);
    const sm = sentido(m);
    const mudouDeLado = sa != null && sm != null && sa !== sm;
    const delta = Math.round((m.valor - a.valor) * 10) / 10;
    const diferenca = mudouDeLado ? Math.round((m.valor + a.valor) * 10) / 10 : Math.abs(delta);
    const situacao: Comparacao["situacao"] = mudouDeLado
      ? "mudou_lado"
      : diferenca <= TOLERANCIA_COMPARACAO
        ? "igual"
        : delta < 0
          ? "melhorou"
          : "piorou";
    const u = m.unidade;
    const de = mudouDeLado
      ? `${valorComUnidade(a.valor, u)} ${descreverLado(a)} → ${valorComUnidade(m.valor, u)} ${descreverLado(m)}`
      : `${valorComUnidade(a.valor, u)} → ${valorComUnidade(m.valor, u)}`;
    const rotulo = ROTULO_MEDIDA[m.chave];
    resultado.push({
      chave: m.chave,
      situacao,
      mudouDeLado,
      anterior: a.valor,
      atual: m.valor,
      diferenca,
      unidade: u,
      relevante: a.faixa != null || m.faixa != null,
      textoEquipe:
        situacao === "mudou_lado"
          ? `${rotulo}: mudou de lado (${de}). Confira as fotos e converse com o aluno sobre o treino.`
          : situacao === "igual"
            ? `${rotulo}: igual (${de})`
            : situacao === "melhorou"
              ? `${rotulo}: melhorou ${valorComUnidade(diferenca, u)} (${de})`
              : `${rotulo}: piorou ${valorComUnidade(diferenca, u)} (${de}). Vale uma conversa com o aluno sobre o treino e a rotina.`,
      textoAluno:
        situacao === "igual"
          ? `${rotulo}: igual à leitura anterior. Seguimos trabalhando nisso no treino.`
          : situacao === "melhorou"
            ? `${melhoraParaOAluno(m.chave, m.lado, valorComUnidade(diferenca, u))}. Continue assim: o treino está fazendo efeito.`
            : null,
    });
  }
  return resultado;
}

// ── A checagem de cada foto ─────────────────────────────────────────────────

export type ResultadoChecagem = { ok: true } | { ok: false; motivo: string };

/** Largura dos ombros abaixo disto (em fração da altura do tronco): a pessoa está de lado. */
const OMBROS_DE_PERFIL = 0.25;
const MARGEM = 0.02;

const comMaiuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/**
 * Logo depois de cada foto: uma pessoa só, o corpo inteiro com margem, a
 * vista certa e os pontos usados visíveis. O motivo vai para a tela, com o
 * botão de tirar de novo.
 */
export function checarFoto(vista: Vista, pessoas: Ponto[][], largura: number, altura: number): ResultadoChecagem {
  if (pessoas.length === 0) return { ok: false, motivo: "Ninguém apareceu na foto. Enquadre o corpo inteiro e tire de novo." };
  if (pessoas.length > 1) return { ok: false, motivo: "Apareceu mais de uma pessoa na foto. Tire de novo só com o aluno no quadro." };
  const pontos = pessoas[0];
  const l: LeituraVista = { pontos, largura, altura };
  const vis = (i: number) => visibilidade(pontos[i]);
  const perfil = vista === "perfil_direito" || vista === "perfil_esquerdo";
  const lado: Lado = vista === "perfil_esquerdo" ? "esquerdo" : "direito";

  const cabeca = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  if (cabeca.some((i) => pontos[i].y < MARGEM) || (vista !== "costas" && vis(PONTO.nariz) < VISIBILIDADE_MINIMA)) {
    return { ok: false, motivo: "A cabeça ficou fora da foto. Afaste um pouco e tire de novo." };
  }

  const oE = px(l, PONTO.ombroE);
  const oD = px(l, PONTO.ombroD);
  const tronco = Math.abs(meio(px(l, PONTO.quadrilE), px(l, PONTO.quadrilD)).y - meio(oE, oD).y) || 1;
  const deLado = Math.abs(oE.x - oD.x) / tronco < OMBROS_DE_PERFIL;
  if (perfil) {
    if (!deLado) return { ok: false, motivo: "Vire o aluno de lado: na foto de perfil, um ombro tampa o outro." };
    const [esta, outra] = lado === "direito" ? [PONTO.orelhaD, PONTO.orelhaE] : [PONTO.orelhaE, PONTO.orelhaD];
    if (vis(esta) < vis(outra)) return { ok: false, motivo: `Parece o outro perfil. Vire o aluno para mostrar o lado ${lado}.` };
  } else {
    if (deLado) return { ok: false, motivo: `Parece uma foto de perfil. Vire o aluno ${vista === "frente" ? "de frente" : "de costas"} para a câmera.` };
    // De frente, o ombro esquerdo do aluno fica à direita da imagem; de costas, à esquerda.
    const deFrente = oE.x > oD.x;
    if (vista === "frente" && !deFrente) return { ok: false, motivo: "Parece a foto de costas. Vire o aluno de frente para a câmera." };
    if (vista === "costas" && deFrente) return { ok: false, motivo: "Parece a foto de frente. Vire o aluno de costas para a câmera." };
  }

  const calcanhares = perfil ? [lado === "direito" ? PONTO.calcanharD : PONTO.calcanharE] : [PONTO.calcanharE, PONTO.calcanharD];
  if (calcanhares.some((i) => pontos[i].y > 1 - MARGEM || vis(i) < VISIBILIDADE_MINIMA)) {
    return { ok: false, motivo: "Os pés ficaram fora da foto. Afaste um pouco e tire de novo." };
  }

  const p = pontosDoPerfil(lado);
  const usados = perfil
    ? [PONTO.nariz, p.orelha, p.ombro, p.quadril, p.joelho, p.tornozelo]
    : [PONTO.ombroE, PONTO.ombroD, PONTO.quadrilE, PONTO.quadrilD, PONTO.joelhoE, PONTO.joelhoD, PONTO.tornozeloE, PONTO.tornozeloD];
  const escondido = pontoInvisivel(l, usados);
  if (escondido != null) {
    const nome = NOME_PONTO[escondido] ?? "um ponto";
    const ficou = nome.startsWith("a ") ? "ficou escondida" : "ficou escondido";
    return { ok: false, motivo: `${comMaiuscula(nome)} ${ficou}. Ajuste a roupa ou a posição e tire de novo.` };
  }
  return { ok: true };
}

// ── O rosto, para pixelar antes de guardar a foto ───────────────────────────

/**
 * A região do rosto em pixels, pelos pontos do rosto (nariz, olhos, boca e
 * orelhas), com folga para a testa e o queixo, dentro da imagem.
 */
export function regiaoDoRosto(l: LeituraVista): { x: number; y: number; largura: number; altura: number } | null {
  const rosto = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
    .map((i) => l.pontos[i])
    .filter(Boolean)
    .map((p) => ({ x: p.x * l.largura, y: p.y * l.altura }));
  if (rosto.length === 0) return null;
  const xs = rosto.map((p) => p.x);
  const ys = rosto.map((p) => p.y);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const s = Math.max(x1 - x0, y1 - y0, 1);
  const x = Math.max(0, Math.floor(x0 - 0.5 * s));
  const y = Math.max(0, Math.floor(y0 - 0.9 * s));
  const fimX = Math.min(l.largura, Math.ceil(x1 + 0.5 * s));
  const fimY = Math.min(l.altura, Math.ceil(y1 + 0.7 * s));
  return { x, y, largura: fimX - x, altura: fimY - y };
}

// ── A silhueta (fase 1b): larguras e profundidades, para calibrar ────────────

export type Mascara = { largura: number; altura: number; dados: ArrayLike<number> };
export type LocalSilhueta = "pescoco" | "cintura" | "quadril" | "coxa" | "braco";
export type SilhuetaVista = {
  alturaPx: number;
  pxPorCm: number | null;
  locais: Partial<Record<LocalSilhueta, { px: number; cm: number | null }>>;
};

const entre = (a: Xy, b: Xy, t: number): Xy => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });

/**
 * A largura (de frente e de costas) ou a profundidade (de perfil) da máscara
 * do corpo em cada local, em pixels da imagem e, com a altura do aluno, em
 * centímetros. Só números, gravados para a calibração da fase 1b: nada disso
 * aparece como circunferência enquanto o erro não for medido.
 */
export function medirSilhueta(vista: Vista, l: LeituraVista, mascara: Mascara, alturaCm: number | null): SilhuetaVista | null {
  const { largura: mL, altura: mA, dados } = mascara;
  const corpo = (cx: number, cy: number) => (dados[cy * mL + cx] ?? 0) >= 0.5;
  let topo = -1;
  for (let y = 0; y < mA && topo < 0; y++) {
    for (let x = 0; x < mL; x++) {
      if (corpo(x, y)) {
        topo = y;
        break;
      }
    }
  }
  if (topo < 0) return null;

  const escalaX = l.largura / mL;
  const escalaY = l.altura / mA;
  const pes = [PONTO.calcanharE, PONTO.calcanharD, PONTO.peE, PONTO.peD].map((i) => px(l, i).y);
  const alturaPx = Math.round(Math.max(...pes) - topo * escalaY);
  const pxPorCm = alturaCm && alturaCm > 0 && alturaPx > 0 ? alturaPx / alturaCm : null;

  const perfil = vista === "perfil_direito" || vista === "perfil_esquerdo";
  const lado: Lado = vista === "perfil_esquerdo" ? "esquerdo" : "direito";
  const p = pontosDoPerfil(lado);
  const cotovelo = lado === "direito" ? PONTO.cotoveloD : PONTO.cotoveloE;
  const ombros = perfil ? px(l, p.ombro) : meio(px(l, PONTO.ombroE), px(l, PONTO.ombroD));
  const quadril = perfil ? px(l, p.quadril) : meio(px(l, PONTO.quadrilE), px(l, PONTO.quadrilD));
  const boca = meio(px(l, PONTO.bocaE), px(l, PONTO.bocaD));
  const alvos: Record<LocalSilhueta, Xy> = {
    pescoco: { x: ombros.x, y: ombros.y - 0.3 * (ombros.y - boca.y) },
    cintura: entre(ombros, quadril, 0.6),
    quadril,
    coxa: entre(px(l, p.quadril), px(l, p.joelho), 0.3),
    braco: entre(px(l, p.ombro), px(l, cotovelo), 0.4),
  };

  const locais: SilhuetaVista["locais"] = {};
  for (const [local, alvo] of Object.entries(alvos) as [LocalSilhueta, Xy][]) {
    const cx = Math.floor(alvo.x / escalaX);
    const cy = Math.floor(alvo.y / escalaY);
    if (cx < 0 || cy < 0 || cx >= mL || cy >= mA || !corpo(cx, cy)) continue;
    let ini = cx;
    let fim = cx;
    while (ini > 0 && corpo(ini - 1, cy)) ini--;
    while (fim < mL - 1 && corpo(fim + 1, cy)) fim++;
    const larguraPx = Math.round((fim - ini + 1) * escalaX);
    locais[local] = { px: larguraPx, cm: pxPorCm ? Math.round((larguraPx / pxPorCm) * 10) / 10 : null };
  }
  return { alturaPx, pxPorCm: pxPorCm ? Math.round(pxPorCm * 1000) / 1000 : null, locais };
}

// ── A leitura gravada ───────────────────────────────────────────────────────

/** Os pontos guardados: só x, y e a visibilidade, arredondados (a profundidade do modelo não é métrica). */
export const pontosParaGuardar = (l: LeituraVista): LeituraVista => ({
  largura: l.largura,
  altura: l.altura,
  pontos: l.pontos.map((p) => ({
    x: Math.round(p.x * 10000) / 10000,
    y: Math.round(p.y * 10000) / 10000,
    visibility: Math.round((p.visibility ?? 1) * 1000) / 1000,
  })),
});

/** A linha de `leituras_posturais`, com os campos jsonb já tipados. */
export type LeituraGravada = {
  id: string;
  organization_id: string;
  aluno_id: string;
  feita_em: string;
  /** Nulo: a própria pessoa fez, pelo link do Mapa (autoleitura, 01/12/2026). */
  feita_por?: string | null;
  versao_regra: string;
  medidas: Medida[];
  achados: Achado[];
  descartados: (Achado & { motivo?: string | null })[];
  pontos: Partial<Record<Vista, LeituraVista>>;
  observacao: string | null;
  fotos_guardadas: boolean;
  /** A silhueta com a altura, o peso e o sexo (SilhuetaGravada, src/lib/composicaoCorporal.ts): a base da estimativa corporal. */
  silhueta?: unknown;
};

export const COLUNAS_LEITURA_GRAVADA =
  "id, organization_id, aluno_id, feita_em, feita_por, versao_regra, medidas, achados, descartados, pontos, observacao, fotos_guardadas, silhueta";

type LinhaLeitura = Omit<LeituraGravada, "medidas" | "achados" | "descartados" | "pontos"> & {
  medidas: unknown;
  achados: unknown;
  descartados: unknown;
  pontos: unknown;
};

export function deLinha(linha: LinhaLeitura): LeituraGravada {
  const medidas = (linha.medidas as { lista?: Medida[] } | null)?.lista;
  return {
    ...linha,
    medidas: Array.isArray(medidas) ? medidas : [],
    achados: Array.isArray(linha.achados) ? (linha.achados as Achado[]) : [],
    descartados: Array.isArray(linha.descartados) ? (linha.descartados as LeituraGravada["descartados"]) : [],
    pontos: (linha.pontos ?? {}) as LeituraGravada["pontos"],
  };
}

/** O caminho da foto de uma vista no bucket `avaliacao-postural`. */
export const caminhoDaFoto = (l: Pick<LeituraGravada, "organization_id" | "aluno_id" | "id">, vista: Vista) =>
  `${l.organization_id}/${l.aluno_id}/${l.id}/${vista}.jpg`;
