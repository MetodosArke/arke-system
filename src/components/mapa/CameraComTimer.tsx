import { useEffect, useRef, useState } from "react";
import { Camera, SwitchCamera, X } from "lucide-react";
import { Button } from "@/components/ui/button";

export const SEGUNDOS_DO_TIMER = 10;

/** O navegador abre a câmera ao vivo (para o timer). Sem isso, só a câmera do aparelho. */
export const temCameraAoVivo = () => typeof navigator !== "undefined" && !!navigator.mediaDevices?.getUserMedia;

/**
 * A câmera ao vivo com o timer de 10 segundos (autoleitura do Mapa,
 * 01/12/2026): a pessoa sozinha apoia o celular, toca em "Começar o timer" e
 * se posiciona. No fim da contagem, o quadro vira uma imagem que fica no
 * aparelho, como a da câmera do celular.
 */
export function CameraComTimer({ titulo, onFoto, onCancelar }: { titulo: string; onFoto: (foto: Blob) => void; onCancelar: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [frontal, setFrontal] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [contagem, setContagem] = useState<number | null>(null);

  useEffect(() => {
    let stream: MediaStream | null = null;
    let ativo = true;
    setErro(null);
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: frontal ? "user" : "environment", width: { ideal: 1280 }, height: { ideal: 1280 } }, audio: false })
      .then((s) => {
        if (!ativo) return s.getTracks().forEach((t) => t.stop());
        stream = s;
        if (video.current) {
          video.current.srcObject = s;
          void video.current.play().catch(() => undefined);
        }
      })
      .catch(() => ativo && setErro("Não foi possível abrir a câmera. Autorize a câmera no navegador ou use a câmera do aparelho."));
    return () => {
      ativo = false;
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [frontal]);

  useEffect(() => {
    if (contagem == null) return;
    if (contagem > 0) {
      const id = window.setTimeout(() => setContagem((c) => (c == null ? null : c - 1)), 1000);
      return () => window.clearTimeout(id);
    }
    const v = video.current;
    setContagem(null);
    if (!v || !v.videoWidth) return setErro("A câmera não mostrou a imagem. Tente de novo.");
    const canvas = document.createElement("canvas");
    canvas.width = v.videoWidth;
    canvas.height = v.videoHeight;
    canvas.getContext("2d")?.drawImage(v, 0, 0);
    canvas.toBlob((foto) => (foto ? onFoto(foto) : setErro("Não foi possível tirar a foto. Tente de novo.")), "image/jpeg", 0.92);
  }, [contagem, onFoto]);

  return (
    <div className="space-y-2">
      <p className="text-sm font-semibold">{titulo}</p>
      <div className="relative overflow-hidden rounded-md bg-muted">
        {/* A prévia da câmera frontal sai espelhada, como num espelho; a foto, não. */}
        <video ref={video} playsInline muted aria-label="Imagem da câmera" className={`aspect-[3/4] w-full object-cover ${frontal ? "-scale-x-100" : ""}`} />
        {contagem != null && (
          <span className="absolute inset-0 flex items-center justify-center" aria-hidden="true">
            <span className="rounded-full bg-background/80 px-6 py-2 text-6xl font-bold text-foreground">{contagem}</span>
          </span>
        )}
      </div>
      <p className="sr-only" aria-live="assertive">
        {contagem != null ? `${contagem}` : ""}
      </p>
      {erro && (
        <p role="alert" className="text-sm text-destructive">
          {erro}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        {contagem == null ? (
          <Button onClick={() => setContagem(SEGUNDOS_DO_TIMER)} disabled={!!erro}>
            <Camera className="mr-1.5 h-4 w-4" aria-hidden="true" /> Começar o timer ({SEGUNDOS_DO_TIMER} s)
          </Button>
        ) : (
          <Button variant="outline" onClick={() => setContagem(null)}>
            Parar o timer
          </Button>
        )}
        <Button variant="outline" onClick={() => setFrontal((f) => !f)} disabled={contagem != null}>
          <SwitchCamera className="mr-1.5 h-4 w-4" aria-hidden="true" /> Trocar a câmera
        </Button>
        <Button variant="ghost" onClick={onCancelar}>
          <X className="mr-1 h-4 w-4" aria-hidden="true" /> Voltar
        </Button>
      </div>
    </div>
  );
}
