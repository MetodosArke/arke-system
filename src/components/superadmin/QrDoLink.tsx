import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { QrCode } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

/**
 * O QR Code de um link do Mapa, em tela cheia, para ler de longe (pedido do
 * responsável em 01/12/2026): no dia de avaliações, as pessoas ainda não são
 * leads, então não há para quem mandar o link. A equipe mostra o QR, e cada
 * um lê com o próprio celular e responde ali. O mesmo padrão do check-in
 * (`AdminCheckinQr`), com a `qrcode` só nas telas que a carregam sob demanda.
 */
export function QrDoLink({ link, titulo, subtitulo, rotulo = "Mostrar QR Code" }: { link: string; titulo: string; subtitulo?: string; rotulo?: string }) {
  const [aberto, setAberto] = useState(false);
  const [qr, setQr] = useState<string | null>(null);
  useEffect(() => {
    if (!aberto) return;
    let ativo = true;
    QRCode.toDataURL(link, { width: 1024, margin: 2 })
      .then((u) => ativo && setQr(u))
      .catch(() => ativo && setQr(null));
    return () => {
      ativo = false;
    };
  }, [aberto, link]);

  return (
    <>
      <Button variant="outline" onClick={() => setAberto(true)}>
        <QrCode className="mr-1.5 h-4 w-4" aria-hidden /> {rotulo}
      </Button>
      <Dialog open={aberto} onOpenChange={setAberto}>
        <DialogContent className="flex h-[100dvh] max-h-[100dvh] w-screen max-w-none flex-col items-center justify-center gap-4 rounded-none sm:rounded-none">
          <DialogHeader className="items-center text-center">
            <DialogTitle className="text-2xl sm:text-4xl">{titulo}</DialogTitle>
            <DialogDescription className="text-base sm:text-lg">
              {subtitulo ?? "Aponte a câmera do celular para o código e responda o Mapa ARKE."}
            </DialogDescription>
          </DialogHeader>
          {qr ? (
            <img src={qr} alt={`QR Code do link: ${link}`} className="aspect-square w-[min(80vw,70dvh)] rounded-lg bg-white p-2" />
          ) : (
            <p className="text-sm text-muted-foreground" role="status">
              Gerando o QR Code…
            </p>
          )}
          <p className="max-w-full break-all text-center font-mono text-sm sm:text-base">{link}</p>
        </DialogContent>
      </Dialog>
    </>
  );
}
