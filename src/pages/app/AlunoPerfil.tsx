import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ConsentimentoSentinela } from "@/components/sentinela/SentinelaAnamnese";
import { ConsentimentoSaude } from "@/components/privacidade/ConsentimentoSaude";
import { ConsentimentoBiometria } from "@/components/catraca/ConsentimentoBiometria";
import { ConsentimentoFotosPostural } from "@/components/privacidade/ConsentimentoFotosPostural";
import { AutorizacaoResponsavel } from "@/components/responsavel/AutorizacaoResponsavel";
import { FotoRostoCatraca } from "@/components/catraca/FotoRostoCatraca";
import { BaixarMeusDados } from "@/components/aluno/BaixarMeusDados";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { LogOut, Ruler, Droplets, Wallet, Sparkles, ShieldCheck, MapPin, BellRing } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import type { Tables } from "@/integrations/supabase/types";
import { CartaoAssinatura } from "@/components/pagamento/CartaoAssinatura";
import { PagamentosAcademia } from "@/components/pagamento/PagamentosAcademia";
import { PrestadorPagamentos } from "@/components/pagamento/PrestadorPagamentos";
import { InterruptorDeAvisos } from "@/components/aluno/InterruptorDeAvisos";
import { EnderecoAluno } from "@/components/pagamento/EnderecoAluno";
import { formatarDataBR } from "@/lib/dataBrasilia";
import { exigirGravacao } from "@/lib/gravacao";

export default function AlunoPerfil() {
  const { user, profile, organization, alunoId, signOut, planoAluno, metodoArkeAtivo } = useAuth();
  // No Método ARKE a meta de hidratação é do mentor, não do aluno (decisão
  // de 23/09/2026): lá ela faz parte de um acompanhamento prescrito. A RPC
  // recusa de qualquer forma; a tela existe para o aluno entender o porquê
  // em vez de tentar e levar um erro.
  const metaAguaEhDoMentor = planoAluno !== "free";
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [metaAguaInput, setMetaAguaInput] = useState("2000");

  const { data: metaAguaMl } = useQuery({
    queryKey: ["aluno-meta-agua", alunoId],
    queryFn: async () => {
      const { data, error } = await supabase.from("alunos").select("meta_agua_ml").eq("id", alunoId!).single();
      if (error) throw error;
      return data.meta_agua_ml;
    },
    enabled: !!alunoId,
  });

  useEffect(() => {
    if (metaAguaMl != null) setMetaAguaInput(String(metaAguaMl));
  }, [metaAguaMl]);

  const salvarMetaAgua = useMutation({
    mutationFn: async () => {
      const valor = Number(metaAguaInput);
      if (!Number.isFinite(valor) || valor < 500 || valor > 8000) {
        throw new Error("Informe um valor entre 500ml e 8000ml.");
      }
      const { error } = await supabase.rpc("atualizar_meta_agua_aluno", { _meta_ml: valor });
      if (error) throw error;
    },
    onSuccess: () => {
      toast({ title: "Meta de água atualizada!" });
      void queryClient.invalidateQueries({ queryKey: ["aluno-meta-agua", alunoId] });
    },
    onError: (error: Error) => toast({ title: "Erro ao salvar meta", description: error.message, variant: "destructive" }),
  });

  // Os lembretes automáticos de 3 e 5 dias sem treinar (aviso-retencao-aluno).
  // A preferência é da pessoa, em `profiles`, e vale para todas as academias.
  const { data: lembretesDeTreino } = useQuery({
    queryKey: ["aluno-lembretes-de-treino", user?.id],
    queryFn: async () => {
      const { data, error } = await supabase.from("profiles").select("lembretes_de_treino").eq("user_id", user!.id).single();
      if (error) throw error;
      return data.lembretes_de_treino;
    },
    enabled: !!user?.id,
  });

  const salvarLembretes = useMutation({
    mutationFn: async (ligado: boolean) => {
      await exigirGravacao(supabase.from("profiles").update({ lembretes_de_treino: ligado }).eq("user_id", user!.id).select("id"));
      return ligado;
    },
    onSuccess: (ligado) => {
      toast({ title: ligado ? "Lembretes de treino ligados" : "Lembretes de treino desligados" });
      void queryClient.invalidateQueries({ queryKey: ["aluno-lembretes-de-treino", user?.id] });
    },
    onError: (error: Error) => toast({ title: "Erro ao salvar", description: error.message, variant: "destructive" }),
  });

  // Forma de pagamento da assinatura do Método. O RLS de aluno_assinaturas
  // deixa o aluno ler só a própria linha.
  const { data: pagamento } = useQuery({
    queryKey: ["aluno-pagamento", alunoId],
    queryFn: async () => {
      const [{ data: assinatura }, { data: dadosPessoais }] = await Promise.all([
        supabase
          .from("aluno_assinaturas")
          .select("status, asaas_subscription_id, forma_pagamento, cartao_final, cartao_bandeira, cartao_recusado_em")
          .eq("aluno_id", alunoId!)
          .maybeSingle(),
        supabase.from("profiles").select("cpf, phone").eq("user_id", user!.id).maybeSingle(),
      ]);
      return { assinatura, dadosPessoais };
    },
    enabled: !!alunoId && !!user?.id,
  });

  const { data: avaliacoes = [] } = useQuery({
    queryKey: ["minhas-avaliacoes-fisicas", alunoId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("avaliacoes_fisicas")
        .select("*")
        .eq("aluno_id", alunoId!)
        .order("data_avaliacao", { ascending: false });
      if (error) throw error;
      return data as Tables<"avaliacoes_fisicas">[];
    },
    enabled: !!alunoId,
  });

  const initials = profile?.full_name
    ?.split(" ")
    .map((n) => n[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="max-w-md mx-auto space-y-4">
      <Card>
        <CardHeader className="items-center text-center">
          <Avatar className="h-20 w-20">
            <AvatarImage src={profile?.avatar_url || undefined} />
            <AvatarFallback className="text-xl">{initials || "AR"}</AvatarFallback>
          </Avatar>
          <CardTitle>{profile?.full_name || "Aluno"}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid grid-cols-1 gap-2 text-sm">
            <div className="flex justify-between gap-3 border-b border-border py-2">
              <span className="shrink-0 text-muted-foreground">Email</span>
              <span className="min-w-0 text-right font-medium [overflow-wrap:anywhere]">{user?.email}</span>
            </div>
            <div className="flex justify-between gap-3 border-b border-border py-2">
              <span className="shrink-0 text-muted-foreground">Academia</span>
              <span className="min-w-0 text-right font-medium [overflow-wrap:anywhere]">{organization?.nome ?? "—"}</span>
            </div>
          </div>
          <Button variant="destructive" className="w-full" onClick={signOut}>
            <LogOut className="mr-2 h-4 w-4" /> Sair
          </Button>
        </CardContent>
      </Card>

      {alunoId && organization?.id && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <ShieldCheck className="h-4 w-4 text-primary" /> Privacidade
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {/* Menor de idade ou sem data de nascimento: o que falta antes de autorizar. */}
            <AutorizacaoResponsavel alunoId={alunoId} organizationId={organization.id} noMetodo={metodoArkeAtivo} />
            <ConsentimentoSaude alunoId={alunoId} />
            <ConsentimentoSentinela alunoId={alunoId} organizationId={organization.id} noMetodo={metodoArkeAtivo} />
            <ConsentimentoBiometria alunoId={alunoId} organizationId={organization.id} />
            <FotoRostoCatraca alunoId={alunoId} />
            <ConsentimentoFotosPostural alunoId={alunoId} organizationId={organization.id} />
            <BaixarMeusDados />
            <p className="text-xs text-muted-foreground">
              Como a academia e o ARKE tratam os seus dados:{" "}
              <Link to="/app/ajuda/app-privacidade" className="text-primary underline underline-offset-2">
                resumo em linguagem simples
              </Link>{" "}
              e a{" "}
              <Link to="/privacidade" className="text-primary underline underline-offset-2">
                Política de Privacidade
              </Link>
              .
            </p>
          </CardContent>
        </Card>
      )}

      {alunoId && <PagamentosAcademia alunoId={alunoId} />}

      {alunoId && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <MapPin className="h-4 w-4" /> Endereço
            </CardTitle>
            <p className="text-xs text-muted-foreground">Vai na nota fiscal que a academia emite dos seus pagamentos.</p>
          </CardHeader>
          <CardContent>
            <EnderecoAluno alunoId={alunoId} podeEditar />
          </CardContent>
        </Card>
      )}

      {pagamento?.assinatura && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <Wallet className="h-4 w-4 text-emerald-600" /> Pagamento
            </CardTitle>
          </CardHeader>
          <CardContent>
            <CartaoAssinatura
              alunoId={alunoId!}
              peloProprioAluno
              assinatura={pagamento.assinatura}
              titularPadrao={{
                nome: profile?.full_name ?? "",
                email: user?.email ?? "",
                cpf: pagamento.dadosPessoais?.cpf ?? "",
                telefone: pagamento.dadosPessoais?.phone ?? "",
              }}
              onSalvo={() => void queryClient.invalidateQueries({ queryKey: ["aluno-pagamento", alunoId] })}
              onSucesso={(m) => toast({ title: "Cartão cadastrado", description: m })}
            />
            <PrestadorPagamentos className="mt-3" />
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center gap-2">
            <Droplets className="h-4 w-4 text-blue-500" /> Meta de Água Diária
          </CardTitle>
        </CardHeader>
        {metaAguaEhDoMentor ? (
          <CardContent className="space-y-1">
            <p className="text-sm font-medium">{metaAguaMl ?? 2000} ml por dia</p>
            <p className="text-xs text-muted-foreground">
              No Método ARKE quem define a sua meta de hidratação é o seu mentor. Fale com ele pelo
              chat se quiser ajustar.
            </p>
          </CardContent>
        ) : (
          <CardContent className="flex items-center gap-2">
            <Input
              type="number"
              min={500}
              max={8000}
              step={100}
              value={metaAguaInput}
              onChange={(e) => setMetaAguaInput(e.target.value)}
              className="flex-1"
              aria-label="Meta de água diária em mililitros"
            />
            <span className="text-sm text-muted-foreground">ml</span>
            <Button
              size="sm"
              disabled={salvarMetaAgua.isPending || metaAguaInput === String(metaAguaMl ?? "")}
              onClick={() => salvarMetaAgua.mutate()}
            >
              {salvarMetaAgua.isPending ? "Salvando..." : "Salvar"}
            </Button>
          </CardContent>
        )}
      </Card>

      {lembretesDeTreino != null && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <BellRing className="h-4 w-4 text-primary" /> Lembretes de treino
            </CardTitle>
          </CardHeader>
          <CardContent className="flex items-start justify-between gap-3">
            <Label htmlFor="lembretes-de-treino" className="text-sm font-normal text-muted-foreground">
              Um lembrete quando você fica 3 e 5 dias sem treinar, no celular ou por e-mail. Os avisos da sua
              matrícula, como o do atestado, continuam chegando.
            </Label>
            <Switch
              id="lembretes-de-treino"
              checked={lembretesDeTreino}
              disabled={salvarLembretes.isPending}
              onCheckedChange={(ligado) => salvarLembretes.mutate(ligado)}
            />
          </CardContent>
        </Card>
      )}

      <InterruptorDeAvisos />

      {avaliacoes.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <Ruler className="h-4 w-4" /> Histórico de Avaliações Físicas
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {avaliacoes.map((av) => (
              <div key={av.id} className="rounded-lg border border-border p-3 text-sm space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-semibold">
                    {formatarDataBR(av.data_avaliacao)}
                  </span>
                  {av.imc != null && <span className="text-xs text-muted-foreground">IMC {av.imc}</span>}
                </div>
                <div className="grid grid-cols-3 gap-2 text-xs text-muted-foreground">
                  {av.peso_kg != null && <span>Peso: {av.peso_kg}kg</span>}
                  {av.altura_cm != null && <span>Altura: {av.altura_cm}cm</span>}
                  {av.percentual_gordura != null && <span>Gordura: {av.percentual_gordura}%</span>}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
