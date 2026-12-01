import { useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Compass, ShieldCheck } from "lucide-react";
import { SeloMetodoArke } from "@/components/marca/MarcaAcademia";
import {
  CAIXA_CONSENTIMENTO_SAUDE,
  TEXTO_CONSENTIMENTO_SAUDE,
  VERSAO_CONSENTIMENTO_SAUDE,
} from "@/lib/consentimentoSaude";
import { emPerfilSimulado } from "@/lib/impersonation";
import { AvisoPerfilSimulado } from "@/components/AvisoPerfilSimulado";
import { PortaoConsentimento } from "@/components/responsavel/AutorizacaoResponsavel";
import { ErroAoCarregar } from "@/components/ErroAoCarregar";
import { QuestionarioMapa } from "@/components/mapa/QuestionarioMapa";
import { chaveRascunho } from "@/lib/rascunho";
import { useMapaParaResponder } from "@/components/mapa/useMapaParaResponder";
import type { Respostas } from "@/lib/mapa/calculo";
import { enviarAnamnese, MOTIVO_TAREFA_ACOLHIMENTO } from "@/lib/acolhimento";

/**
 * O acolhimento M.A.P.A.® do Método ARKE: desde 01/12/2026, é o Mapa ARKE
 * Completo (40 perguntas), e não mais o formulário de texto livre. Um Mapa só,
 * nenhuma pergunta repetida e um aceite de saúde só, no mesmo momento do
 * "Começar".
 *
 * - Quem já tem um Mapa recente menor (a Padrão do Free) responde só as
 *   perguntas que faltam.
 * - O consentimento de saúde continua gravado em `anamnese_acolhimento` (a
 *   prova, a versão, a retirada e o termo que nomeia a mentoria da ArkeFit),
 *   agora sem as respostas de texto: as respostas são as do Mapa. A linha
 *   concluída é o que fecha o portão do acolhimento.
 * - O aluno que já tinha o acolhimento antigo não passa por aqui: o portão
 *   olha a anamnese concluída, e a dele continua legível onde era lida.
 * - Se o Mapa foi gravado e o consentimento não (a conexão caiu entre os
 *   dois), a volta a esta tela pede só a autorização.
 */
export default function Onboarding() {
  const { alunoId, organization, metodoArkeAtivo, rolesLoaded, anamneseCompleta, refreshAluno } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [consentimentoAceito, setConsentimentoAceito] = useState(false);
  const simulado = emPerfilSimulado();
  const mapa = useMapaParaResponder({ alunoId, organizationId: organization?.id, completo: true });

  // Os dados vêm no `mutate`, e não pelo fechamento (regra do CLAUDE.md).
  const concluir = useMutation({
    mutationFn: async ({ respostas, consentimento }: { respostas: Respostas | null; consentimento: boolean }) => {
      if (!alunoId || !organization) throw new Error("Cadastro de aluno não encontrado");
      if (!consentimento) throw new Error("É necessário aceitar o termo de consentimento para continuar.");

      // 1. O Mapa Completo (o banco confere o menor sem o aceite do responsável).
      if (respostas) await mapa.enviarMapa(respostas);

      // 2. O consentimento de saúde, que fecha o acolhimento. Inclui, e nunca
      //    sobrescreve o concluído: ver src/lib/acolhimento.ts.
      const agora = new Date().toISOString();
      const linha = {
        organization_id: organization.id,
        aluno_id: alunoId,
        concluida_em: agora,
        consentimento_lgpd_aceito_em: agora,
        consentimento_lgpd_versao: VERSAO_CONSENTIMENTO_SAUDE,
      };
      const inserir = (l: typeof linha) => supabase.from("anamnese_acolhimento").insert(l);
      const completarSeAberta = (l: typeof linha) =>
        supabase.from("anamnese_acolhimento").update(l).eq("aluno_id", alunoId).is("concluida_em", null).select("id");
      const resultado = await enviarAnamnese(linha, { inserir, completarSeAberta });
      if (resultado === "ja_existia") return resultado;

      // 3. O acolhimento vai para a fila do mentor da ArkeFit (o dono da tarefa
      //    sai do plano do aluno, no banco), que lê o Mapa e prescreve o
      //    primeiro treino.
      const { error: tarefaError } = await supabase.from("tarefas").insert({
        organization_id: organization.id,
        aluno_id: alunoId,
        motivo: MOTIVO_TAREFA_ACOLHIMENTO,
        prioridade: "media",
        sla_prazo: new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString(),
        origem_evento: `agendar_acolhimento:${alunoId}`,
        tipo: "anamnese",
      });
      if (tarefaError && !tarefaError.message.includes("duplicate")) throw tarefaError;
      return resultado;
    },
    onSuccess: async (resultado) => {
      toast(
        resultado === "ja_existia"
          ? {
              title: "Seu acolhimento já estava registrado",
              description: "Nada foi alterado. Se quiser mudar alguma resposta, fale com o seu mentor pelo app.",
            }
          : {
              title: "Tudo pronto!",
              description: "Seu mentor da ArkeFit já recebeu o seu Mapa e vai montar o seu primeiro treino.",
            },
      );
      await refreshAluno();
      navigate("/app", { replace: true });
    },
    onError: (error: Error) => {
      toast({ title: "Não foi possível enviar", description: error.message, variant: "destructive" });
    },
  });

  // Este acolhimento é a experiência do Método ARKE. Quem chegar aqui sem o
  // Método (ou já tiver concluído) volta ao app, sem disparar a tarefa. Depois
  // de todos os hooks, para o número de hooks não mudar entre renderizações.
  if (rolesLoaded && alunoId && (!metodoArkeAtivo || anamneseCompleta)) {
    return <Navigate to="/app" replace />;
  }

  const caixaConsentimento = (
    <div className="space-y-3 rounded-lg border border-border bg-muted/40 p-3">
      <div className="flex items-center gap-2 text-primary">
        <ShieldCheck className="h-4 w-4" />
        <span className="text-xs font-semibold uppercase tracking-wide">LGPD — Dados de Saúde</span>
      </div>
      <p className="text-sm text-muted-foreground">{TEXTO_CONSENTIMENTO_SAUDE}</p>
      {/* Menor de idade ou sem data de nascimento: a caixa espera a data ou o aceite do responsável. */}
      {alunoId && organization && (
        <PortaoConsentimento alunoId={alunoId} organizationId={organization.id} proposito="saude" noMetodo>
          <div className="flex items-start gap-2 pt-1">
            <Checkbox
              id="consentimento-lgpd"
              checked={consentimentoAceito}
              onCheckedChange={(checked) => setConsentimentoAceito(checked === true)}
            />
            <Label htmlFor="consentimento-lgpd" className="text-sm font-normal leading-snug">
              {CAIXA_CONSENTIMENTO_SAUDE}
            </Label>
          </div>
        </PortaoConsentimento>
      )}
      {simulado && <AvisoPerfilSimulado />}
    </div>
  );

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <Card className="w-full max-w-2xl">
        <CardHeader>
          <div className="flex flex-wrap items-center gap-2 text-primary">
            <Compass className="h-5 w-5" />
            <span className="text-xs font-semibold uppercase tracking-wide">M.A.P.A.® — Descobrir</span>
            <SeloMetodoArke className="ml-auto" />
          </div>
          <CardTitle className="mt-3">
            {mapa.jaRespondido ? "Falta só a sua autorização" : mapa.completar ? "Complete o seu Mapa ARKE" : "Seu Mapa ARKE"}
          </CardTitle>
          <p className="text-sm text-muted-foreground">
            {mapa.jaRespondido
              ? "O seu Mapa ARKE já está respondido. Autorize o uso dos seus dados de saúde para o seu mentor da ArkeFit montar o seu plano."
              : mapa.completar
                ? "Você já respondeu parte do Mapa. Faltam só algumas perguntas para o seu mentor da ArkeFit montar o seu plano."
                : "Antes de montarmos o seu plano, queremos te conhecer: a sua rotina, o seu sono, o seu corpo, a sua alimentação e o que você busca. Não há resposta certa: responda como está hoje."}
          </p>
        </CardHeader>
        <CardContent className="space-y-4">
          {mapa.carregando ? (
            <p className="text-center text-sm text-muted-foreground" role="status">
              Carregando...
            </p>
          ) : mapa.erro ? (
            <ErroAoCarregar oQue="o seu Mapa" onTentarDeNovo={mapa.tentarDeNovo} />
          ) : mapa.jaRespondido ? (
            <>
              {caixaConsentimento}
              <Button
                className="w-full"
                disabled={concluir.isPending || !consentimentoAceito || simulado}
                onClick={() => concluir.mutate({ respostas: null, consentimento: consentimentoAceito })}
              >
                Concluir
              </Button>
            </>
          ) : (
            <QuestionarioMapa
              perguntas={mapa.perguntas}
              academia={organization?.nome ?? "academia"}
              antesDeComecar={caixaConsentimento}
              podeComecar={consentimentoAceito && !simulado}
              enviando={concluir.isPending}
              erro={concluir.error?.message ?? null}
              rotuloEnviar="Concluir o acolhimento"
              chaveRascunho={alunoId ? chaveRascunho("acolhimento-mapa", alunoId) : null}
              onEnviar={(respostas) => concluir.mutate({ respostas, consentimento: consentimentoAceito })}
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
