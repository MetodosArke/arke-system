import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, CalendarClock, ClipboardList, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ErroAoCarregar } from "@/components/ErroAoCarregar";
import { AcoesDaConsulta } from "@/components/superadmin/ConsultaDoChamado";
import { formatarDataBR } from "@/lib/dataBrasilia";
import { consultaEmAberto, ROTULO_STATUS_CONSULTA, rotuloConsulta, type StatusConsulta } from "@/lib/agendaMetodo";
import { HABITOS_DO_CHECKIN, motivosDoAlerta } from "@/lib/checkinSemanal";

type Consulta = {
  id: string;
  tipo: string;
  status: string;
  data_prevista: string;
  marcada_para: string | null;
  link_chamada: string | null;
  resumo: string | null;
  proximo_passo: string | null;
  registrada_em: string | null;
};

/**
 * A agenda da jornada do aluno, na ficha do mentor: a consulta em aberto, com
 * as ações (marcar, ver a pré-consulta, registrar), e o histórico com o
 * resumo e o próximo passo de cada uma. A academia não vê esta agenda.
 */
export function ConsultasDoAluno({ alunoId, alunoNome }: { alunoId: string; alunoNome: string }) {
  const queryClient = useQueryClient();
  const { data = [], isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ["consultas-metodo-ficha", alunoId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("consultas_metodo")
        .select("id, tipo, status, data_prevista, marcada_para, link_chamada, resumo, proximo_passo, registrada_em")
        .eq("aluno_id", alunoId)
        .order("data_prevista", { ascending: false })
        .limit(50);
      if (error) throw error;
      return (data ?? []) as Consulta[];
    },
  });
  const aberta = consultaEmAberto(data);
  const historico = data.filter((c) => c.id !== aberta?.id && c.status !== "cancelada");
  const mudou = () => {
    void queryClient.invalidateQueries({ queryKey: ["consultas-metodo-ficha", alunoId] });
    void queryClient.invalidateQueries({ queryKey: ["fila-chamados-mentor"] });
  };

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-base">
          <CalendarClock className="h-4 w-4 text-primary" aria-hidden="true" />
          Consultas da jornada
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {isLoading ? (
          <div className="flex justify-center py-4" role="status">
            <Loader2 className="h-5 w-5 animate-spin text-primary" aria-label="Carregando as consultas" />
          </div>
        ) : error ? (
          <ErroAoCarregar oQue="as consultas" onTentarDeNovo={() => void refetch()} tentando={isFetching} />
        ) : (
          <>
            {aberta ? (
              <AcoesDaConsulta consulta={aberta} alunoNome={alunoNome} onMudou={mudou} />
            ) : (
              <p className="text-sm text-muted-foreground">Nenhuma consulta em aberto.</p>
            )}
            {historico.length > 0 && (
              <ul className="space-y-2 border-t border-border pt-2">
                {historico.map((c) => (
                  <li key={c.id} className="text-sm">
                    <p className="flex flex-wrap items-center gap-2">
                      <span className="font-medium">{rotuloConsulta(c.tipo)}</span>
                      <Badge variant={c.status === "feita" ? "secondary" : "outline"} className="text-[10px]">
                        {ROTULO_STATUS_CONSULTA[c.status as StatusConsulta] ?? c.status}
                      </Badge>
                      <span className="text-xs text-muted-foreground">
                        {formatarDataBR(c.marcada_para ?? c.data_prevista, { day: "2-digit", month: "2-digit", year: "numeric" })}
                      </span>
                    </p>
                    {c.resumo && <p className="mt-0.5 whitespace-pre-wrap text-xs text-muted-foreground">{c.resumo}</p>}
                    {c.proximo_passo && <p className="mt-0.5 text-xs">Próximo passo: {c.proximo_passo}</p>}
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}

type CheckinSemanal = {
  id: string;
  semana: string;
  treinos_feitos: number;
  meta_treinos: number;
  alimentacao: number;
  hidratacao: number;
  sono: number;
  energia: number;
  humor: number;
  estresse: number;
  dor: boolean;
  precisa_ajuda: boolean;
  falta_justificada: boolean;
  comentario: string | null;
  alerta: boolean;
};

/**
 * Os check-ins semanais do aluno, na aba Evolução: o mentor lê; a resposta
 * vai pelo chat que já existe. O que acendeu o alerta aparece escrito.
 */
export function CheckinsSemanaisDoAluno({ alunoId }: { alunoId: string }) {
  const { data = [], isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ["checkins-semanais-ficha", alunoId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("checkins_semanais")
        .select("id, semana, treinos_feitos, meta_treinos, alimentacao, hidratacao, sono, energia, humor, estresse, dor, precisa_ajuda, falta_justificada, comentario, alerta")
        .eq("aluno_id", alunoId)
        .order("semana", { ascending: false })
        .limit(12);
      if (error) throw error;
      return (data ?? []) as CheckinSemanal[];
    },
  });

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-base">
          <ClipboardList className="h-4 w-4 text-primary" aria-hidden="true" />
          Check-ins semanais
        </CardTitle>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="flex justify-center py-4" role="status">
            <Loader2 className="h-5 w-5 animate-spin text-primary" aria-label="Carregando os check-ins" />
          </div>
        ) : error ? (
          <ErroAoCarregar oQue="os check-ins semanais" onTentarDeNovo={() => void refetch()} tentando={isFetching} />
        ) : data.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nenhum check-in semanal ainda.</p>
        ) : (
          <ul className="space-y-3">
            {data.map((k, i) => {
              const anterior = data[i + 1]?.semana && data[i + 1] ? { sono: data[i + 1].sono } : null;
              const motivos = motivosDoAlerta(k, anterior);
              return (
                <li key={k.id} className="space-y-1 border-b border-border pb-3 text-sm last:border-0 last:pb-0">
                  <p className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">Semana de {formatarDataBR(k.semana, { day: "2-digit", month: "2-digit" })}</span>
                    <span className="text-xs text-muted-foreground">
                      {k.treinos_feitos} de {k.meta_treinos} treinos
                    </span>
                    {k.falta_justificada && <Badge variant="outline" className="text-[10px]">Falta justificada</Badge>}
                    {k.alerta && (
                      <span className="inline-flex items-center gap-1 rounded bg-warning/15 px-1.5 py-0.5 text-[10px] font-medium text-warning">
                        <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                        {motivos.length ? motivos.join(" · ") : "Alerta"}
                      </span>
                    )}
                  </p>
                  <p className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
                    {HABITOS_DO_CHECKIN.map((h) => (
                      <span key={h.chave}>
                        {h.pergunta} {k[h.chave]}/5
                      </span>
                    ))}
                  </p>
                  {k.comentario && <p className="whitespace-pre-wrap text-xs">“{k.comentario}”</p>}
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
