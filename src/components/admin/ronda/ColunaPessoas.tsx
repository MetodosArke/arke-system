import { CheckCircle2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { hojeBrasilia } from "@/lib/dataBrasilia";
import { idadeEm } from "@/lib/menorDeIdade";
import { cn } from "@/lib/utils";
import type { ItemRonda } from "@/pages/admin/AdminRonda";

/** Coluna 2 da Ronda: as pessoas da fase, com idade, situação e o "contatado hoje". */
export function ColunaPessoas({ itens, item, aoEscolher }: { itens: ItemRonda[]; item: string | null; aoEscolher: (id: string) => void }) {
  if (!itens.length) return <p className="p-3 text-sm text-muted-foreground">Ninguém nesta fase hoje.</p>;
  const hoje = hojeBrasilia();
  return (
    <ul className="space-y-1">
      {itens.map((i) => {
        const idade = i.nascimento ? idadeEm(i.nascimento, hoje) : null;
        return (
          <li key={i.id}>
            <button
              type="button"
              onClick={() => aoEscolher(i.id)}
              aria-pressed={item === i.id}
              className={cn("w-full rounded-md px-3 py-2 text-left", item === i.id ? "bg-primary/10" : "hover:bg-muted")}
            >
              <span className="flex items-center justify-between gap-2">
                <span className="flex min-w-0 items-center gap-1.5">
                  <span className="truncate text-sm font-medium text-foreground">{i.nome}</span>
                  {i.metodo && <Badge variant="secondary" className="text-[10px]">Método</Badge>}
                  {i.situacao === "inadimplente" && <Badge variant="outline" className="text-[10px] text-destructive">Inadimplente</Badge>}
                  {i.situacao === "pausado" && <Badge variant="outline" className="text-[10px]">Pausado</Badge>}
                </span>
                {i.feito_em && <CheckCircle2 className="h-4 w-4 shrink-0 text-success" aria-label="Contatado hoje" />}
              </span>
              <span className="block truncate text-xs text-muted-foreground">
                {i.lead_id ? "Interessado" : "Aluno"}
                {idade !== null ? ` · ${idade} anos` : ""} · {i.motivo}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
