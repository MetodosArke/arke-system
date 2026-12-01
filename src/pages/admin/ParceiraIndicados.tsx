import { useMemo, useState } from "react";
import { Handshake } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ErroAoCarregar } from "@/components/ErroAoCarregar";
import { useDiasDaParceira, useIndicadosDaParceira } from "@/hooks/useParceira";
import { ETAPAS_INDICADO, rotuloEtapa } from "@/lib/parceira";
import { formatarDataBR } from "@/lib/dataBrasilia";
import { reais } from "@/lib/numeros";
import { cn } from "@/lib/utils";

const TODOS = "todos";

/**
 * Os indicados da academia parceira (Módulo Parceiro, 01/12/2026): quem foi
 * avaliado no dia de avaliações, a etapa, a adesão ao Método e o ganho de cada
 * um. Só o comercial: nada de saúde, respostas do Mapa nem postura.
 */
export default function ParceiraIndicados() {
  const indicados = useIndicadosDaParceira();
  const dias = useDiasDaParceira();
  const [etapa, setEtapa] = useState(TODOS);
  const [dia, setDia] = useState(TODOS);
  const lista = indicados.data;
  const visiveis = useMemo(
    () => (lista ?? []).filter((i) => (etapa === TODOS || i.etapa === etapa) && (dia === TODOS || i.dia_avaliacao_id === dia)),
    [lista, etapa, dia],
  );

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <div className="space-y-1">
        <h1 className="flex items-center gap-2 text-xl font-bold">
          <Handshake className="h-5 w-5 text-primary" aria-hidden /> Indicados
        </h1>
        <p className="text-sm text-muted-foreground">
          Quem fez a avaliação da ArkeFit na sua academia. Quando um indicado adere ao Método ARKE, você ganha a comissão em cada
          mensalidade dele.
        </p>
      </div>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar por etapa">
        {[{ id: TODOS, rotulo: "Todas as etapas" }, ...ETAPAS_INDICADO].map((e) => (
          <button
            key={e.id}
            type="button"
            aria-pressed={etapa === e.id}
            onClick={() => setEtapa(e.id)}
            className={cn(
              "rounded-full border px-3 py-1 text-xs",
              etapa === e.id ? "border-primary bg-primary/15 text-foreground" : "text-muted-foreground hover:border-primary/40",
            )}
          >
            {e.rotulo}
          </button>
        ))}
        {(dias.data ?? []).length > 1 && (
          <select
            aria-label="Filtrar por dia de avaliação"
            className="rounded-md border bg-background px-2 py-1 text-xs"
            value={dia}
            onChange={(e) => setDia(e.target.value)}
          >
            <option value={TODOS}>Todos os dias</option>
            {(dias.data ?? []).map((d) => (
              <option key={d.id} value={d.id}>
                {formatarDataBR(d.data)}
              </option>
            ))}
          </select>
        )}
      </div>

      {indicados.isLoading && (
        <p className="text-sm text-muted-foreground" role="status">
          Carregando…
        </p>
      )}
      {indicados.error && <ErroAoCarregar oQue="os indicados" onTentarDeNovo={() => void indicados.refetch()} tentando={indicados.isFetching} />}
      {!indicados.isLoading && !indicados.error && visiveis.length === 0 && (
        <Card>
          <CardContent className="py-8 text-center text-sm text-muted-foreground">
            {(lista ?? []).length === 0
              ? "Ainda não há indicados. Quem fizer a avaliação no dia de avaliações aparece aqui."
              : "Nenhum indicado com este filtro."}
          </CardContent>
        </Card>
      )}
      {visiveis.length > 0 && (
        <Card>
          <CardContent className="divide-y p-0">
            {visiveis.map((i) => (
              <div key={i.lead_id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{i.nome ?? "Indicado"}</p>
                  <p className="text-xs text-muted-foreground">
                    Avaliado em {formatarDataBR(i.data_avaliacao)}
                    {i.aderiu_em ? ` · aderiu em ${formatarDataBR(i.aderiu_em)}` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <Badge variant={i.etapa === "aderiu" ? "default" : "secondary"}>{rotuloEtapa(i.etapa)}</Badge>
                  <span className="w-24 text-right text-sm tabular-nums">{reais(i.ganho_acumulado)}</span>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
