import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ScanLine, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { ErroAoCarregar } from "@/components/ErroAoCarregar";
import { AvisoPerfilSimulado } from "@/components/AvisoPerfilSimulado";
import { emPerfilSimulado } from "@/lib/impersonation";
import { formatarDataBR } from "@/lib/dataBrasilia";
import { mensagemDoBanco } from "@/lib/erroDoBanco";
import {
  TEXTO_CONSENTIMENTO_FOTOS_POSTURAL,
  TITULO_CONSENTIMENTO_FOTOS_POSTURAL,
  VERSAO_CONSENTIMENTO_FOTOS_POSTURAL,
  apagarFotosQueSobraram,
} from "@/lib/consentimentoFotosPostural";

/**
 * O aluno autoriza, ou retira a autorização, de guardar as fotos da
 * avaliação postural (Leitura Postural, 25/11/2026). Só o próprio aluno: a
 * equipe não autoriza por ele, e em perfil simulado o banco recusa.
 *
 * Retirar apaga as fotos: a função do banco desmarca as leituras e devolve
 * os caminhos de todas as leituras, e o app apaga os arquivos. As medidas
 * ficam. Se a remoção falhou, "Apagar as fotos que sobraram" lista a pasta
 * do aluno e apaga, também com a autorização desligada (revisão de 26/11).
 */
export function ConsentimentoFotosPostural({ alunoId, organizationId }: { alunoId: string; organizationId: string }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const simulado = emPerfilSimulado();

  const { data: autorizacoes = [], isLoading, error: erroConsulta, refetch, isFetching } = useQuery({
    queryKey: ["consentimento-fotos-postural", alunoId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("aluno_consentimento_fotos_postural")
        .select("id, aceito_em, versao_texto, revogado_em")
        .eq("aluno_id", alunoId)
        .order("aceito_em", { ascending: false })
        .limit(5);
      if (error) throw error;
      return data ?? [];
    },
  });
  const vigente = autorizacoes.find((a) => !a.revogado_em && a.versao_texto === VERSAO_CONSENTIMENTO_FOTOS_POSTURAL);
  const ultimaRetirada = autorizacoes.find((a) => a.revogado_em);

  const alternar = useMutation({
    mutationFn: async (autorizar: boolean) => {
      if (autorizar) {
        const { error } = await supabase.rpc("consentir_fotos_postural", { _aluno_id: alunoId });
        if (error) throw new Error(mensagemDoBanco(error, "Não foi possível registrar a autorização. Tente de novo."));
        return 0;
      }
      const { data: caminhos, error } = await supabase.rpc("revogar_fotos_postural", { _aluno_id: alunoId });
      if (error) throw new Error(mensagemDoBanco(error, "Não foi possível retirar a autorização. Tente de novo."));
      const lista = (caminhos ?? []) as string[];
      if (lista.length === 0) return 0;
      const { error: erroApagar } = await supabase.storage.from("avaliacao-postural").remove(lista);
      // A autorização já saiu: sem ela, a equipe não vê mais nenhuma foto, e a saída apaga a pasta.
      return erroApagar ? lista.length : 0;
    },
    onSuccess: (sobraram, autorizar) => {
      toast({
        title: autorizar ? "Autorização registrada" : "Autorização retirada",
        description: autorizar
          ? "As fotos das próximas avaliações posturais podem ficar guardadas, com o rosto pixelado."
          : sobraram
            ? "A equipe não vê mais as suas fotos. Algumas não foram apagadas agora; use o botão Apagar as fotos que sobraram mais tarde."
            : "As fotos foram apagadas. As medidas continuam no seu histórico.",
      });
      void queryClient.invalidateQueries({ queryKey: ["consentimento-fotos-postural", alunoId] });
      void queryClient.invalidateQueries({ queryKey: ["aluno-leituras-posturais", alunoId] });
    },
    onError: (e: Error) => toast({ title: "Não foi possível salvar", description: e.message, variant: "destructive" }),
  });

  const limpar = useMutation({
    mutationFn: () => apagarFotosQueSobraram(supabase.storage.from("avaliacao-postural"), organizationId, alunoId),
    onSuccess: (apagadas) =>
      toast({
        title: apagadas ? "Fotos apagadas" : "Nenhuma foto guardada",
        description: apagadas
          ? `${apagadas} foto(s) apagada(s). As medidas continuam no seu histórico.`
          : "Não há fotos da avaliação postural na sua pasta.",
      }),
    onError: (e: Error) => toast({ title: "Não foi possível apagar", description: e.message, variant: "destructive" }),
  });

  if (isLoading) return null;
  if (erroConsulta) {
    return (
      <ErroAoCarregar oQue="a autorização das fotos da avaliação postural" onTentarDeNovo={() => void refetch()} tentando={isFetching} />
    );
  }

  return (
    <div className="space-y-2 rounded-md border p-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <Label htmlFor="consentimento-fotos-postural" className="flex items-center gap-1.5 text-sm font-medium">
            <ScanLine className="h-4 w-4 text-primary" aria-hidden="true" /> {TITULO_CONSENTIMENTO_FOTOS_POSTURAL}
          </Label>
          <p className="mt-1 text-xs text-muted-foreground">{TEXTO_CONSENTIMENTO_FOTOS_POSTURAL.join(" ")}</p>
          {vigente && <p className="mt-1 text-[11px] text-muted-foreground">Autorizado em {formatarDataBR(vigente.aceito_em)}.</p>}
          {!vigente && ultimaRetirada?.revogado_em && (
            <p className="mt-1 text-[11px] text-muted-foreground">Autorização retirada em {formatarDataBR(ultimaRetirada.revogado_em)}.</p>
          )}
        </div>
        <Switch
          id="consentimento-fotos-postural"
          checked={!!vigente}
          disabled={alternar.isPending || simulado}
          onCheckedChange={(v) => alternar.mutate(v)}
          aria-label={TITULO_CONSENTIMENTO_FOTOS_POSTURAL}
        />
      </div>
      {!vigente && !simulado && (
        <Button variant="outline" size="sm" className="h-8 text-xs" disabled={limpar.isPending} onClick={() => limpar.mutate()}>
          <Trash2 className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
          {limpar.isPending ? "Apagando..." : "Apagar as fotos que sobraram"}
        </Button>
      )}
      {simulado && <AvisoPerfilSimulado />}
    </div>
  );
}
