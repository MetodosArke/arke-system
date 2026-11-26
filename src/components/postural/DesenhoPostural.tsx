import { useEffect, useRef } from "react";
import { desenharLeitura } from "@/lib/fotoPostural";
import type { LeituraVista } from "@/lib/leituraPostural";
import { cn } from "@/lib/utils";

/**
 * Uma vista da Leitura Postural: os pontos e as linhas do corpo desenhados
 * por cima da foto, ou sozinhos sobre o fundo do tema quando a foto não ficou
 * (sem a autorização do aluno, a foto não sai do aparelho).
 */
export function DesenhoPostural({
  leitura,
  imagem,
  rotulo,
  className,
}: {
  leitura: LeituraVista;
  /** A foto (na revisão, ainda no aparelho) ou o endereço assinado da guardada. */
  imagem?: CanvasImageSource | string | null;
  rotulo: string;
  className?: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    let cancelado = false;
    const pintar = (foto: CanvasImageSource | null) => {
      if (cancelado) return;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      if (foto) ctx.drawImage(foto, 0, 0, canvas.width, canvas.height);
      desenharLeitura(ctx, leitura, canvas.width, canvas.height);
    };
    if (typeof imagem === "string") {
      const img = new Image();
      img.onload = () => pintar(img);
      img.onerror = () => pintar(null);
      img.src = imagem;
    } else {
      pintar(imagem ?? null);
    }
    return () => {
      cancelado = true;
    };
  }, [leitura, imagem]);

  return (
    <canvas
      ref={ref}
      width={leitura.largura}
      height={leitura.altura}
      role="img"
      aria-label={rotulo}
      className={cn("h-auto w-full rounded-md border bg-muted", className)}
    />
  );
}
