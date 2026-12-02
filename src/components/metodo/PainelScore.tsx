import { useQuery } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, Gauge, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ErroAoCarregar } from "@/components/ErroAoCarregar";
import { decimal } from "@/lib/numeros";
import { formatarDataBR } from "@/lib/dataBrasilia";
import { somarDias } from "@/lib/agendaMetodo";
import { dicasParaSubir, PESOS_SCORE, tendenciaDoScore, type LinhaScore } from "@/lib/scoreMetodo";

export type PainelScoreDados = {
  historico: LinhaScore[];
  semana: { inicio: string; treinos: number; meta: number; checkin: boolean; dia_checkin: number };
};

/** O painel do score (`painel_score_metodo`): o aluno lê o dele; o mentor, o do aluno do Método. */
export function usePainelScore(alunoId: string | null | undefined, ligado = true) {
  return useQuery({
    queryKey: ["painel-score-metodo", alunoId],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("painel_score_metodo", { _aluno_id: alunoId! });
      if (error) throw error;
      return data as unknown as PainelScoreDados;
    },
    enabled: !!alunoId && ligado,
  });
}

const PARTES: { chave: "constancia" | "acompanhamento" | "habitos"; rotulo: string; explica: string }[] = [
  { chave: "constancia", rotulo: "Constância", explica: "treinos contra a sua meta de dias por semana" },
  { chave: "acompanhamento", rotulo: "Acompanhamento", explica: "check-ins semanais e pré-consultas" },
  { chave: "habitos", rotulo: "Hábitos", explica: "água e dieta marcadas no app" },
];

/**
 * O score do Método: o número, as três partes e o que fazer para subir. Só
 * contra as metas do próprio aluno, sem comparação com a turma e sem nada
 * corporal. `visao` muda só o texto: o aluno lê "você", o mentor lê o aluno.
 */
export function PainelScore({ alunoId, visao }: { alunoId: string; visao: "aluno" | "mentor" }) {
  const { data, isLoading, error, refetch, isFetching } = usePainelScore(alunoId);

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-base">
          <Gauge className="h-4 w-4 text-primary" aria-hidden="true" />
          {visao === "aluno" ? "Seu score ARKE" : "Score do Método"}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {isLoading ? (
          <div className="flex justify-center py-4" role="status">
            <Loader2 className="h-5 w-5 animate-spin text-primary" aria-label="Carregando o score" />
          </div>
        ) : error ? (
          <ErroAoCarregar oQue="o score" onTentarDeNovo={() => void refetch()} tentando={isFetching} />
        ) : (
          <ConteudoDoScore dados={data!} visao={visao} />
        )}
      </CardContent>
    </Card>
  );
}

export function ConteudoDoScore({ dados, visao }: { dados: PainelScoreDados; visao: "aluno" | "mentor" }) {
  const historico = [...(dados.historico ?? [])].sort((a, b) => (a.semana < b.semana ? -1 : 1));
  const atual = historico.at(-1) ?? null;
  const duasAntes = atual ? historico.find((l) => l.semana === somarDias(atual.semana, -14)) ?? null : null;
  const tendencia = tendenciaDoScore(atual?.score, duasAntes?.score);
  const dicas = dicasParaSubir(dados.semana);

  if (!atual) {
    return (
      <div className="space-y-2 text-sm">
        <p className="text-muted-foreground">
          {visao === "aluno"
            ? "O seu score aparece depois da primeira semana completa no Método. Ele mede você contra as suas próprias metas."
            : "Ainda sem semana completa no Método: o score aparece na próxima rodada."}
        </p>
        <DicasDaSemana dicas={dicas} visao={visao} />
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-end gap-3">
        <p className="text-4xl font-bold leading-none" aria-label={`Score ${atual.score} de 100`}>
          {atual.score}
          <span className="text-base font-normal text-muted-foreground">/100</span>
        </p>
        {tendencia !== null && tendencia !== 0 && (
          <p className={`flex items-center text-sm ${tendencia < 0 ? "text-destructive" : "text-success"}`}>
            {tendencia < 0 ? <ArrowDown className="h-4 w-4" aria-hidden="true" /> : <ArrowUp className="h-4 w-4" aria-hidden="true" />}
            {Math.abs(tendencia)} em 2 semanas
          </p>
        )}
      </div>
      <ul className="space-y-2">
        {PARTES.map((p) => {
          const pontos = Number(atual[p.chave] ?? 0);
          const peso = PESOS_SCORE[p.chave];
          return (
            <li key={p.chave} className="space-y-1">
              <div className="flex justify-between text-sm">
                <span>
                  {p.rotulo} <span className="text-xs text-muted-foreground">({p.explica})</span>
                </span>
                <span className="tabular-nums">
                  {decimal(pontos, 0)}/{peso}
                </span>
              </div>
              <div
                className="h-2 rounded-full bg-muted"
                role="progressbar"
                aria-label={p.rotulo}
                aria-valuemin={0}
                aria-valuemax={peso}
                aria-valuenow={Math.round(pontos)}
              >
                <div className="h-2 rounded-full bg-primary" style={{ width: `${Math.min(100, (pontos / peso) * 100)}%` }} />
              </div>
            </li>
          );
        })}
      </ul>
      <DicasDaSemana dicas={dicas} visao={visao} />
      <p className="text-xs text-muted-foreground">
        Semana de {formatarDataBR(atual.semana, { day: "2-digit", month: "2-digit" })}. Dor, pedido de ajuda e falta justificada não tiram ponto.
      </p>
    </div>
  );
}

function DicasDaSemana({ dicas, visao }: { dicas: string[]; visao: "aluno" | "mentor" }) {
  return (
    <div className="rounded-md bg-muted/50 p-2 text-sm">
      <p className="font-medium">{visao === "aluno" ? "Para subir esta semana" : "Esta semana"}</p>
      <ul className="mt-1 list-disc space-y-0.5 pl-5 text-muted-foreground">
        {dicas.map((d) => (
          <li key={d}>{d}</li>
        ))}
      </ul>
    </div>
  );
}

