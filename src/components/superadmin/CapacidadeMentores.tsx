import { useQuery } from "@tanstack/react-query";
import { AlertTriangle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ErroAoCarregar } from "@/components/ErroAoCarregar";
import { decimal } from "@/lib/numeros";
import { CADENCIA, situacaoDaCarga, TETO_EQUIVALENTES } from "@/lib/cadenciaMetodo";

type Capacidade = {
  mentor_id: string | null;
  mentor_nome: string;
  integrados: number;
  elites: number;
  equivalentes: number;
  teto: number;
};

/**
 * A capacidade da célula em alunos equivalentes (01/12/2026): um Elite pesa
 * como três Integrados, pela referência da cadência (Integrado de 80 a 120
 * alunos por mentor, Elite de 25 a 40). Passou do teto, a tela avisa. Só o
 * Sócio vê (`get_capacidade_mentores`).
 */
export function CapacidadeMentores() {
  const { data = [], isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ["capacidade-mentores"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_capacidade_mentores");
      if (error) throw error;
      return (data ?? []) as Capacidade[];
    },
  });
  const acima = data.filter((m) => m.mentor_id && situacaoDaCarga(Number(m.equivalentes), Number(m.teto) || TETO_EQUIVALENTES) === "acima");

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base">Capacidade em alunos equivalentes</CardTitle>
        <p className="text-xs text-muted-foreground">
          Um Elite pesa como {CADENCIA.elite.pesoEquivalente} Integrados. O teto de cada mentor é {TETO_EQUIVALENTES} equivalentes (até{" "}
          {CADENCIA.integrado.capacidade.max} Integrados ou {CADENCIA.elite.capacidade.max} Elite).
        </p>
      </CardHeader>
      <CardContent className="space-y-2">
        {error ? (
          <ErroAoCarregar oQue="a capacidade da célula" onTentarDeNovo={() => void refetch()} tentando={isFetching} />
        ) : isLoading ? (
          <p className="py-4 text-sm text-muted-foreground" role="status">
            Carregando...
          </p>
        ) : data.length === 0 ? (
          <p className="py-4 text-sm text-muted-foreground">Nenhum aluno no Método ainda.</p>
        ) : (
          <>
            {acima.length > 0 && (
              <div className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/5 p-3">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" aria-hidden="true" />
                <p className="text-sm">
                  {acima.map((m) => m.mentor_nome).join(", ")} {acima.length > 1 ? "passaram" : "passou"} do teto: redistribua a carteira ou
                  traga mais um mentor.
                </p>
              </div>
            )}
            {data.map((m) => {
              const situacao = m.mentor_id ? situacaoDaCarga(Number(m.equivalentes), Number(m.teto) || TETO_EQUIVALENTES) : null;
              return (
                <div key={m.mentor_id ?? "sem-mentor"} className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{m.mentor_nome}</p>
                    <p className="text-[11px] text-muted-foreground">
                      {m.integrados} Integrado(s) · {m.elites} Elite
                    </p>
                  </div>
                  <Badge variant={situacao === "acima" ? "destructive" : "secondary"}>
                    {decimal(m.equivalentes, 0)}
                    {m.mentor_id ? ` de ${decimal(m.teto, 0)}` : ""} equivalentes{situacao === "perto" ? " · perto do teto" : ""}
                  </Badge>
                </div>
              );
            })}
          </>
        )}
      </CardContent>
    </Card>
  );
}
