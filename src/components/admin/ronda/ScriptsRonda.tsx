import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ErroAoCarregar } from "@/components/ErroAoCarregar";
import { exigirGravacao } from "@/lib/gravacao";
import { FASES_RONDA, ROTULO_FASE, invalidarRonda, type FaseRonda } from "@/lib/rondaDiaria";

/** Os textos por fase, o da academia por cima do padrão (a aba Scripts e o WhatsApp do kanban). */
export function useScriptsRonda(organizationId: string) {
  return useQuery({
    queryKey: ["ronda-scripts", organizationId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("ronda_scripts")
        .select("id, organization_id, fase, texto")
        .or(`organization_id.eq.${organizationId},organization_id.is.null`);
      if (error) throw error;
      const porFase = new Map<string, { id: string | null; texto: string; daAcademia: boolean }>();
      for (const s of data ?? []) {
        if (s.organization_id === organizationId || !porFase.has(s.fase)) {
          porFase.set(s.fase, { id: s.organization_id ? s.id : null, texto: s.texto, daAcademia: !!s.organization_id });
        }
      }
      return porFase;
    },
  });
}

/** Os textos da Ronda por fase. O da academia vence o padrão da ArkeFit. Só a gestão salva (RLS). */
export function ScriptsRonda({ organizationId }: { organizationId: string }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [editando, setEditando] = useState<Partial<Record<FaseRonda, string>>>({});
  const scripts = useScriptsRonda(organizationId);
  const salvar = useMutation({
    // O update que o RLS descarta responde 200 sem linha: exigirGravacao acusa.
    mutationFn: async (d: { fase: FaseRonda; texto: string; id: string | null }) => {
      const recusa = "Não foi possível salvar. Só a gestão edita os scripts.";
      if (d.id) {
        await exigirGravacao(supabase.from("ronda_scripts").update({ texto: d.texto, updated_at: new Date().toISOString() }).eq("id", d.id).select("id"), recusa).catch(() => {
          throw new Error(recusa);
        });
        return;
      }
      const { error } = await supabase.from("ronda_scripts").insert({ organization_id: organizationId, fase: d.fase, texto: d.texto }).select("id").single();
      if (error) throw new Error(recusa);
    },
    onSuccess: (_r, d) => {
      toast({ title: "Script salvo" });
      setEditando((e) => ({ ...e, [d.fase]: undefined }));
      invalidarRonda(queryClient);
    },
    onError: (e: Error) => toast({ title: "Não salvou", description: e.message, variant: "destructive" }),
  });

  if (scripts.isLoading) {
    return (
      <p className="py-6 text-sm text-muted-foreground" role="status">
        Carregando os scripts…
      </p>
    );
  }
  if (scripts.isError) return <ErroAoCarregar oQue="os scripts" onTentarDeNovo={() => void scripts.refetch()} tentando={scripts.isFetching} />;
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">Use {"{primeiro_nome}"}, {"{nome}"} e {"{academia}"} no texto. Só a gestão salva.</p>
      {FASES_RONDA.map((f) => {
        const s = scripts.data?.get(f);
        const valor = editando[f] ?? s?.texto ?? "";
        return (
          <div key={f} className="space-y-1">
            <p className="text-sm font-medium text-foreground">
              {ROTULO_FASE[f]}
              {s && !s.daAcademia ? " (padrão)" : ""}
            </p>
            <Textarea value={valor} onChange={(e) => setEditando((x) => ({ ...x, [f]: e.target.value }))} aria-label={`Script de ${ROTULO_FASE[f]}`} />
            {editando[f] !== undefined && (
              <Button size="sm" disabled={salvar.isPending || !valor.trim()} onClick={() => salvar.mutate({ fase: f, texto: valor.trim(), id: s?.id ?? null })}>
                Salvar
              </Button>
            )}
          </div>
        );
      })}
    </div>
  );
}
