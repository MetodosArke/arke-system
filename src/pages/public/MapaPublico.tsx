import { Suspense, useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { linhaDoAceiteDoDia } from "@/lib/consentimentoMapa";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Compass, ScanLine } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ErroAoCarregar } from "@/components/ErroAoCarregar";
import { Turnstile } from "@/components/public/Turnstile";
import { QuestionarioMapa } from "@/components/mapa/QuestionarioMapa";
import { perguntasDoTamanho } from "@/lib/mapa/conteudo";
import type { Respostas } from "@/lib/mapa/calculo";
import { quemRetorna, type LeituraDoMapa } from "@/lib/mapa/autoleitura";
import { mensagemDeErroEdge } from "@/lib/erroEdge";
import { paginaPreguicosa } from "@/lib/carregamentoPreguicoso";

// A leitura traz o motor (e, por ele, o MediaPipe), e a prévia traz a Roda:
// só baixam quando a pessoa chega lá.
const AutoleituraPostural = paginaPreguicosa(() => import("@/components/mapa/AutoleituraPostural"));
const PreviaDoMapa = paginaPreguicosa(() => import("@/components/mapa/PreviaDoMapa"));

const TURNSTILE_SITE_KEY: string | undefined = import.meta.env.VITE_TURNSTILE_SITE_KEY || undefined;

const Carregando = ({ texto }: { texto: string }) => (
  <p className="text-center text-sm text-muted-foreground" role="status">
    {texto}
  </p>
);

/**
 * O link público do Mapa ARKE (`/#/mapa/<slug>?origem=<texto>`): a página com
 * o nome da academia, o nome e o telefone, o botão "Começar" com a linha do
 * aceite logo acima, e a Essencial. A edge function `mapa-publico` grava o
 * lead em `novo` e o Mapa. "Até 17" encerra com o recado do responsável.
 *
 * Depois do envio (01/12/2026): o convite da autoleitura postural (opcional,
 * com o token de uso único que a gravação devolveu) e a prévia na hora, com o
 * Índice, a Roda e, com a leitura, o desenho e os achados.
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
  const [fim, setFim] = useState<"convite" | "leitura" | "previa" | "menor" | null>(null);
  const [respondidas, setRespondidas] = useState<Respostas | null>(null);
  const [leituraToken, setLeituraToken] = useState<string | null>(null);
  const [leitura, setLeitura] = useState<LeituraDoMapa | null>(null);
  // O interruptor da estimativa do corpo por foto: a edge function o devolve ao gravar a leitura.
  const [estimativaVisivel, setEstimativaVisivel] = useState(false);

  // O token do captcha é de uso único: depois de cada envio, outro widget.
  const novoCaptcha = () => {
    if (!TURNSTILE_SITE_KEY) return;
    setCaptchaToken(null);
    setCaptchaVersao((v) => v + 1);
  };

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
      const { data, error } = await supabase.functions.invoke<{ ok?: boolean; error?: string; menor?: boolean; leitura_token?: string | null }>(
        "mapa-publico",
        { body: { slug, nome, telefone, origem, dia: codigoDia ?? undefined, respostas, captcha_token: captchaToken ?? undefined } },
      );
      if (error) {
        const mensagem = await mensagemDeErroEdge(error, "Não foi possível enviar agora. Tente de novo em instantes.");
        if (/responsável/.test(mensagem)) return { fim: "menor" as const, token: null };
        throw new Error(mensagem);
      }
      if (data?.error) throw new Error(data.error);
      return { fim: data?.leitura_token ? ("convite" as const) : ("previa" as const), token: data?.leitura_token ?? null };
    },
    onSuccess: (r, respostas) => {
      setRespondidas(respostas);
      setLeituraToken(r.token);
      setFim(r.fim);
      novoCaptcha();
    },
    onError: novoCaptcha,
  });

  const enviarLeitura = useMutation({
    mutationFn: async (l: LeituraDoMapa) => {
      if (TURNSTILE_SITE_KEY && !captchaToken) throw new Error("Aguarde a verificação de segurança terminar.");
      const { data, error } = await supabase.functions.invoke<{ ok?: boolean; error?: string; estimativa_visivel?: boolean }>("mapa-publico", {
        body: { acao: "leitura", token: leituraToken, leitura: l, captcha_token: captchaToken ?? undefined },
      });
      if (error) throw new Error(await mensagemDeErroEdge(error, "Não foi possível enviar a leitura agora. Tente de novo em instantes."));
      if (data?.error) throw new Error(data.error);
      return { l, visivel: data?.estimativa_visivel === true };
    },
    onSuccess: ({ l, visivel }) => {
      setLeitura(l);
      setEstimativaVisivel(visivel);
      setFim("previa");
    },
    onError: novoCaptcha,
  });

  const conteudo = () => {
    if (academia.isLoading || dia.isLoading) return <Carregando texto="Carregando..." />;
    if (academia.error) return <ErroAoCarregar oQue="a academia" onTentarDeNovo={() => void academia.refetch()} />;
    if (dia.error) return <ErroAoCarregar oQue="o dia de avaliações" onTentarDeNovo={() => void dia.refetch()} />;
    if (codigoDia && !dia.data) return <p className="text-sm text-muted-foreground">Este dia de avaliações não está mais ativo. Fale com a equipe da ArkeFit.</p>;
    if (!academia.data) return <p className="text-sm text-muted-foreground">Este link não está mais ativo. Fale com quem te enviou.</p>;
    const quem = quemRetorna(academia.data.nome, !!dia.data);
    if (fim === "menor") return <p className="text-sm">Responda junto com a equipe, com o seu responsável.</p>;
    if (fim === "convite") {
      return (
        <div className="space-y-3">
          <p className="text-sm font-semibold">Respostas enviadas!</p>
          <p className="text-sm">
            Quer completar com a leitura da sua postura? Leva 2 minutos, pelo seu celular. As fotos não saem do seu aparelho: guardamos só os
            pontos do corpo.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => setFim("leitura")}>
              <ScanLine className="mr-1.5 h-4 w-4" aria-hidden="true" /> Fazer agora
            </Button>
            <Button variant="outline" onClick={() => setFim("previa")}>
              Agora não
            </Button>
          </div>
        </div>
      );
    }
    if (fim === "leitura") {
      return (
        <Suspense fallback={<Carregando texto="Abrindo a leitura..." />}>
          <AutoleituraPostural
            quem={quem}
            verificacao={TURNSTILE_SITE_KEY ? <Turnstile key={captchaVersao} siteKey={TURNSTILE_SITE_KEY} onToken={setCaptchaToken} /> : null}
            enviando={enviarLeitura.isPending}
            erro={enviarLeitura.error?.message ?? null}
            onEnviar={(l) => enviarLeitura.mutate(l)}
            onPular={() => setFim("previa")}
          />
        </Suspense>
      );
    }
    if (fim === "previa" && respondidas) {
      return (
        <Suspense fallback={<Carregando texto="Montando a sua prévia..." />}>
          <PreviaDoMapa respostas={respondidas} quem={quem} leitura={leitura} estimativaVisivel={estimativaVisivel} />
        </Suspense>
      );
    }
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
            {dia.data ? ` com ${dia.data.parceira}` : ""}
          </CardTitle>
          <p className="text-sm text-muted-foreground">Onze perguntas rápidas para a equipe entender o que você busca e como te acompanhar.</p>
        </CardHeader>
        <CardContent>{conteudo()}</CardContent>
      </Card>
    </div>
  );
}
