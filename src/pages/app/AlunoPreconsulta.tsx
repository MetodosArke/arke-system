import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, CalendarClock, CheckCircle2, Loader2, PersonStanding } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ErroAoCarregar } from "@/components/ErroAoCarregar";
import { AvisoPerfilSimulado } from "@/components/AvisoPerfilSimulado";
import AutoleituraPostural from "@/components/mapa/AutoleituraPostural";
import { EstimativaParaAPessoa } from "@/components/mapa/EstimativaParaAPessoa";
import { useEstimativaVisivel } from "@/hooks/useEstimativaVisivel";
import { preconsultaPreenchida, useConsultasDoAluno, usePreconsultaDoAluno } from "@/components/metodo/consultasMetodo";
import { emPerfilSimulado } from "@/lib/impersonation";
import { preconsultaAberta, textoDoMarco } from "@/lib/agendaMetodo";
import { medirLeitura } from "@/lib/leituraPostural";
import type { LeituraDoMapa } from "@/lib/mapa/autoleitura";
import type { Json } from "@/integrations/supabase/types";

const ESCALA = [
  { valor: 1, rotulo: "Muito baixa" },
  { valor: 2, rotulo: "Baixa" },
  { valor: 3, rotulo: "Média" },
  { valor: 4, rotulo: "Boa" },
  { valor: 5, rotulo: "Muito boa" },
];

/** Lê o número digitado do jeito brasileiro ("82,5") ou com ponto. */
function lerNumero(texto: string): number | null {
  const t = texto.trim().replace(",", ".");
  if (!t) return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

/**
 * O protocolo pré-consulta (D-3) do Método: três itens para o mentor chegar à
 * consulta sabendo como foi o caminho. Substitui o formulário de fora: nada
 * sai para ferramenta externa.
 *
 * 1. o peso (e a cintura, se quiser);
 * 2. a leitura postural refeita no celular, opcional (a foto não sai do
 *    aparelho);
 * 3. 5 perguntas curtas, a primeira "Como está sendo seguir seu plano?".
 *
 * Grava pelas funções do banco, que conferem o aluno e recusam o perfil
 * simulado. O que tem saúde (energia, sono) fica só com o mentor.
 */
export default function AlunoPreconsulta() {
  const { consultaId } = useParams<{ consultaId: string }>();
  const { alunoId } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const simulado = emPerfilSimulado();
  const { data: consultas, isLoading, error, refetch, isFetching } = useConsultasDoAluno(alunoId);
  const { data: pre, isLoading: carregandoPre } = usePreconsultaDoAluno(consultaId);
  const consulta = consultas?.find((c) => c.id === consultaId) ?? null;
  const aberta = preconsultaAberta(consulta);

  const [peso, setPeso] = useState("");
  const [cintura, setCintura] = useState("");
  const [comoEsta, setComoEsta] = useState("");
  const [conquistas, setConquistas] = useState("");
  const [dificuldades, setDificuldades] = useState("");
  const [energia, setEnergia] = useState<number | null>(null);
  const [sono, setSono] = useState<number | null>(null);
  const [lendoPostura, setLendoPostura] = useState(false);
  const [erroLeitura, setErroLeitura] = useState<string | null>(null);
  // A silhueta da leitura que acabou de ser enviada: a estimativa do corpo sai dela, no aparelho, com o interruptor ligado.
  const [silhuetaDaLeitura, setSilhuetaDaLeitura] = useState<LeituraDoMapa["silhueta"]>(null);
  const estimativaVisivel = useEstimativaVisivel();

  // O que já foi preenchido volta para o formulário (dá para completar depois).
  useEffect(() => {
    if (!pre) return;
    setPeso(pre.peso_kg != null ? String(pre.peso_kg).replace(".", ",") : "");
    setCintura(pre.cintura_cm != null ? String(pre.cintura_cm).replace(".", ",") : "");
    setComoEsta(pre.como_esta ?? "");
    setConquistas(pre.conquistas ?? "");
    setDificuldades(pre.dificuldades ?? "");
    setEnergia(pre.energia);
    setSono(pre.sono);
  }, [pre]);

  const atualizar = () => {
    void queryClient.invalidateQueries({ queryKey: ["preconsulta-aluno", consultaId] });
    void queryClient.invalidateQueries({ queryKey: ["painel-score-metodo", alunoId] });
  };

  const salvar = useMutation({
    mutationFn: async (f: {
      peso: number | null;
      cintura: number | null;
      comoEsta: string;
      conquistas: string;
      dificuldades: string;
      energia: number | null;
      sono: number | null;
    }) => {
      const { error } = await supabase.rpc("responder_preconsulta", {
        _consulta_id: consultaId!,
        _peso_kg: f.peso ?? undefined,
        _cintura_cm: f.cintura ?? undefined,
        _como_esta: f.comoEsta || undefined,
        _conquistas: f.conquistas || undefined,
        _dificuldades: f.dificuldades || undefined,
        _energia: f.energia ?? undefined,
        _sono: f.sono ?? undefined,
      });
      if (error) throw new Error(error.code === "P0001" ? error.message : "Não foi possível salvar a pré-consulta.");
    },
    onSuccess: () => {
      toast({ title: "Pré-consulta salva", description: "O seu mentor vai ler antes da consulta." });
      atualizar();
      navigate("/app");
    },
    onError: (e: Error) => toast({ title: "Não foi possível salvar", description: e.message, variant: "destructive" }),
  });

  const gravarLeitura = useMutation({
    mutationFn: async (leitura: LeituraDoMapa) => {
      const { error } = await supabase.rpc("gravar_autoleitura_preconsulta", {
        _consulta_id: consultaId!,
        _versao_regra: leitura.versao_regra,
        _medidas: { lista: medirLeitura(leitura.pontos) } as unknown as Json,
        _achados: leitura.achados as unknown as Json,
        _pontos: leitura.pontos as unknown as Json,
        _silhueta: (leitura.silhueta ?? null) as unknown as Json,
      });
      if (error) throw new Error(error.code === "P0001" ? error.message : "Não foi possível guardar a leitura.");
    },
    onSuccess: (_, leitura) => {
      setLendoPostura(false);
      setErroLeitura(null);
      setSilhuetaDaLeitura(leitura.silhueta);
      toast({ title: "Leitura postural guardada", description: "Só os pontos do corpo saíram do aparelho." });
      atualizar();
    },
    onError: (e: Error) => setErroLeitura(e.message),
  });

  if (isLoading || carregandoPre) {
    return (
      <div className="flex justify-center py-10" role="status">
        <Loader2 className="h-6 w-6 animate-spin text-primary" aria-label="Carregando a pré-consulta" />
      </div>
    );
  }
  if (error) return <ErroAoCarregar oQue="a sua consulta" onTentarDeNovo={() => void refetch()} tentando={isFetching} />;

  const voltar = (
    <Button variant="ghost" size="sm" onClick={() => navigate("/app")}>
      <ArrowLeft className="mr-1.5 h-4 w-4" aria-hidden="true" /> Voltar
    </Button>
  );

  if (!consulta || !aberta) {
    return (
      <div className="mx-auto max-w-2xl space-y-3">
        {voltar}
        <Card>
          <CardContent className="pt-6 text-sm text-muted-foreground">
            A pré-consulta abre 3 dias antes da consulta marcada com o seu mentor. Quando chegar a hora, ela aparece na sua tela inicial.
          </CardContent>
        </Card>
      </div>
    );
  }

  const completo = comoEsta.trim() && energia != null && sono != null;

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      {voltar}
      <div className="space-y-1">
        <h1 className="text-xl font-semibold">Prepare a sua consulta</h1>
        <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
          <CalendarClock className="h-4 w-4 text-primary" aria-hidden="true" />
          {textoDoMarco(consulta)}
        </p>
        {preconsultaPreenchida(pre) && (
          <p className="flex items-center gap-1.5 text-sm text-success">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> Já preparada. Você pode ajustar até a consulta.
          </p>
        )}
      </div>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">1. Atualize o seu peso</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="pre-peso">Peso (kg)</Label>
            <Input id="pre-peso" inputMode="decimal" placeholder="Ex.: 72,5" value={peso} onChange={(e) => setPeso(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pre-cintura">Cintura (cm), se quiser</Label>
            <Input id="pre-cintura" inputMode="decimal" placeholder="Ex.: 84" value={cintura} onChange={(e) => setCintura(e.target.value)} />
          </div>
          <p className="text-xs text-muted-foreground sm:col-span-2">O peso fica com o seu mentor para a consulta. Ele não entra no seu score.</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <PersonStanding className="h-4 w-4 text-primary" aria-hidden="true" />
            2. Refaça a leitura postural (opcional)
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {pre?.leitura_postural_id && !lendoPostura && (
            <p className="flex items-center gap-1.5 text-sm text-success">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> Leitura feita para esta consulta.
            </p>
          )}
          {lendoPostura ? (
            <AutoleituraPostural
              quem="o seu mentor ARKE"
              aceite="A leitura usa o consentimento de saúde que você já deu no Método. As fotos são lidas neste aparelho e não saem dele: vão ao seu mentor só os pontos do corpo e as medidas."
              rotuloEnviar="Enviar a leitura"
              corpo={{ peso_kg: lerNumero(peso) }}
              enviando={gravarLeitura.isPending}
              erro={erroLeitura}
              onEnviar={(l) => gravarLeitura.mutate(l)}
              onPular={() => setLendoPostura(false)}
            />
          ) : (
            <>
              {estimativaVisivel.data === true && silhuetaDaLeitura && <EstimativaParaAPessoa silhueta={silhuetaDaLeitura} />}
              <Button variant="outline" disabled={simulado} onClick={() => setLendoPostura(true)}>
                {pre?.leitura_postural_id ? "Refazer a leitura" : "Fazer a leitura no celular"}
              </Button>
            </>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">3. Cinco perguntas rápidas</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="pre-como">Como está sendo seguir seu plano?</Label>
            <Textarea id="pre-como" rows={2} maxLength={1000} value={comoEsta} onChange={(e) => setComoEsta(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pre-conquistas">Uma conquista desde a última conversa</Label>
            <Textarea id="pre-conquistas" rows={2} maxLength={1000} value={conquistas} onChange={(e) => setConquistas(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pre-dificuldades">O que está sendo mais difícil</Label>
            <Textarea id="pre-dificuldades" rows={2} maxLength={1000} value={dificuldades} onChange={(e) => setDificuldades(e.target.value)} />
          </div>
          <Escala5 id="pre-energia" titulo="Como está a sua energia?" valor={energia} onEscolher={setEnergia} />
          <Escala5 id="pre-sono" titulo="Como está o seu sono?" valor={sono} onEscolher={setSono} />
        </CardContent>
      </Card>

      {simulado && <AvisoPerfilSimulado />}
      <Button
        className="w-full"
        size="lg"
        disabled={simulado || salvar.isPending}
        onClick={() =>
          salvar.mutate({
            peso: lerNumero(peso),
            cintura: lerNumero(cintura),
            comoEsta: comoEsta.trim(),
            conquistas: conquistas.trim(),
            dificuldades: dificuldades.trim(),
            energia,
            sono,
          })
        }
      >
        {salvar.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />}
        {completo ? "Enviar ao meu mentor" : "Salvar e completar depois"}
      </Button>
    </div>
  );
}

function Escala5({ id, titulo, valor, onEscolher }: { id: string; titulo: string; valor: number | null; onEscolher: (v: number) => void }) {
  return (
    <fieldset className="space-y-1.5">
      <legend id={id} className="text-sm font-medium">
        {titulo}
      </legend>
      <div className="grid grid-cols-5 gap-1.5" role="radiogroup" aria-labelledby={id}>
        {ESCALA.map((e) => (
          <Button
            key={e.valor}
            type="button"
            size="sm"
            role="radio"
            aria-checked={valor === e.valor}
            variant={valor === e.valor ? "default" : "outline"}
            className="h-auto flex-col whitespace-normal break-words px-0.5 py-1.5 text-[10px] leading-tight sm:text-[11px]"
            onClick={() => onEscolher(e.valor)}
          >
            <span className="text-sm font-semibold">{e.valor}</span>
            {e.rotulo}
          </Button>
        ))}
      </div>
    </fieldset>
  );
}
