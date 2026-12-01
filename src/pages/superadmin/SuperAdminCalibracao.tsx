import { useQuery } from "@tanstack/react-query";
import { Ruler } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { ErroAoCarregar } from "@/components/ErroAoCarregar";
import { ROTULO_MEDIDA, VERSAO_REGRA, type ChaveMedida } from "@/lib/leituraPostural";
import { decimal } from "@/lib/numeros";

/**
 * A calibração do leitor de postura (Módulo Parceiro, 01/12/2026): por achado
 * e por versão da regra, quantas leituras o tiveram, quantas o profissional
 * conferiu, a porcentagem de concordância e os comentários. É com isso que o
 * Jean ajusta as faixas (`src/lib/leituraPostural.ts`, versão nova). Sem nome
 * de ninguém e sem foto.
 */
export default function SuperAdminCalibracao() {
  const calibracao = useQuery({
    queryKey: ["vm-calibracao-leitor"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("calibracao_leitor_postural");
      if (error) throw error;
      return data ?? [];
    },
  });

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <div className="space-y-1">
        <h1 className="flex items-center gap-2 text-xl font-bold">
          <Ruler className="h-5 w-5 text-primary" aria-hidden /> Calibração do leitor de postura
        </h1>
        <p className="text-sm text-muted-foreground">
          Na revisão de cada leitura, o profissional concorda ou não com cada achado. Concordância baixa num achado pede revisar a
          faixa dele numa versão nova da regra (hoje, a v{VERSAO_REGRA}).
        </p>
      </div>
      {calibracao.isLoading && (
        <p className="text-sm text-muted-foreground" role="status">
          Carregando…
        </p>
      )}
      {calibracao.error && <ErroAoCarregar oQue="a calibração" onTentarDeNovo={() => void calibracao.refetch()} tentando={calibracao.isFetching} />}
      {!calibracao.isLoading && !calibracao.error && (calibracao.data ?? []).length === 0 && (
        <p className="text-sm text-muted-foreground">Ainda não há leituras com achados.</p>
      )}
      {(calibracao.data ?? []).length > 0 && (
        <Card>
          <CardContent className="divide-y p-0">
            {(calibracao.data ?? []).map((c) => (
              <div key={`${c.versao_regra}-${c.chave}`} className="space-y-1 px-4 py-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-medium">
                    {ROTULO_MEDIDA[c.chave as ChaveMedida] ?? c.chave} <span className="text-xs text-muted-foreground">· regra v{c.versao_regra}</span>
                  </p>
                  <p className="text-sm tabular-nums">
                    {c.concordancia === null ? "sem conferência" : `${decimal(c.concordancia, 1)}% de concordância`}
                  </p>
                </div>
                <p className="text-xs text-muted-foreground">
                  {c.leituras} {c.leituras === 1 ? "leitura" : "leituras"} com o achado · {c.conferidas} conferidas · {c.concordo} concordam
                </p>
                {c.comentarios.length > 0 && (
                  <ul className="list-disc pl-5 text-xs text-muted-foreground">
                    {c.comentarios.slice(0, 5).map((t, i) => (
                      <li key={i}>{t}</li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
