import { useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { linhaDoAceiteDoDia } from "@/lib/consentimentoMapa";
import { useMutation, useQuery } from "@tanstack/react-query";
import { CheckCircle2, Compass } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ErroAoCarregar } from "@/components/ErroAoCarregar";
import { Turnstile } from "@/components/public/Turnstile";
import { QuestionarioMapa } from "@/components/mapa/QuestionarioMapa";
import { perguntasDoTamanho } from "@/lib/mapa/conteudo";
import type { Respostas } from "@/lib/mapa/calculo";
import { mensagemDeErroEdge } from "@/lib/erroEdge";

const TURNSTILE_SITE_KEY: string | undefined = import.meta.env.VITE_TURNSTILE_SITE_KEY || undefined;

/**
 * O link público do Mapa ARKE (`/#/mapa/<slug>?origem=<texto>`): a página com
 * o nome da academia, o nome e o telefone, o botão "Começar" com a linha do
 * aceite logo acima, e a Essencial. A edge function `mapa-publico` grava o
 * lead em `novo` e o Mapa. "Até 17" encerra com o recado do responsável.
 */
export default function MapaPublico() {
  const { slug } = useParams<{ slug: string }>();
  const [busca] = useSearchParams();
  const origem = busca.get("origem");
  // O dia de avaliações numa academia parceira (Módulo Parceiro, 01/12/2026):
  // `?dia=<código>` marca o lead com a parceira e mostra a linha do aceite
  // com o nome dela (quem vê o nome e a adesão).
  const codigoDia = (busca.get("dia") ?? "").trim().toLowerCase() || null;
  const [nome, setNome] = useState("");
  const [telefone, setTelefone] = useState("");
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [captchaVersao, setCaptchaVersao] = useState(0);
  const [fim, setFim] = useState<"ok" | "menor" | null>(null);

  const academia = useQuery({
    queryKey: ["mapa-publico-academia", slug],
    enabled: !!slug,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("obter_organizacao_publica", { _slug: slug! });
      if (error) throw error;
      return (data?.[0] as { nome: string } | undefined) ?? null;
    },
  });

  const dia = useQuery({
    queryKey: ["mapa-publico-dia", codigoDia],
    enabled: !!codigoDia,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("obter_dia_avaliacao_publico", { _codigo: codigoDia! });
      if (error) throw error;
      return data?.[0] ?? null;
    },
  });

  const enviar = useMutation({
    mutationFn: async (respostas: Respostas) => {
      if (TURNSTILE_SITE_KEY && !captchaToken) throw new Error("Aguarde a verificação de segurança terminar.");
      const { data, error } = await supabase.functions.invoke<{ ok?: boolean; error?: string; menor?: boolean }>("mapa-publico", {
        body: { slug, nome, telefone, origem, dia: codigoDia ?? undefined, respostas, captcha_token: captchaToken ?? undefined },
      });
      if (error) {
        const mensagem = await mensagemDeErroEdge(error, "Não foi possível enviar agora. Tente de novo em instantes.");
        if (/responsável/.test(mensagem)) return "menor" as const;
        throw new Error(mensagem);
      }
      if (data?.error) throw new Error(data.error);
      return "ok" as const;
    },
    onSuccess: (r) => setFim(r),
    onError: () => {
      if (TURNSTILE_SITE_KEY) {
        setCaptchaToken(null);
        setCaptchaVersao((v) => v + 1);
      }
    },
  });

  const conteudo = () => {
    if (academia.isLoading || dia.isLoading) {
      return (
        <p className="text-center text-sm text-muted-foreground" role="status">
          Carregando...
        </p>
      );
    }
    if (academia.error) return <ErroAoCarregar oQue="a academia" onTentarDeNovo={() => void academia.refetch()} />;
    if (dia.error) return <ErroAoCarregar oQue="o dia de avaliações" onTentarDeNovo={() => void dia.refetch()} />;
    if (codigoDia && !dia.data) return <p className="text-sm text-muted-foreground">Este dia de avaliações não está mais ativo. Fale com a equipe da ArkeFit.</p>;
    if (!academia.data) return <p className="text-sm text-muted-foreground">Este link não está mais ativo. Fale com a academia.</p>;
    if (fim === "ok") {
      return (
        <p className="flex items-start gap-2 text-sm">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden="true" /> Obrigado! A equipe da {academia.data.nome} vai olhar as
          suas respostas e falar com você.
        </p>
      );
    }
    if (fim === "menor") return <p className="text-sm">Responda na academia, com o seu responsável.</p>;
    const telefoneOk = telefone.replace(/\D/g, "").length >= 10;
    return (
      <QuestionarioMapa
        perguntas={perguntasDoTamanho("essencial")}
        academia={academia.data.nome}
        linhaAceite={dia.data ? linhaDoAceiteDoDia(academia.data.nome, dia.data.parceira) : undefined}
        podeComecar={nome.trim().length >= 2 && telefoneOk}
        antesDeComecar={
          <div className="space-y-3">
            <div className="space-y-1">
              <Label htmlFor="mapa-nome">Seu nome</Label>
              <Input id="mapa-nome" autoComplete="name" value={nome} onChange={(e) => setNome(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="mapa-telefone">Telefone com DDD</Label>
              <Input id="mapa-telefone" type="tel" autoComplete="tel" value={telefone} onChange={(e) => setTelefone(e.target.value)} />
            </div>
          </div>
        }
        depoisDasPerguntas={TURNSTILE_SITE_KEY ? <Turnstile key={captchaVersao} siteKey={TURNSTILE_SITE_KEY} onToken={setCaptchaToken} /> : null}
        enviando={enviar.isPending}
        erro={enviar.error?.message ?? null}
        onEnviar={(r) => enviar.mutate(r)}
      />
    );
  };

  return (
    <div className="min-h-screen bg-background px-4 py-8">
      <Card className="mx-auto max-w-xl">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Compass className="h-5 w-5 text-primary" aria-hidden="true" /> Mapa ARKE{academia.data ? ` · ${academia.data.nome}` : ""}
            {dia.data ? ` na ${dia.data.parceira}` : ""}
          </CardTitle>
          <p className="text-sm text-muted-foreground">Dez perguntas rápidas para a academia entender o que você busca e como te acompanhar.</p>
        </CardHeader>
        <CardContent>{conteudo()}</CardContent>
      </Card>
    </div>
  );
}
