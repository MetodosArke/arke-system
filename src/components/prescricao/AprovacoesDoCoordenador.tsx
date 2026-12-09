import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ErroAoCarregar } from "@/components/ErroAoCarregar";
import { formatarDataBR } from "@/lib/dataBrasilia";

/**
 * Fichas que mudaram mais de 40% da sugerida pelo Mapa esperam o coordenador.
 * Quem decide (coordenador e gestão) aprova ou recusa; o professor vê as próprias,
 * e as recusadas dos últimos 14 dias com o motivo.
 */
export function AprovacoesDoCoordenador({
  organizationId,
  podeDecidir,
  alunos,
}: {
  organizationId: string;
  podeDecidir: boolean;
  alunos: { id: string; nome: string }[];
}) {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [motivos, setMotivos] = useState<Record<string, string>>({});

  const lista = useQuery({
    queryKey: ["aprovacoes-treino", organizationId, user?.id ?? null],
    enabled: !!user?.id,
    queryFn: async () => {
      let q = supabase
        .from("treino_aprovacoes")
        .select("id, titulo, mudanca, status, motivo, aluno_id, pedido_por, pedido_em")
        .eq("organization_id", organizationId)
        .order("pedido_em", { ascending: false })
        .limit(100);
      q = podeDecidir ? q.eq("status", "pendente") : q.eq("pedido_por", user!.id);
      const { data, error } = await q;
      if (error) throw error;
      const limite = Date.now() - 14 * 86400000;
      return (data ?? []).filter((a) => a.status === "pendente" || (a.status === "recusado" && Date.parse(a.pedido_em) >= limite));
    },
  });

  const decidir = useMutation({
    mutationFn: async (d: { id: string; aprovar: boolean; motivo: string }) => {
      const { error } = await supabase.rpc("decidir_aprovacao_treino", {
        _id: d.id,
        _aprovar: d.aprovar,
        _motivo: d.motivo.trim() || undefined,
      });
      if (error) throw error;
    },
    onSuccess: (_r, d) => {
      toast({ title: d.aprovar ? "Ficha aprovada e publicada" : "Ficha recusada", description: d.aprovar ? "O aluno já recebeu o treino." : "O professor vê o motivo." });
      void queryClient.invalidateQueries({ queryKey: ["aprovacoes-treino"] });
    },
    onError: (e: Error) => toast({ title: "Não deu certo", description: e.message, variant: "destructive" }),
  });

  if (lista.isError) return <ErroAoCarregar oQue="as fichas esperando o coordenador" onTentarDeNovo={() => void lista.refetch()} />;
  if (!lista.data?.length) return null;

  return (
    <Card className="mb-4">
      <CardHeader className="pb-2">
        <CardTitle className="text-base">{podeDecidir ? "Fichas esperando sua aprovação" : "Suas fichas com o coordenador"}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {lista.data.map((a) => (
          <div key={a.id} className="rounded-md border p-3 space-y-2">
            <p className="text-sm font-medium">
              {a.titulo} · {alunos.find((x) => x.id === a.aluno_id)?.nome ?? "Aluno"}
            </p>
            <p className="text-xs text-muted-foreground">
              Mudou {Math.round(Number(a.mudanca) * 100)}% da sugerida pelo Mapa · pedida em {formatarDataBR(a.pedido_em)}
            </p>
            {a.status === "recusado" && <p className="text-xs text-destructive">Recusada{a.motivo ? `: ${a.motivo}` : ""}</p>}
            {podeDecidir && a.status === "pendente" && (
              <div className="flex flex-wrap gap-2">
                <Input
                  aria-label="Motivo (para recusar)"
                  placeholder="Motivo (para recusar)"
                  maxLength={500}
                  className="min-w-0 flex-1"
                  value={motivos[a.id] ?? ""}
                  onChange={(e) => setMotivos((m) => ({ ...m, [a.id]: e.target.value }))}
                />
                <Button size="sm" disabled={decidir.isPending} onClick={() => decidir.mutate({ id: a.id, aprovar: true, motivo: "" })}>
                  Aprovar e publicar
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={decidir.isPending || !(motivos[a.id] ?? "").trim()}
                  onClick={() => decidir.mutate({ id: a.id, aprovar: false, motivo: motivos[a.id] ?? "" })}
                >
                  Recusar
                </Button>
              </div>
            )}
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
