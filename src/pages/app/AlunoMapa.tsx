import { useNavigate } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import { Compass } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ErroAoCarregar } from "@/components/ErroAoCarregar";
import { QuestionarioMapa } from "@/components/mapa/QuestionarioMapa";
import { chaveRascunho } from "@/lib/rascunho";
import SeuMapa from "@/components/aluno/SeuMapa";
import { useMapaParaResponder } from "@/components/mapa/useMapaParaResponder";
import type { Respostas } from "@/lib/mapa/calculo";
import { AVISO_TREINO_SUGERIDO, pedirTreinoSugerido } from "@/components/mapa/pedirTreinoSugerido";

/**
 * O aluno faz (ou refaz, aos 90 dias ou ao voltar depois de 3 meses sem pagar)
 * o Mapa ARKE pelo app, no tamanho da academia; o aluno do Método faz o
 * Completo. A faixa de idade sai da data de nascimento, sem perguntar. Quem já
 * tem um Mapa recente menor (o aluno da Padrão que entrou no Método) vê só as
 * perguntas que faltam. O Mapa do lead fica no lead e não acompanha a
 * matrícula (01/12/2026).
 */
export default function AlunoMapa() {
  const { alunoId, organization, metodoArkeAtivo } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const mapa = useMapaParaResponder({ alunoId, organizationId: organization?.id, completo: metodoArkeAtivo });

  const enviar = useMutation({
    mutationFn: async (respostas: Respostas) => {
      await mapa.enviarMapa(respostas);
      return pedirTreinoSugerido();
    },
    onSuccess: (treino) => {
      toast({ title: "Mapa enviado", description: treino ? AVISO_TREINO_SUGERIDO[treino] : "A equipe já pode montar o seu acompanhamento." });
      navigate("/app/evolucao");
    },
  });

  if (mapa.carregando) {
    return (
      <p className="p-6 text-center text-sm text-muted-foreground" role="status">
        Carregando...
      </p>
    );
  }
  if (mapa.erro) {
    return (
      <div className="p-4">
        <ErroAoCarregar oQue="o seu Mapa" onTentarDeNovo={mapa.tentarDeNovo} />
      </div>
    );
  }

  // No Método, o Mapa já respondido e em dia mostra o cartão com o relatório e a leitura postural, e não as perguntas de novo.
  if (metodoArkeAtivo && mapa.jaRespondido && alunoId) {
    return (
      <div className="mx-auto max-w-2xl space-y-4 p-4">
        <SeuMapa alunoId={alunoId} />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-4 p-4">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Compass className="h-5 w-5 text-primary" aria-hidden="true" />{" "}
            {mapa.pendente === "refazer" || mapa.pendente === "voltar"
              ? "Refaça o seu Mapa ARKE"
              : mapa.completar
                ? "Complete o seu Mapa ARKE"
                : "Mapa ARKE"}
          </CardTitle>
          <p className="text-sm text-muted-foreground">
            {mapa.completar
              ? "Faltam só algumas perguntas para completar o seu Mapa."
              : "Perguntas sobre a sua rotina, o seu sono, o seu corpo e o que você busca. Leva de 3 a 15 minutos. Não há resposta certa: responda como está hoje."}
          </p>
        </CardHeader>
        <CardContent>
          <QuestionarioMapa
            perguntas={mapa.perguntas}
            academia={organization?.nome ?? "academia"}
            enviando={enviar.isPending}
            chaveRascunho={alunoId ? chaveRascunho("mapa", alunoId) : null}
            erro={enviar.error?.message ?? null}
            onEnviar={(r) => enviar.mutate(r)}
          />
        </CardContent>
      </Card>
    </div>
  );
}
