import { CheckCircle2 } from "lucide-react";
import { GRUPOS_RONDA, ROTULO_FASE, type FaseRonda } from "@/lib/rondaDiaria";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import type { ItemRonda } from "@/pages/admin/AdminRonda";

/** Coluna 1 da Ronda: o Objetivo do dia e as fases, com feitos / total. */
export function ColunaFases({ itens, fase, aoEscolher }: { itens: ItemRonda[]; fase: FaseRonda | null; aoEscolher: (f: FaseRonda) => void }) {
  const feitos = itens.filter((i) => i.feito_em).length;
  const pct = itens.length ? Math.round((feitos / itens.length) * 100) : 0;
  return (
    <div className="space-y-4">
      <div className="space-y-1 rounded-lg border border-border p-3">
        <p className="text-xs text-muted-foreground">Objetivo do dia</p>
        <p className="text-lg font-semibold text-foreground">{`${feitos} de ${itens.length}`}</p>
        <Progress value={pct} aria-label={`${pct}% do objetivo do dia`} />
      </div>
      {GRUPOS_RONDA.map((g) => (
        <div key={g.titulo} className="space-y-1">
          <p className="px-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{g.titulo}</p>
          {g.fases.map((f) => {
            const daFase = itens.filter((i) => i.fase === f);
            const ok = daFase.filter((i) => i.feito_em).length;
            const fechada = daFase.length > 0 && ok === daFase.length;
            return (
              <button
                key={f}
                type="button"
                onClick={() => aoEscolher(f)}
                aria-label={`${ROTULO_FASE[f]} ${ok} / ${daFase.length}${fechada ? ", fechada" : ""}`}
                aria-pressed={fase === f}
                className={cn(
                  "flex w-full items-center justify-between rounded-md px-3 py-2 text-left text-sm",
                  fase === f ? "bg-primary/10 text-primary" : "text-foreground hover:bg-muted",
                )}
              >
                <span>{ROTULO_FASE[f]}</span>
                <span className="flex items-center gap-1 tabular-nums text-muted-foreground">
                  {ok}/{daFase.length}
                  {fechada && <CheckCircle2 className="h-4 w-4 text-success" aria-hidden />}
                </span>
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}
