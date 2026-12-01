import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Compass } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ErroAoCarregar } from "@/components/ErroAoCarregar";
import { QuestionarioMapa } from "@/components/mapa/QuestionarioMapa";
import { useMapasDoAluno, useRespostasDoMapa } from "@/components/mapa/consultasMapa";
import { faixaDaIdade, perguntasDoTamanho, type Tamanho } from "@/lib/mapa/conteudo";
import { caminhoEConquista, primeiroCheckDoMapa, type Respostas } from "@/lib/mapa/calculo";
import { mapaPendente } from "@/lib/mapa/checkRota";
import { idadeEm } from "@/lib/menorDeIdade";
import { dataBrasilia, hojeBrasilia } from "@/lib/dataBrasilia";
import { mensagemDoBanco } from "@/lib/erroDoBanco";
import { useMensalidadesConfirmadas } from "@/components/app/consultasMensalidade";
import { voltaPedeMapaNovo } from "@/lib/cicloPago";

const TAMANHOS: Tamanho[] = ["essencial", "padrao", "completo"];

/**
 * O aluno faz (ou refaz, aos 90 dias) o Mapa ARKE pelo app, no tamanho da
 * academia; o aluno do Método faz o Completo. A faixa de idade sai da data de
 * nascimento, sem perguntar. Quem já tem um Mapa recente menor (o aluno da
 * Padrão que entrou no Método) vê só as perguntas que faltam. O Mapa do lead
 * fica no lead e não acompanha a matrícula (01/12/2026).
 */
export default function AlunoMapa() {
  const { alunoId, organization, metodoArkeAtivo } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const hoje = hojeBrasilia();

  const contexto = useQuery({
    queryKey: ["mapa-contexto-aluno", alunoId, organization?.id],
    enabled: !!alunoId && !!organization?.id,
    queryFn: async () => {
      const [{ data: aluno, error: e1 }, { data: org, error: e2 }] = await Promise.all([
        supabase.from("alunos").select("data_nascimento").eq("id", alunoId!).single(),
        supabase.from("organizations").select("mapa_tamanho").eq("id", organization!.id).maybeSingle(),
      ]);
      if (e1) throw e1;
      if (e2) throw e2;
      return { nascimento: aluno.data_nascimento as string | null, tamanho: ((org?.mapa_tamanho as Tamanho | undefined) ?? "padrao") as Tamanho };
    },
  });
  const mapas = useMapasDoAluno(alunoId);
  const ultimo = mapas.data?.[0] ?? null;
  const confirmadas = useMensalidadesConfirmadas(alunoId);
  const respondidoEm = ultimo ? dataBrasilia(new Date(ultimo.respondido_em)) : null;
  const pendente =
    mapas.data && confirmadas.data
      ? mapaPendente(respondidoEm, hoje, { voltaPedeMapaNovo: voltaPedeMapaNovo(confirmadas.data, respondidoEm) })
      : undefined;
  const tamanho: Tamanho = metodoArkeAtivo ? "completo" : (contexto.data?.tamanho ?? "padrao");
  // Completar: o último Mapa é recente e menor que o tamanho de agora.
  const completar = !!ultimo && pendente === null && TAMANHOS.indexOf(ultimo.tamanho as Tamanho) < TAMANHOS.indexOf(tamanho);
  const anteriores = useRespostasDoMapa(ultimo?.id, completar);

  const faixa = useMemo(() => {
    const idade = contexto.data?.nascimento ? idadeEm(contexto.data.nascimento, hoje) : null;
    return idade == null ? null : faixaDaIdade(idade);
  }, [contexto.data?.nascimento, hoje]);

  const iniciais: Respostas = useMemo(
    () => ({ ...(completar ? (anteriores.data ?? {}) : {}), ...(faixa != null ? { "1": [faixa] } : {}) }),
    [completar, anteriores.data, faixa],
  );
  const perguntas = perguntasDoTamanho(tamanho).filter((p) => !(String(p.n) in iniciais));

  const enviar = useMutation({
    mutationFn: async (respostas: Respostas) => {
      const tudo = { ...iniciais, ...respostas };
      const { caminho, conquista } = caminhoEConquista(tudo);
      const { error } = await supabase.rpc("responder_mapa", {
        _aluno_id: alunoId!,
        _tamanho: tamanho,
        _respostas: tudo,
        _caminho: caminho ?? "",
        _primeira_conquista: conquista ?? (null as unknown as number),
        _faixa_idade: (Array.isArray(tudo["1"]) ? tudo["1"][0] : null) ?? (null as unknown as number),
        _primeiro_check: primeiroCheckDoMapa(tudo),
      });
      if (error) throw new Error(mensagemDoBanco(error, "Não foi possível enviar o Mapa. Tente de novo."));
    },
    onSuccess: () => {
      toast({ title: "Mapa enviado", description: "A equipe já pode montar o seu acompanhamento." });
      void queryClient.invalidateQueries({ queryKey: ["mapas-do-aluno", alunoId] });
      navigate("/app/evolucao");
    },
  });

  if (contexto.isLoading || mapas.isLoading || confirmadas.isLoading || (completar && anteriores.isLoading)) {
    return (
      <p className="p-6 text-center text-sm text-muted-foreground" role="status">
        Carregando...
      </p>
    );
  }
  if (contexto.error || mapas.error || confirmadas.error || anteriores.error) {
    return (
      <div className="p-4">
        <ErroAoCarregar
          oQue="o seu Mapa"
          onTentarDeNovo={() => {
            void contexto.refetch();
            void mapas.refetch();
            void confirmadas.refetch();
          }}
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-4 p-4">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Compass className="h-5 w-5 text-primary" aria-hidden="true" /> {pendente === "refazer" || pendente === "voltar" ? "Refaça o seu Mapa ARKE" : "Mapa ARKE"}
          </CardTitle>
          <p className="text-sm text-muted-foreground">
            {completar
              ? "Faltam só algumas perguntas para completar o seu Mapa."
              : "Perguntas sobre a sua rotina, o seu sono, o seu corpo e o que você busca. Leva de 3 a 15 minutos. Não há resposta certa: responda como está hoje."}
          </p>
        </CardHeader>
        <CardContent>
          <QuestionarioMapa
            perguntas={perguntas}
            academia={organization?.nome ?? "academia"}
            enviando={enviar.isPending}
            erro={enviar.error?.message ?? null}
            onEnviar={(r) => enviar.mutate(r)}
          />
        </CardContent>
      </Card>
    </div>
  );
}
