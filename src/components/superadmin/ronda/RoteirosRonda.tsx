import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { exigirGravacao } from "@/lib/gravacao";
import { rotuloFrente } from "@/lib/crmComercial";
import { FASES_RONDA_ARKEFIT, ROTULO_FASE_ARKEFIT, type FaseRondaArkefit } from "@/lib/rondaArkefit";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

export type RoteiroRonda = { id: string; fase: string; frente: string | null; texto: string };

/**
 * Os roteiros da Ronda da ArkeFit, por fase e frente. Quem edita é o Sócio
 * (regra de alteração de `ronda_arkefit_scripts`); os outros leem.
 * Marcadores: {primeiro_nome}, {nome} e {nome_negocio}.
 */
export function RoteirosRonda({ roteiros, podeEditar }: { roteiros: RoteiroRonda[]; podeEditar: boolean }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [editando, setEditando] = useState<Record<string, string>>({});

  const salvar = useMutation({
    mutationFn: async ({ id, texto }: { id: string; texto: string }) => {
      if (!texto.trim()) throw new Error("O roteiro não pode ficar vazio.");
      await exigirGravacao(supabase.from("ronda_arkefit_scripts").update({ texto: texto.trim() }).eq("id", id).select("id"));
    },
    onSuccess: (_d, { id }) => {
      toast({ title: "Roteiro salvo" });
      setEditando((e) => {
        const { [id]: _x, ...resto } = e;
        return resto;
      });
      void queryClient.invalidateQueries({ queryKey: ["crm-roteiros"] });
    },
    onError: (e: Error) => toast({ title: "Roteiro não salvo", description: e.message, variant: "destructive" }),
  });

  const ordem = (r: RoteiroRonda) => FASES_RONDA_ARKEFIT.indexOf(r.fase as FaseRondaArkefit) * 10 + (r.frente ? 1 : 0);
  return (
    <div className="space-y-3">
      <p className="text-xs text-muted-foreground">
        Marcadores: {"{primeiro_nome}"}, {"{nome}"} e {"{nome_negocio}"}. O roteiro de uma frente vence o geral.
        {!podeEditar && " Só o Sócio edita."}
      </p>
      {[...roteiros].sort((a, b) => ordem(a) - ordem(b)).map((r) => {
        const texto = editando[r.id] ?? r.texto;
        return (
          <div key={r.id} className="space-y-1 rounded-lg border p-3">
            <p className="text-sm font-medium text-foreground">
              {ROTULO_FASE_ARKEFIT[r.fase as FaseRondaArkefit] ?? r.fase}
              <span className="text-xs font-normal text-muted-foreground"> · {r.frente ? rotuloFrente(r.frente) : "todas as frentes"}</span>
            </p>
            {podeEditar ? (
              <>
                <Textarea
                  value={texto}
                  onChange={(e) => setEditando((s) => ({ ...s, [r.id]: e.target.value }))}
                  aria-label={`Roteiro de ${ROTULO_FASE_ARKEFIT[r.fase as FaseRondaArkefit] ?? r.fase}`}
                  rows={3}
                  maxLength={1000}
                />
                {editando[r.id] !== undefined && editando[r.id] !== r.texto && (
                  <Button size="sm" disabled={salvar.isPending} onClick={() => salvar.mutate({ id: r.id, texto })}>
                    Salvar
                  </Button>
                )}
              </>
            ) : (
              <p className="whitespace-pre-wrap text-sm text-foreground">{r.texto}</p>
            )}
          </div>
        );
      })}
    </div>
  );
}
