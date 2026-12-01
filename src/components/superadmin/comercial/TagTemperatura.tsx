import { Thermometer } from "lucide-react";
import { cn } from "@/lib/utils";
import { ROTULO_FAIXA, type FaixaTemperatura } from "@/lib/temperaturaLead";

/** A cor fica num ponto; o nome da faixa está sempre escrito (e os pontos, no título). */
const COR: Record<FaixaTemperatura, string> = { quente: "bg-destructive", morna: "bg-warning", fria: "bg-primary" };

export function TagTemperatura({ temperatura, className }: { temperatura: { pontos: number; faixa: FaixaTemperatura } | null | undefined; className?: string }) {
  if (!temperatura) return null;
  return (
    <span
      title={`Temperatura ${temperatura.pontos} de 100`}
      className={cn(
        "inline-flex shrink-0 items-center gap-1 rounded-full border bg-background px-2 py-0.5 text-[11px] font-medium text-muted-foreground",
        className,
      )}
    >
      <Thermometer className="h-3 w-3" aria-hidden />
      <span className={cn("h-2 w-2 rounded-full", COR[temperatura.faixa])} aria-hidden />
      {ROTULO_FAIXA[temperatura.faixa]}
      <span className="sr-only">, {temperatura.pontos} de 100</span>
    </span>
  );
}
