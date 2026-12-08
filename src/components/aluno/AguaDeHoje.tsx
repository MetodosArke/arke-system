import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Droplets } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { hojeBrasilia } from "@/lib/dataBrasilia";

const INCREMENTOS = [200, 300, 500];

/**
 * A água do dia, sempre na tela de Dieta, com ou sem dieta publicada (08/12/2026).
 * Antes ela só existia no calendário de adesão, e quem ainda não tinha dieta
 * não tinha onde registrar, embora a Próxima Ação "Registrar água" levasse
 * para cá. Grava em `registro_habito`, de onde a home e a pontuação leem.
 */
export function AguaDeHoje({ alunoId, organizationId, aguaMl, metaAguaMl }: { alunoId: string; organizationId: string; aguaMl: number; metaAguaMl: number }) {
  const qc = useQueryClient();
  const { toast } = useToast();
  // Além de 150% da meta os botões param, como no calendário.
  const limite = metaAguaMl * 1.5;

  const somar = useMutation({
    mutationFn: async ({ novo }: { novo: number }) => {
      const { error } = await supabase
        .from("registro_habito")
        .upsert({ organization_id: organizationId, aluno_id: alunoId, data: hojeBrasilia(), agua_ml: novo }, { onConflict: "aluno_id,data" });
      if (error) throw error;
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["aluno-habito-hoje", alunoId] });
    },
    onError: (e: Error) => toast({ title: "Não foi possível registrar a água", description: e.message, variant: "destructive" }),
  });

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-base">
          <Droplets className="h-4 w-4 text-primary" aria-hidden="true" /> Água de hoje
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-sm font-semibold">
          {aguaMl} ml <span className="font-normal text-muted-foreground">/ {metaAguaMl} ml</span>
        </p>
        <Progress value={Math.min(100, (aguaMl / Math.max(1, metaAguaMl)) * 100)} className="h-2" aria-label="Água de hoje em relação à meta" />
        <div className="flex flex-wrap gap-2">
          {INCREMENTOS.map((inc) => (
            <Button key={inc} size="sm" variant="outline" disabled={aguaMl >= limite || somar.isPending} onClick={() => somar.mutate({ novo: Math.min(limite, aguaMl + inc) })}>
              +{inc} ml
            </Button>
          ))}
          {aguaMl > 0 && (
            <Button size="sm" variant="ghost" className="text-muted-foreground" disabled={somar.isPending} onClick={() => somar.mutate({ novo: 0 })}>
              Zerar
            </Button>
          )}
        </div>
        <p className="text-xs text-muted-foreground">A meta é ajustada em Perfil → Meta de Água Diária.</p>
      </CardContent>
    </Card>
  );
}
