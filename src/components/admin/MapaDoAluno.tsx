import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ErroAoCarregar } from "@/components/ErroAoCarregar";
import { ResultadoMapa } from "@/components/mapa/ResultadoMapa";
import { useMapasDoAluno, useRespostasDoMapa } from "@/components/mapa/consultasMapa";
import { calcularMapa } from "@/lib/mapa/calculo";
import { formatarDataBR } from "@/lib/dataBrasilia";
import { mensagemDoBanco } from "@/lib/erroDoBanco";

/**
 * O Mapa ARKE na ficha do aluno. Quem atende a saúde vê o resultado inteiro
 * (e a evolução do Índice de Equilíbrio); a recepção vê só "Mapa feito em
 * dd/mm" e o caminho, que estão na ficha sem resposta de saúde. Sem Mapa, a
 * equipe pode ligar o Mapa que a pessoa respondeu como lead.
 */
export function MapaDoAluno({
  alunoId,
  organizationId,
  veSaude,
  nome,
}: {
  alunoId: string;
  organizationId: string;
  veSaude: boolean;
  nome?: string;
}) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const mapas = useMapasDoAluno(alunoId);
  const ultimo = mapas.data?.[0] ?? null;
  const anterior = mapas.data?.[1] ?? null;
  // A recepção nem pede as respostas (o RLS devolveria vazio).
  const respostas = useRespostasDoMapa(ultimo?.id, veSaude);
  const respostasAnteriores = useRespostasDoMapa(anterior?.id, veSaude);
  const [escolhido, setEscolhido] = useState("");

  const dosLeads = useQuery({
    queryKey: ["mapas-de-leads-sem-aluno", organizationId],
    enabled: !!mapas.data && mapas.data.length === 0,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("mapas")
        .select("id, respondido_em, leads(nome)")
        .eq("organization_id", organizationId)
        .is("aluno_id", null)
        .order("respondido_em", { ascending: false })
        .limit(100);
      if (error) throw error;
      return (data ?? []).map((m) => ({ id: m.id, respondido_em: m.respondido_em, nome: (m.leads as { nome: string } | null)?.nome ?? "Lead" }));
    },
  });

  const ligar = useMutation({
    mutationFn: async (mapaId: string) => {
      const { error } = await supabase.rpc("ligar_mapa_ao_aluno", { _mapa_id: mapaId, _aluno_id: alunoId });
      if (error) throw new Error(mensagemDoBanco(error, "Não foi possível ligar o Mapa."));
    },
    onSuccess: () => {
      toast({ title: "Mapa ligado ao aluno" });
      void queryClient.invalidateQueries({ queryKey: ["mapas-do-aluno", alunoId] });
    },
    onError: (e: Error) => toast({ title: "Mapa não ligado", description: e.message, variant: "destructive" }),
  });

  if (mapas.isLoading) {
    return (
      <p className="text-sm text-muted-foreground" role="status">
        Carregando...
      </p>
    );
  }
  if (mapas.error) return <ErroAoCarregar oQue="o Mapa do aluno" onTentarDeNovo={() => void mapas.refetch()} />;

  if (!ultimo) {
    return (
      <div className="space-y-2">
        <p className="text-sm text-muted-foreground">Ainda sem Mapa. O aluno faz pelo app (é a Próxima Ação dele).</p>
        {dosLeads.error && <ErroAoCarregar oQue="os Mapas do Funil" onTentarDeNovo={() => void dosLeads.refetch()} />}
        {(dosLeads.data ?? []).length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <Select value={escolhido} onValueChange={setEscolhido}>
              <SelectTrigger className="h-8 w-64 text-xs" aria-label="Mapa respondido como lead">
                <SelectValue placeholder="Respondeu como lead? Escolha o Mapa" />
              </SelectTrigger>
              <SelectContent>
                {dosLeads.data!.map((m) => (
                  <SelectItem key={m.id} value={m.id}>
                    {m.nome} · {formatarDataBR(m.respondido_em)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button size="sm" variant="outline" disabled={!escolhido || ligar.isPending} onClick={() => ligar.mutate(escolhido)}>
              Ligar a este aluno
            </Button>
          </div>
        )}
      </div>
    );
  }

  const resumo = (
    <p className="text-sm">
      Mapa feito em {formatarDataBR(ultimo.respondido_em)}
      {ultimo.caminho && !veSaude ? ` · Caminho: ${ultimo.caminho}` : ""}
    </p>
  );
  if (!veSaude) return resumo;
  if (respostas.isLoading) {
    return (
      <p className="text-sm text-muted-foreground" role="status">
        Carregando...
      </p>
    );
  }
  if (respostas.error) return <ErroAoCarregar oQue="as respostas do Mapa" onTentarDeNovo={() => void respostas.refetch()} />;
  return (
    <div className="space-y-2">
      {resumo}
      {respostas.data && (
        <ResultadoMapa
          respostas={respostas.data}
          nome={nome}
          respondidoEm={ultimo.respondido_em}
          indiceAnterior={respostasAnteriores.data ? calcularMapa(respostasAnteriores.data).indice : null}
        />
      )}
    </div>
  );
}
