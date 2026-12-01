import { CheckCircle2, MessageCircle, NotebookPen, PanelRightOpen } from "lucide-react";
import { cn } from "@/lib/utils";
import { rotuloFrente } from "@/lib/crmComercial";
import { linkWhatsApp } from "@/lib/rondaDiaria";
import { ROTULO_FASE_ARKEFIT } from "@/lib/rondaArkefit";
import { Button } from "@/components/ui/button";
import { TagTemperatura } from "@/components/superadmin/comercial/TagTemperatura";
import type { ItemRondaArkefit } from "./tipos";

/**
 * O cartão do kanban: nome, frente, fase, motivo, temperatura (nos leads) e
 * responsável. O WhatsApp só abre o aplicativo do aparelho com o número e o
 * roteiro prontos: nada é enviado pelo sistema.
 */
export function CartaoRonda({
  item,
  roteiro,
  aoAbrir,
  aoRegistrar,
}: {
  item: ItemRondaArkefit;
  roteiro: string;
  aoAbrir: () => void;
  aoRegistrar: () => void;
}) {
  const whatsapp = linkWhatsApp(item.telefone, roteiro);
  return (
    <article aria-label={item.nome} className={cn("space-y-2 rounded-lg border bg-card p-3 text-card-foreground shadow-sm", item.feito_em && "opacity-70")}>
      <div className="flex items-start justify-between gap-2">
        <button type="button" className="min-w-0 text-left text-sm font-semibold leading-snug hover:underline" onClick={aoAbrir}>
          {item.nome}
        </button>
        {item.feito_em && (
          <span className="inline-flex shrink-0 items-center gap-1 text-[11px] text-success">
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden /> Feito
          </span>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-1">
        <span className="rounded-full border bg-background px-2 py-0.5 text-[11px] text-muted-foreground">{rotuloFrente(item.frente)}</span>
        <span className="rounded-full border bg-background px-2 py-0.5 text-[11px] text-muted-foreground">{ROTULO_FASE_ARKEFIT[item.fase]}</span>
        <TagTemperatura temperatura={item.temperatura} />
      </div>
      <p className="text-xs text-muted-foreground">{item.motivo}</p>
      <p className="text-[11px] text-muted-foreground">{item.responsavel_nome ?? "Ronda geral"}</p>
      <div className="flex items-center gap-0.5 border-t pt-2">
        {whatsapp ? (
          <Button size="icon" variant="ghost" className="h-7 w-7" asChild>
            <a href={whatsapp} target="_blank" rel="noreferrer" aria-label={`WhatsApp de ${item.nome}, com o roteiro`}>
              <MessageCircle className="h-3.5 w-3.5" />
            </a>
          </Button>
        ) : (
          <span className="px-1 text-[11px] text-muted-foreground">Sem telefone</span>
        )}
        <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={aoRegistrar} aria-label={`Registrar contato com ${item.nome}`}>
          <NotebookPen className="mr-1 h-3.5 w-3.5" aria-hidden /> Registrar
        </Button>
        <Button size="icon" variant="ghost" className="ml-auto h-7 w-7" onClick={aoAbrir} aria-label={`Abrir a ficha de ${item.nome}`}>
          <PanelRightOpen className="h-3.5 w-3.5" />
        </Button>
      </div>
    </article>
  );
}
