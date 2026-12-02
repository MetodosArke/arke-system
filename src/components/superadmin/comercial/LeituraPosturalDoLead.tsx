import { Suspense, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ScanLine } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ErroAoCarregar } from "@/components/ErroAoCarregar";
import { LeituraGravadaEquipe } from "@/components/admin/postural/LeituraPosturalAba";
import { paginaPreguicosa } from "@/lib/carregamentoPreguicoso";
import { COLUNAS_LEITURA_GRAVADA, deLinha } from "@/lib/leituraPostural";
import { tituloDoLead } from "@/lib/crmComercial";
import type { LeadComercial } from "./tipos";

const CapturaPostural = paginaPreguicosa(() => import("@/components/admin/postural/CapturaPostural"));

/**
 * A Leitura Postural do avaliado pela equipe da ArkeFit (Módulo Parceiro,
 * 01/12/2026), logo depois do Mapa, como a do visitante da academia: sem foto,
 * com o aceite pelo botão, na organização do Método direto. A revisão de cada
 * leitura tem o concordo / não concordo de cada achado (a calibração).
 */
export function LeituraPosturalDoLead({ lead, onFechar }: { lead: LeadComercial | null; onFechar: () => void }) {
  const queryClient = useQueryClient();
  const [capturando, setCapturando] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const leadId = lead?.id ?? null;

  const orgDireta = useQuery({
    queryKey: ["lead-postural-organizacao-direta"],
    enabled: !!leadId,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("organizacoes_para_venda_metodo");
      if (error) throw error;
      return (data ?? []).find((o) => o.metodo_direto)?.id ?? null;
    },
  });
  const leituras = useQuery({
    queryKey: ["leituras-posturais-lead-comercial", leadId],
    enabled: !!leadId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("leituras_posturais")
        .select(COLUNAS_LEITURA_GRAVADA)
        .eq("lead_comercial_id", leadId!)
        .order("feita_em", { ascending: false })
        .limit(10);
      if (error) throw error;
      return (data ?? []).map((l) => deLinha(l as Parameters<typeof deLinha>[0]));
    },
  });

  const fechar = () => {
    if (ocupado) return;
    setCapturando(false);
    onFechar();
  };

  return (
    <Dialog open={!!lead} onOpenChange={(v) => !v && fechar()}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ScanLine className="h-4 w-4 text-primary" aria-hidden /> Leitura postural{lead ? ` · ${tituloDoLead(lead)}` : ""}
          </DialogTitle>
          <DialogDescription>Depois do Mapa. Sem foto: ficam só os pontos e as medidas. O avaliado aceita pelo botão.</DialogDescription>
        </DialogHeader>
        {capturando && lead && orgDireta.data ? (
          <Suspense
            fallback={
              <p className="py-4 text-center text-sm text-muted-foreground" role="status">
                Abrindo a captura...
              </p>
            }
          >
            <CapturaPostural
              leadComercialId={lead.id}
              academia="ArkeFit"
              organizationId={orgDireta.data}
              avaliacaoId={null}
              alturaCm={null}
              fotosAutorizadas={false}
              onOcupado={setOcupado}
              onConcluir={() => {
                setCapturando(false);
                void queryClient.invalidateQueries({ queryKey: ["leituras-posturais-lead-comercial", lead.id] });
              }}
              onCancelar={() => setCapturando(false)}
            />
          </Suspense>
        ) : (
          <div className="space-y-3">
            {orgDireta.error && <ErroAoCarregar oQue="a organização do Método direto" onTentarDeNovo={() => void orgDireta.refetch()} />}
            <Button disabled={!orgDireta.data} onClick={() => setCapturando(true)}>
              <ScanLine className="mr-1.5 h-4 w-4" aria-hidden /> Fazer a leitura
            </Button>
            {leituras.isLoading && (
              <p className="text-sm text-muted-foreground" role="status">
                Carregando…
              </p>
            )}
            {leituras.error && <ErroAoCarregar oQue="as leituras" onTentarDeNovo={() => void leituras.refetch()} />}
            {!leituras.isLoading && !leituras.error && (leituras.data ?? []).length === 0 && (
              <p className="text-sm text-muted-foreground">Nenhuma leitura deste avaliado ainda.</p>
            )}
            {(leituras.data ?? []).map((l, i, todas) => (
              <LeituraGravadaEquipe key={l.id} leitura={l} anterior={todas[i + 1] ?? null} estimativa />
            ))}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
