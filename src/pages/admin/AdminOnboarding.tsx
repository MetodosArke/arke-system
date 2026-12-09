import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { mensagemDeErroEdge } from "@/lib/erroEdge";
import { ETAPAS, type EtapaOnboarding } from "@/lib/onboardingAcademia";
import { useOnboardingAcademia } from "@/hooks/useOnboardingAcademia";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { CheckCircle2, ChevronDown, Circle, Clock, PartyPopper, Rocket } from "lucide-react";
import { cn } from "@/lib/utils";
import { EtapaDados } from "@/components/admin/onboarding/EtapaDados";
import { EtapaRecebimentos } from "@/components/admin/onboarding/EtapaRecebimentos";
import { EtapaPlanos } from "@/components/admin/onboarding/EtapaPlanos";
import { EtapaEquipe } from "@/components/admin/onboarding/EtapaEquipe";
import { EtapaAlunos } from "@/components/admin/onboarding/EtapaAlunos";
import { EtapaContrato } from "@/components/admin/onboarding/EtapaContrato";
import { ParceriaAutonomo } from "@/components/admin/ParceriaAutonomo";
import { BalancoAcademia } from "@/components/admin/BalancoAcademia";
import { SuporteBotao } from "@/components/admin/onboarding/SuporteBotao";
import { AssistenteImplantacao, EvasaoAnterior, Lancamento, PrimeiraEntrada } from "@/components/admin/onboarding/PosConfiguracao";
import { chaveImplantacao, useImplantacaoAcademia } from "@/hooks/useImplantacaoAcademia";
import { tituloEtapa as nomeDaEtapa } from "@/lib/implantacao";

/**
 * A implantação da academia, do primeiro acesso à primeira entrada.
 *
 * As seis etapas da configuração (Rodada 4) podem ser feitas em qualquer
 * ordem e retomadas depois; o que está pronto é lido do banco. O painel
 * funciona desde o primeiro dia (decisão D5), mas alunos no app e cobranças só
 * começam quando o gestor conclui — e aí nasce a mensalidade B2B no Asaas.
 * Depois vêm a primeira entrada e o lançamento, com o kit para chamar todos os
 * alunos (semana 2 do plano dos agentes, 03/10/2026): o assistente de
 * implantação acompanha tudo de hora em hora e manda o próximo passo.
 */
export default function AdminOnboarding() {
  const { organization, organizationRole, hasRole, refreshOrganization } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { status, percentual, proxima, minutos, tudoPronto, isLoading } = useOnboardingAcademia();
  const imp = useImplantacaoAcademia();
  const [aberta, setAberta] = useState<EtapaOnboarding | null>(null);
  const podeEditar = organizationRole === "gestor" || hasRole("admin_arke") || hasRole("superadmin");
  const concluido = !!organization?.onboardingCompleted;
  // O profissional autônomo trabalha sozinho: a etapa de equipe vira a parceria, que é opcional.
  const autonomo = organization?.tipo === "profissional_autonomo";
  const tituloEtapa = (etapa: EtapaOnboarding, titulo: string) =>
    autonomo && etapa === "equipe" ? "Parceria (opcional)" : autonomo && etapa === "dados" ? "Seus dados" : titulo;

  // Abre na primeira etapa pendente.
  useEffect(() => {
    if (aberta === null && proxima) setAberta(proxima);
  }, [proxima, aberta]);

  const recarregar = () => {
    void queryClient.invalidateQueries({ queryKey: ["onboarding-academia", organization?.id] });
    void queryClient.invalidateQueries({ queryKey: chaveImplantacao(organization?.id) });
  };

  const concluir = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc("concluir_onboarding_organizacao", { _organization_id: organization!.id });
      if (error) throw error;
      // A mensalidade B2B nasce aqui. Falha nela não desfaz a conclusão: os
      // alunos já podem entrar, e a ArkeFit cria a assinatura pela Visão Master.
      const { data: b2b, error: erroB2b } = await supabase.functions.invoke<{ sem_cobranca?: boolean }>("asaas-assinatura-b2b", {
        body: { organization_id: organization!.id },
      });
      if (erroB2b) return { aviso: await mensagemDeErroEdge(erroB2b, "A mensalidade será iniciada pela ArkeFit."), semCobranca: false };
      return { aviso: null, semCobranca: !!b2b?.sem_cobranca };
    },
    onSuccess: async ({ aviso, semCobranca }) => {
      toast({
        title: "Tudo pronto! Alunos liberados no app.",
        description: aviso
          ? `Sobre a mensalidade do ARKE: ${aviso}`
          : semCobranca
            ? "Sem mensalidade do ARKE para esta organização."
            : "A mensalidade do ARKE começa hoje; a fatura chega no e-mail da academia.",
      });
      await refreshOrganization();
      recarregar();
    },
    onError: (e: Error) => toast({ title: "Ainda falta alguma etapa", description: e.message, variant: "destructive" }),
  });

  const conteudo = (etapa: EtapaOnboarding) => {
    switch (etapa) {
      case "dados":
        return <EtapaDados onSalvo={recarregar} />;
      case "recebimentos":
        return <EtapaRecebimentos onSalvo={recarregar} />;
      case "planos":
        return <EtapaPlanos onSalvo={recarregar} />;
      case "equipe":
        return autonomo ? <ParceriaAutonomo aoMudar={recarregar} /> : <EtapaEquipe onSalvo={recarregar} />;
      case "alunos":
        return <EtapaAlunos />;
      case "contrato":
        return <EtapaContrato onSalvo={recarregar} />;
    }
  };

  return (
    <div className="space-y-4 max-w-2xl mx-auto pb-16">
      <div className="flex items-center gap-2">
        <Rocket className="h-5 w-5 text-primary" />
        <h1 className="text-xl font-bold">{autonomo ? "Implantação do seu painel" : "Implantação da academia"}</h1>
      </div>

      {imp.implantacao && (
        <Card>
          <CardContent className="py-4 space-y-2">
            <div className="flex items-center justify-between text-sm gap-2">
              <span className="font-medium">
                {imp.feitas} de {imp.total} etapas da implantação
              </span>
              {imp.proxima && <span className="text-xs text-muted-foreground">Próximo passo: {nomeDaEtapa(imp.proxima.etapa)}</span>}
            </div>
            <Progress value={imp.percentual} />
            <p className="text-xs text-muted-foreground">
              {imp.implantacao.concluida_em
                ? "Implantação concluída. Você pode voltar a qualquer etapa para ajustar."
                : autonomo
                  ? "Da configuração ao primeiro aluno no app. Os alunos entram no app quando a configuração estiver pronta."
                  : "Da configuração à primeira entrada de um aluno. Os alunos entram no app quando a configuração estiver pronta, e o kit para chamar todos sai depois da primeira entrada."}
            </p>
          </CardContent>
        </Card>
      )}

      <h2 className="text-sm font-semibold text-muted-foreground pt-1">Configuração</h2>

      {concluido ? (
        <Card className="border-emerald-500/40 bg-emerald-500/5">
          <CardContent className="py-4 flex items-start gap-3">
            <PartyPopper className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
            <div className="text-sm">
              <p className="font-medium">Configuração concluída — os alunos já usam o app.</p>
              <p className="text-muted-foreground text-xs">Você pode voltar a qualquer etapa para ajustar.</p>
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="py-4 space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span className="font-medium">Configuração: {percentual}% concluída</span>
              {minutos > 0 && (
                <span className="text-xs text-muted-foreground flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5" /> cerca de {minutos} min para terminar
                </span>
              )}
            </div>
            <Progress value={percentual} />
            <p className="text-xs text-muted-foreground">
              O painel já funciona. Os alunos entram no app e as cobranças começam quando todas as etapas estiverem prontas.
            </p>
          </CardContent>
        </Card>
      )}

      {!podeEditar && <p className="text-sm text-muted-foreground">Só o gestor da academia altera a configuração.</p>}

      {isLoading && <p className="text-sm text-muted-foreground">Carregando...</p>}

      <ol className="space-y-2">
        {ETAPAS.map((e, i) => {
          const s = status.find((x) => x.etapa === e.etapa);
          const feita = !!s?.concluida;
          const expandida = aberta === e.etapa;
          return (
            <li key={e.etapa}>
              <Card className={cn(expandida && "border-primary/50")}>
                <button
                  type="button"
                  className="w-full flex items-center gap-3 px-4 py-3 text-left"
                  aria-expanded={expandida}
                  onClick={() => setAberta(expandida ? null : e.etapa)}
                >
                  {feita ? (
                    <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" aria-label="Concluída" />
                  ) : (
                    <Circle className="h-5 w-5 text-muted-foreground shrink-0" aria-label="Pendente" />
                  )}
                  <span className="flex-1 min-w-0">
                    <span className="text-sm font-medium block">
                      {i + 1}. {tituloEtapa(e.etapa, e.titulo)}
                      {!feita && proxima === e.etapa && <span className="ml-2 text-[11px] text-primary font-normal">próximo passo</span>}
                    </span>
                    <span className="text-xs text-muted-foreground block truncate">{s?.detalhe ?? e.resumo}</span>
                  </span>
                  {!feita && <span className="text-[11px] text-muted-foreground shrink-0">~{e.minutos} min</span>}
                  <ChevronDown className={cn("h-4 w-4 text-muted-foreground transition-transform", expandida && "rotate-180")} />
                </button>
                {expandida && podeEditar && (
                  <CardContent className="pt-0 space-y-3">
                    {conteudo(e.etapa)}
                    <SuporteBotao contexto={`${organization?.nome ?? "academia"} — ${e.titulo}`} />
                  </CardContent>
                )}
              </Card>
            </li>
          );
        })}
      </ol>

      {!concluido && podeEditar && (
        <div className="space-y-1">
          <p className="text-sm font-medium">7. Liberar o app</p>
          <Button className="w-full" size="lg" disabled={!tudoPronto || concluir.isPending} onClick={() => concluir.mutate()}>
            {concluir.isPending ? "Liberando..." : tudoPronto ? "Concluir e liberar o app para os alunos" : "Conclua as etapas para liberar"}
          </Button>
        </div>
      )}

      {/* Opcional: fora das etapas e do "Liberar o app", para nunca travar a implantação. */}
      {organizationRole === "gestor" && organization?.id && <BalancoAcademia organizationId={organization.id} />}

      {imp.implantacao && (
        <>
          <h2 className="text-sm font-semibold text-muted-foreground pt-2">Depois da configuração</h2>
          <PrimeiraEntrada etapas={imp.etapas} autonomo={autonomo} />
          <Lancamento implantacao={imp.implantacao} autonomo={autonomo} />
          <EvasaoAnterior implantacao={imp.implantacao} podeEditar={podeEditar} />
          <AssistenteImplantacao implantacao={imp.implantacao} />
        </>
      )}
    </div>
  );
}
