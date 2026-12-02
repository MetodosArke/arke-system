import { CalendarClock, Loader2 } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ErroAoCarregar } from "@/components/ErroAoCarregar";
import { useConsultasDoAluno } from "@/components/metodo/consultasMetodo";
import { formatarDataBR } from "@/lib/dataBrasilia";
import { consultaEmAberto, ROTULO_STATUS_CONSULTA, rotuloConsulta, textoDoMarco, type StatusConsulta } from "@/lib/agendaMetodo";

/**
 * Os marcos da jornada do Método, para o aluno: a próxima consulta com o
 * mentor (a data, a hora e o link da chamada, que é por fora) e o histórico.
 */
export function MarcosDaJornada() {
  const { alunoId } = useAuth();
  const { data = [], isLoading, error, refetch, isFetching } = useConsultasDoAluno(alunoId);
  const aberta = consultaEmAberto(data);
  const historico = data.filter((c) => c.id !== aberta?.id);

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-base">
          <CalendarClock className="h-4 w-4 text-primary" aria-hidden="true" />
          Seus marcos com o mentor
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {isLoading ? (
          <div className="flex justify-center py-4" role="status">
            <Loader2 className="h-5 w-5 animate-spin text-primary" aria-label="Carregando os marcos" />
          </div>
        ) : error ? (
          <ErroAoCarregar oQue="os seus marcos" onTentarDeNovo={() => void refetch()} tentando={isFetching} />
        ) : (
          <>
            {aberta ? (
              <div className="space-y-2">
                <p className="text-sm font-medium">{textoDoMarco(aberta)}</p>
                {aberta.link_chamada && aberta.status !== "prevista" && (
                  <Button size="sm" variant="outline" asChild>
                    <a href={aberta.link_chamada} target="_blank" rel="noopener noreferrer">
                      Entrar na chamada
                    </a>
                  </Button>
                )}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">Nenhuma consulta marcada agora. O seu mentor combina a próxima com você.</p>
            )}
            {historico.length > 0 && (
              <ul className="space-y-1.5 border-t border-border pt-2">
                {historico.map((c) => (
                  <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                    <span>{rotuloConsulta(c.tipo).replace(/^./, (l) => l.toUpperCase())}</span>
                    <span className="flex items-center gap-2 text-xs text-muted-foreground">
                      {formatarDataBR(c.marcada_para ?? c.data_prevista, { day: "2-digit", month: "2-digit", year: "numeric" })}
                      <Badge variant="outline" className="text-[10px]">
                        {ROTULO_STATUS_CONSULTA[c.status as StatusConsulta] ?? c.status}
                      </Badge>
                    </span>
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
