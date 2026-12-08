import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ErroAoCarregar } from "@/components/ErroAoCarregar";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { HABITOS, diasNaSemana } from "@/lib/habitos";
import { exigirGravacao } from "@/lib/gravacao";
import { ROTULO_PILAR, type Pilar } from "@/lib/mapa/conteudo";
import { hojeBrasilia, semanaBrasilia } from "@/lib/dataBrasilia";

type Linha = { id: string; pilar: string; habito: number; dias: string[] };

/**
 * O hábito da semana de cada prioridade do Mapa: o aluno escolhe 1 dos 2 e
 * marca nos dias em que fez. Só o próprio aluno lê e grava (RLS).
 */
export function HabitosDoMapa({ alunoId, organizationId, prioridades }: { alunoId: string; organizationId: string; prioridades: Pilar[] }) {
  const qc = useQueryClient();
  const { toast } = useToast();
  const chave = ["habitos-do-aluno", alunoId];
  const consulta = useQuery({
    queryKey: chave,
    queryFn: async () => {
      const { data, error } = await supabase.from("aluno_habitos").select("id, pilar, habito, dias").eq("aluno_id", alunoId);
      if (error) throw error;
      return (data ?? []) as Linha[];
    },
  });

  const gravar = useMutation({
    mutationFn: async ({ pilar, habito, linha }: { pilar: Pilar; habito?: number; linha?: Linha }) => {
      if (linha) {
        const hoje = hojeBrasilia();
        if (linha.dias.includes(hoje)) return;
        await exigirGravacao(supabase.from("aluno_habitos").update({ dias: [...linha.dias, hoje] }).eq("id", linha.id).select("id"));
      } else {
        const { data, error } = await supabase
          .from("aluno_habitos")
          .insert({ aluno_id: alunoId, organization_id: organizationId, pilar, habito: habito ?? 0 })
          .select("id");
        if (error) throw error;
        if (!data?.length) throw new Error("Não foi possível escolher o hábito.");
      }
    },
    onSuccess: () => void qc.invalidateQueries({ queryKey: chave }),
    onError: (e: Error) => toast({ title: "Não foi possível salvar", description: e.message, variant: "destructive" }),
  });

  if (prioridades.length === 0 || consulta.isLoading) return null;
  if (consulta.error) return <ErroAoCarregar oQue="os seus hábitos" onTentarDeNovo={() => void consulta.refetch()} />;

  const hoje = hojeBrasilia();
  const { inicio, fim } = semanaBrasilia();
  return (
    <div className="space-y-3 border-t pt-3">
      <p className="font-medium">O hábito da semana</p>
      {prioridades.map((pilar) => {
        const linha = consulta.data?.find((l) => l.pilar === pilar);
        return (
          <div key={pilar} className="space-y-2 rounded-md border p-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-primary">{ROTULO_PILAR[pilar]}</p>
            {linha ? (
              <>
                <p>{HABITOS[pilar][linha.habito]}</p>
                <div className="flex flex-wrap items-center gap-3">
                  <Button size="sm" variant={linha.dias.includes(hoje) ? "secondary" : "default"} disabled={linha.dias.includes(hoje) || gravar.isPending} onClick={() => gravar.mutate({ pilar, linha })}>
                    <Check className="mr-1 h-4 w-4" aria-hidden="true" />
                    {linha.dias.includes(hoje) ? "Feito hoje" : "Fiz hoje"}
                  </Button>
                  <span className="text-xs text-muted-foreground">{diasNaSemana(linha.dias, inicio, fim)} dia(s) nesta semana</span>
                </div>
              </>
            ) : (
              <div className="grid gap-2">
                <p className="text-xs text-muted-foreground">Escolha um para começar:</p>
                {HABITOS[pilar].map((texto, i) => (
                  <Button key={i} variant="outline" className="h-auto justify-start whitespace-normal text-left" disabled={gravar.isPending} onClick={() => gravar.mutate({ pilar, habito: i })}>
                    {texto}
                  </Button>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
