import { VISIBILIDADE_MINIMA, regiaoDoRosto, type LeituraVista } from "@/lib/leituraPostural";

/**
 * O canvas da Leitura Postural: desenhar os pontos e as linhas por cima da
 * foto (ou sozinhos, quando a foto não ficou) e pixelar o rosto antes de a
 * foto sair do aparelho. A regra (que pontos, que região) mora em
 * `leituraPostural.ts`; aqui é só pintura.
 */

/** As linhas do corpo que a revisão e o aluno veem. */
export const LIGACOES_POSE: readonly (readonly [number, number])[] = [
  [7, 8],
  [11, 12],
  [11, 13],
  [13, 15],
  [12, 14],
  [14, 16],
  [11, 23],
  [12, 24],
  [23, 24],
  [23, 25],
  [25, 27],
  [24, 26],
  [26, 28],
  [27, 29],
  [28, 30],
  [29, 31],
  [30, 32],
  [27, 31],
  [28, 32],
];

/** Os pontos desenhados: o rosto fica de fora, menos as orelhas (que medem a cabeça). */
const PONTOS_DESENHADOS = [7, 8, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32];

const corDoTema = (variavel: string, padrao: string) => {
  try {
    const v = getComputedStyle(document.documentElement).getPropertyValue(variavel).trim();
    return v ? `hsl(${v})` : padrao;
  } catch {
    return padrao;
  }
};

export function desenharLeitura(ctx: CanvasRenderingContext2D, leitura: LeituraVista, largura: number, altura: number) {
  const visivel = (i: number) => (leitura.pontos[i]?.visibility ?? 1) >= VISIBILIDADE_MINIMA;
  const xy = (i: number) => ({ x: leitura.pontos[i].x * largura, y: leitura.pontos[i].y * altura });
  const espessura = Math.max(2, Math.round(largura / 250));
  ctx.lineWidth = espessura;
  ctx.lineCap = "round";
  ctx.strokeStyle = corDoTema("--primary", "#0ea5e9");
  for (const [a, b] of LIGACOES_POSE) {
    if (!visivel(a) || !visivel(b)) continue;
    const pa = xy(a);
    const pb = xy(b);
    ctx.beginPath();
    ctx.moveTo(pa.x, pa.y);
    ctx.lineTo(pb.x, pb.y);
    ctx.stroke();
  }
  ctx.fillStyle = corDoTema("--background", "#ffffff");
  ctx.strokeStyle = corDoTema("--primary", "#0ea5e9");
  for (const i of PONTOS_DESENHADOS) {
    if (!visivel(i)) continue;
    const p = xy(i);
    ctx.beginPath();
    ctx.arc(p.x, p.y, espessura * 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}

/** Pixela uma região: reduz a poucos blocos e amplia sem suavizar (funciona em todo navegador, ao contrário do `filter: blur`). */
export function pixelarRegiao(ctx: CanvasRenderingContext2D, regiao: { x: number; y: number; largura: number; altura: number }, blocos = 8) {
  if (regiao.largura < 1 || regiao.altura < 1) return;
  const pequeno = document.createElement("canvas");
  pequeno.width = blocos;
  pequeno.height = Math.max(1, Math.round((blocos * regiao.altura) / regiao.largura));
  const p = pequeno.getContext("2d");
  if (!p) throw new Error("Este aparelho não conseguiu preparar a foto.");
  p.drawImage(ctx.canvas, regiao.x, regiao.y, regiao.largura, regiao.altura, 0, 0, pequeno.width, pequeno.height);
  const suave = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(pequeno, 0, 0, pequeno.width, pequeno.height, regiao.x, regiao.y, regiao.largura, regiao.altura);
  ctx.imageSmoothingEnabled = suave;
}

/**
 * A foto que pode sair do aparelho: a imagem já reduzida (`reduzirImagem`),
 * com o rosto pixelado pela região dos pontos do rosto, em JPEG.
 */
export async function fotoComRostoPixelado(imagem: ImageBitmap, leitura: LeituraVista): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = imagem.width;
  canvas.height = imagem.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Este aparelho não conseguiu preparar a foto.");
  ctx.drawImage(imagem, 0, 0);
  const rosto = regiaoDoRosto({ ...leitura, largura: imagem.width, altura: imagem.height });
  if (!rosto) throw new Error("Não foi possível achar o rosto para pixelar. A foto não foi guardada.");
  pixelarRegiao(ctx, rosto);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.82));
  if (!blob) throw new Error("Não foi possível preparar a foto.");
  return blob;
}
