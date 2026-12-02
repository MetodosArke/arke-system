import { reduzirImagem } from "@/lib/reduzirImagem";
import type { MotorPostural } from "@/lib/motorPostural";
import { checarFoto, type LeituraVista, type Mascara, type Vista } from "@/lib/leituraPostural";

export type Captura = { bitmap: ImageBitmap; leitura: LeituraVista; mascara: Mascara | null };

/**
 * Lê uma foto no aparelho: reduz, passa pelo motor e confere a vista
 * (`checarFoto`). A foto não sai do aparelho. Devolve a captura ou o motivo
 * de tirar de novo. Usado pela captura da equipe e pela autoleitura do Mapa.
 */
export async function lerFotoDaVista(motor: MotorPostural, vista: Vista, arquivo: Blob): Promise<Captura | { motivo: string }> {
  const reduzida = await reduzirImagem(arquivo as File, { ladoMaior: 1280, tipo: "image/jpeg" });
  const bitmap = await createImageBitmap(reduzida);
  const { pessoas, mascara } = motor.ler(bitmap);
  const checagem = checarFoto(vista, pessoas, bitmap.width, bitmap.height);
  if ("motivo" in checagem) {
    bitmap.close();
    return { motivo: checagem.motivo };
  }
  return { bitmap, leitura: { pontos: pessoas[0], largura: bitmap.width, altura: bitmap.height }, mascara };
}
