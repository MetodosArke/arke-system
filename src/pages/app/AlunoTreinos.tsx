import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  Dumbbell,
  CheckCircle2,
  PlayCircle,
  Timer,
  Pause,
  RotateCcw,
  MessageCircle,
  Play,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { RegistrarAlertaCard } from "@/components/aluno/RegistrarAlertaCard";
import { ChatPanel } from "@/components/chat/ChatPanel";
import { CanalMentor, PrescritoPor } from "@/components/aluno/MeuMentor";
import { CONVERSA_COM_A_ACADEMIA, CONVERSA_COM_O_MENTOR } from "@/lib/eventoAcompanhamento";
import CalendarioTreinos from "@/components/aluno/CalendarioTreinos";
import type { Json } from "@/integrations/supabase/types";
import { MidiaExercicio } from "@/components/acervo/MidiaExercicio";
import { MidiaComModelo, PerguntaModelo } from "@/components/acervo/ModeloExercicio";
import { useGifsDoAcervo, useModeloExercicio } from "@/hooks/useModeloExercicio";
import { escolherMidiaExercicio } from "@/lib/modeloExercicio";
import { situacaoAtestado } from "@/lib/parq";
import { divisoesDoTreino, rotuloTecnica, sequenciaDoTreino, seriesDoExercicio } from "@/lib/seriesTreino";
import { hojeBrasilia, formatarDataBR } from "@/lib/dataBrasilia";
import { ErroAoCarregar } from "@/components/ErroAoCarregar";
import { TITULO_TREINO_SUGERIDO } from "../../../supabase/functions/publicar-treino-boas-vindas/fluxo";

interface ExercicioSnapshot {
  ordem: number;
  nome_exercicio: string;
  grupo_muscular: string[];
  series: number;
  repeticoes: string;
  descanso_seg: number;
  observacoes: string | null;
  video_url: string | null;
  descricao_execucao: string | null;
  gif_url: string | null;
  // Fichas publicadas antes das divisões e das séries individuais não têm estes.
  divisao?: string | null;
  series_detalhe?: unknown;
  equipamento?: string | null;
  exercicio_id?: string | null;
}

interface DetalheExecucao {
  ordem: number;
  concluido: boolean;
  carga_kg: string;
}

const HOJE = hojeBrasilia();

type Indicador = { tipo: "proximo" | "ultimo"; rotulo: string };

/** O indicador da sequência para uma divisão, se ela for a próxima ou a última feita. */
function indicadorDaDivisao(divisao: string, sequencia: { ultimo: string | null; proximo: string | null }): Indicador | null {
  if (divisao === sequencia.proximo) return { tipo: "proximo", rotulo: "Próximo treino" };
  if (divisao === sequencia.ultimo) return { tipo: "ultimo", rotulo: "Último executado" };
  return null;
}

/**
 * Etiqueta da sequência. O próximo leva a cor da marca, com o texto escuro
 * que o primário usa nos dois temas; o último fica discreto, porque é só
 * contexto.
 */
function IndicadorSequencia({ tipo, rotulo, ...props }: Indicador & { "aria-hidden"?: boolean }) {
  return (
    <span
      {...props}
      className={
        tipo === "proximo"
          ? "inline-flex items-center whitespace-nowrap rounded-full font-sans tracking-normal border border-primary bg-primary px-1.5 py-0.5 text-[10px] font-semibold leading-none text-primary-foreground"
          : "inline-flex items-center whitespace-nowrap rounded-full font-sans tracking-normal border border-border bg-muted px-1.5 py-0.5 text-[10px] font-medium leading-none text-muted-foreground"
      }
    >
      {rotulo}
    </span>
  );
}

export default function AlunoTreinos() {
  const navigate = useNavigate();
  const { alunoId, organization, planoAluno } = useAuth();
  // No Método ARKE quem conduz a jornada é o mentor da ArkeFit. O canal do
  // professor vira histórico em vez de sumir: ele é o registro do que já foi
  // orientado, e apagar isso da tela do aluno seria perder contexto dele.
  const temMentor = planoAluno !== "free";

  // PAR-Q com "sim" e sem atestado válido: o banco recusa o registro de
  // treino (trg_exigir_atestado_para_treinar); aqui a tela explica o porquê.
  const { data: parq } = useQuery({
    queryKey: ["parq-treino", alunoId],
    queryFn: async () => {
      const { data, error } = await supabase.from("aluno_parq").select("algum_sim, atestado_validade").eq("aluno_id", alunoId!).maybeSingle();
      if (error) throw error;
      return data;
    },
    enabled: !!alunoId,
  });
  const atestadoPendente = ["falta", "vencido"].includes(situacaoAtestado(parq ?? null));
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [videoAberto, setVideoAberto] = useState<{ url: string; imagem: string | null; nome: string } | null>(null);
  const [descansoOrdem, setDescansoOrdem] = useState<number | null>(null);
  const [segundosRestantes, setSegundosRestantes] = useState(0);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const {
    data: treino,
    isLoading,
    error: erroTreino,
    refetch: recarregarTreino,
    isFetching: recarregandoTreino,
  } = useQuery({
    queryKey: ["aluno-treino-atual", alunoId],
    queryFn: async () => {
      // O erro sobe: engolido, virava "nenhum treino publicado".
      const { data, error } = await supabase
        .from("treinos")
        .select("id, titulo, snapshot_conteudo, validade_inicio, validade_fim")
        .eq("aluno_id", alunoId!)
        .eq("status", "ativo")
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    enabled: !!alunoId,
  });

  const { data: registroHoje } = useQuery({
    queryKey: ["aluno-registro-hoje", alunoId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("registro_treino")
        .select("id, concluido, detalhes_execucao, divisao")
        .eq("aluno_id", alunoId!)
        .eq("data", HOJE)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    enabled: !!alunoId,
  });

  // A divisão do último treino concluído, que guia a sugestão do próximo.
  // "Concluído" é o mesmo critério do calendário e da constância: encerrar
  // com séries faltando não conta, e o aluno volta a ver aquela divisão como
  // a próxima. Registro de antes das divisões vale como "A".
  const { data: ultimaConcluida, isLoading: carregandoSequencia } = useQuery({
    queryKey: ["aluno-ultimo-treino", alunoId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("registro_treino")
        .select("divisao")
        .eq("aluno_id", alunoId!)
        .eq("concluido", true)
        .order("data", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data ? data.divisao || "A" : null;
    },
    enabled: !!alunoId,
  });

  // Atalho da home (cartão de evento): desce até a conversa pedida. Espera o
  // treino carregar, senão o bloco de cima cresce depois e empurra a conversa.
  const rolarPara = (useLocation().state as { rolarPara?: string } | null)?.rolarPara;
  useEffect(() => {
    if (rolarPara && !isLoading && !carregandoSequencia) {
      document.getElementById(rolarPara)?.scrollIntoView({ behavior: "smooth" });
    }
  }, [rolarPara, isLoading, carregandoSequencia]);

  const todosExercicios =(treino?.snapshot_conteudo as unknown as ExercicioSnapshot[] | null) ?? [];
  // Divisões A, B, C... O aluno escolhe a do dia. Se já treinou hoje, abre na
  // que registrou; senão, na sugerida pela sequência. A sugestão não trava
  // nada: qualquer divisão continua a um toque.
  const divisoes = divisoesDoTreino(todosExercicios);
  const sequencia = sequenciaDoTreino(divisoes, ultimaConcluida);
  const [divisaoEscolhida, setDivisaoEscolhida] = useState<string | null>(null);
  const divisaoHoje =
    divisaoEscolhida ??
    (registroHoje?.divisao && divisoes.includes(registroHoje.divisao) ? registroHoje.divisao : sequencia.proximo ?? "A");
  const exercicios = todosExercicios.filter((e) => (e.divisao || "A") === divisaoHoje);
  // Os GIFs por modelo vêm do acervo, pelo exercicio_id do snapshot; sem ele,
  // pelo exercício global de nome exato (sem par, segue o gif_url do snapshot).
  const comGifsDoAcervo = useGifsDoAcervo(todosExercicios);
  const { preferencia: modeloPreferido } = useModeloExercicio();
  const detalhes = ((registroHoje?.detalhes_execucao as unknown as DetalheExecucao[] | null) ?? []);

  const [progresso, setProgresso] = useState<Record<number, DetalheExecucao>>({});

  useEffect(() => {
    const mapa: Record<number, DetalheExecucao> = {};
    for (const ex of exercicios) {
      const existente = detalhes.find((d) => d.ordem === ex.ordem);
      mapa[ex.ordem] = existente ?? { ordem: ex.ordem, concluido: false, carga_kg: "" };
    }
    setProgresso(mapa);
    // O registro inteiro, e não só o id: o progresso gravado pela execução
    // série a série chega no mesmo registro, com o mesmo id.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [treino?.id, registroHoje]);

  useEffect(() => {
    if (descansoOrdem === null) return;
    if (segundosRestantes <= 0) {
      if (intervalRef.current) clearInterval(intervalRef.current);
      return;
    }
    intervalRef.current = setInterval(() => {
      setSegundosRestantes((s) => Math.max(0, s - 1));
    }, 1000);
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [descansoOrdem]);

  const salvarProgresso = useMutation({
    mutationFn: async (novoProgresso: Record<number, DetalheExecucao>) => {
      if (!alunoId || !organization) throw new Error("Cadastro de aluno não encontrado");
      const listaDetalhes = Object.values(novoProgresso);
      const ordensDoDia = new Set(exercicios.map((e) => e.ordem));
      const todosConcluidos =
        exercicios.length > 0 && exercicios.every((e) => novoProgresso[e.ordem]?.concluido) && listaDetalhes.some((d) => ordensDoDia.has(d.ordem));
      const { error } = await supabase.from("registro_treino").upsert(
        {
          organization_id: organization.id,
          aluno_id: alunoId,
          treino_id: treino?.id ?? null,
          data: HOJE,
          divisao: divisaoHoje,
          concluido: todosConcluidos,
          detalhes_execucao: listaDetalhes as unknown as Json,
        },
        { onConflict: "aluno_id,data" }
      );
      if (error) throw error;
      return todosConcluidos;
    },
    onSuccess: (todosConcluidos) => {
      void queryClient.invalidateQueries({ queryKey: ["aluno-registro-hoje", alunoId] });
      void queryClient.invalidateQueries({ queryKey: ["aluno-treino-streak", alunoId] });
      void queryClient.invalidateQueries({ queryKey: ["aluno-ultimo-treino", alunoId] });
      if (todosConcluidos) {
        toast({ title: "Treino concluído!", description: "Bom trabalho hoje." });
      }
    },
    onError: (error: Error) => {
      toast({ title: "Não foi possível salvar", description: error.message, variant: "destructive" });
    },
  });

  const toggleConcluido = (ex: ExercicioSnapshot) => {
    const atual = progresso[ex.ordem] ?? { ordem: ex.ordem, concluido: false, carga_kg: "" };
    const atualizado = { ...atual, concluido: !atual.concluido };
    const novoProgresso = { ...progresso, [ex.ordem]: atualizado };
    setProgresso(novoProgresso);
    salvarProgresso.mutate(novoProgresso);
    if (atualizado.concluido && ex.descanso_seg > 0) {
      setDescansoOrdem(ex.ordem);
      setSegundosRestantes(ex.descanso_seg);
    }
  };

  const atualizarCarga = (ordem: number, carga: string) => {
    setProgresso((prev) => ({ ...prev, [ordem]: { ...(prev[ordem] ?? { ordem, concluido: false, carga_kg: "" }), carga_kg: carga } }));
  };

  const salvarCarga = (ordem: number) => {
    salvarProgresso.mutate(progresso);
    void ordem;
  };

  const totalConcluidos = exercicios.filter((e) => progresso[e.ordem]?.concluido).length;
  const treinoConcluidoHoje = !!registroHoje?.concluido;
  const indicadorHoje = divisoes.length > 1 ? indicadorDaDivisao(divisaoHoje, sequencia) : null;

  return (
    <div className="space-y-4 max-w-2xl lg:max-w-6xl mx-auto">
      <div className="flex items-center gap-2">
        <Dumbbell className="h-5 w-5 text-primary" />
        <h1 className="text-xl font-bold">Meu Treino</h1>
      </div>

      {atestadoPendente && (
        <Card className="border-amber-500/40 bg-amber-500/10">
          <CardContent className="py-3 text-sm space-y-1">
            <p className="font-medium">Treino liberado depois do atestado médico</p>
            <p className="text-muted-foreground text-xs">
              Pelo questionário de saúde, você precisa de um atestado liberando a atividade física. Envie pela tela inicial
              (Documentos da matrícula); o registro dos treinos volta assim que a academia conferir.
            </p>
          </CardContent>
        </Card>
      )}

      <Tabs defaultValue="treino">
        <TabsList>
          <TabsTrigger value="treino">Treino</TabsTrigger>
          <TabsTrigger value="calendario">Calendário</TabsTrigger>
        </TabsList>

        <TabsContent value="treino" className="space-y-4">
      {(isLoading || carregandoSequencia) && <p className="text-sm text-muted-foreground">Carregando...</p>}

      {/* Falha não é "nenhum treino": o aluno achava que a academia tinha
          apagado o treino dele. */}
      {erroTreino && !treino && (
        <Card>
          <ErroAoCarregar oQue="o seu treino" onTentarDeNovo={() => void recarregarTreino()} tentando={recarregandoTreino} />
        </Card>
      )}

      {!isLoading && !erroTreino && !treino && (
        <Card>
          <CardContent className="py-8 text-center text-sm text-muted-foreground">
            Nenhum treino publicado ainda. Sua equipe vai te avisar assim que estiver pronto.
          </CardContent>
        </Card>
      )}

      {treino && !carregandoSequencia && (
        <>
          {treinoConcluidoHoje && (
            <div className="flex items-center gap-2 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-success px-3 py-2 text-sm font-medium">
              <CheckCircle2 className="h-4 w-4" />
              Treino de hoje já concluído — bom trabalho!
            </div>
          )}

          {descansoOrdem !== null && (
            <Card className="border-primary/40">
              <CardContent className="py-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Timer className="h-5 w-5 text-primary" />
                  <div>
                    <p className="text-sm font-semibold">Descanso</p>
                    <p className="text-2xl font-bold tabular-nums">
                      {Math.floor(segundosRestantes / 60)}:{String(segundosRestantes % 60).padStart(2, "0")}
                    </p>
                  </div>
                </div>
                <div className="flex gap-1.5">
                  <Button aria-label="Recomeçar o descanso"
                    size="icon"
                    variant="outline"
                    onClick={() => {
                      const ex = exercicios.find((e) => e.ordem === descansoOrdem);
                      setSegundosRestantes(ex?.descanso_seg ?? 0);
                    }}
                  >
                    <RotateCcw className="h-4 w-4" />
                  </Button>
                  <Button aria-label="Encerrar o descanso" size="icon" variant="outline" onClick={() => setDescansoOrdem(null)}>
                    <Pause className="h-4 w-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          {divisoes.length > 1 && (
            <div className="flex flex-wrap gap-x-2 gap-y-3" role="group" aria-label="Qual treino hoje">
              {divisoes.map((d) => {
                const indicador = indicadorDaDivisao(d, sequencia);
                return (
                  <div key={d} className="flex flex-col items-center gap-1">
                    {/* Nenhum botão fica desativado: a sequência é sugestão, e o
                        aluno faz a divisão que quiser. */}
                    <Button
                      size="sm"
                      className="min-w-[6.5rem]"
                      variant={d === divisaoHoje ? "default" : "outline"}
                      aria-pressed={d === divisaoHoje}
                      onClick={() => setDivisaoEscolhida(d)}
                    >
                      Treino {d}
                      {indicador && <span className="sr-only">, {indicador.rotulo.toLowerCase()}</span>}
                    </Button>
                    {indicador && <IndicadorSequencia {...indicador} aria-hidden />}
                  </div>
                );
              })}
            </div>
          )}

          <Card>
            <CardHeader>
              <CardTitle className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span>
                  {treino.titulo}
                  {divisoes.length > 1 && <span className="text-muted-foreground font-normal"> · Treino {divisaoHoje}</span>}
                </span>
                {indicadorHoje && <IndicadorSequencia {...indicadorHoje} />}
              </CardTitle>
              <PrescritoPor o_que="treino" />
              {treino.titulo === TITULO_TREINO_SUGERIDO && (
                <div className="rounded-md border border-primary/40 bg-primary/5 p-3 text-sm space-y-2">
                  <p>
                    Treino sugerido para você começar. Montado a partir do seu Mapa, como ponto de partida. Você não precisa seguir à risca. Para
                    personalizar, fale com o seu {temMentor ? "mentor" : "professor"}.
                  </p>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      document.getElementById(temMentor ? CONVERSA_COM_O_MENTOR : CONVERSA_COM_A_ACADEMIA)?.scrollIntoView({ behavior: "smooth" })
                    }
                  >
                    Personalizar meu treino
                  </Button>
                </div>
              )}
              <p className="text-xs text-muted-foreground">
                {totalConcluidos}/{exercicios.length} exercícios concluídos hoje
                {treino.validade_fim && ` · Válido até ${formatarDataBR(treino.validade_fim)}`}
              </p>
              {/* A tela de execução registra série a série, com a carga da
                  última vez e cronômetro de descanso. Esta lista continua
                  servindo para consultar a ficha sem entrar no modo treino. */}
              <Button className="w-full mt-2" onClick={() => navigate(`/app/treinos/executar/${divisaoHoje}`)}>
                <Play className="h-4 w-4 mr-1.5" /> Iniciar treino {divisoes.length > 1 ? divisaoHoje : ""}
              </Button>
            </CardHeader>
            <CardContent className="space-y-4">
              <PerguntaModelo exercicios={exercicios.map(comGifsDoAcervo)} />
              {exercicios.map((ex) => {
                const estado = progresso[ex.ordem] ?? { ordem: ex.ordem, concluido: false, carga_kg: "" };
                return (
                  <div key={ex.ordem} className="border-b border-border pb-4 last:border-0 last:pb-0">
                    <div className="flex items-start gap-2.5">
                      <Checkbox
                        checked={estado.concluido}
                        onCheckedChange={() => toggleConcluido(ex)}
                        className="mt-1"
                      />
                      <div className="flex-1 min-w-0">
                        <p className={`font-semibold ${estado.concluido ? "line-through text-muted-foreground" : ""}`}>
                          {ex.nome_exercicio}
                        </p>
                        <ol className="mt-1.5 space-y-0.5" aria-label={`Séries de ${ex.nome_exercicio}`}>
                          {seriesDoExercicio(ex).map((serie, i) => (
                            <li key={i} className="text-xs flex items-center gap-1.5">
                              <span className="text-muted-foreground w-12">Série {i + 1}</span>
                              <span className="font-medium">{serie.reps} reps</span>
                              <span className="text-muted-foreground">· {serie.descanso_seg}s</span>
                              {serie.tecnica && (
                                <Badge variant="outline" className="text-[10px] h-4 px-1">
                                  {rotuloTecnica(serie.tecnica)}
                                </Badge>
                              )}
                            </li>
                          ))}
                        </ol>
                        {ex.equipamento && <p className="text-[11px] text-muted-foreground mt-1">Equipamento: {ex.equipamento}</p>}
                        {ex.observacoes && <p className="text-xs text-muted-foreground mt-1">{ex.observacoes}</p>}
                        {ex.descricao_execucao && (
                          <p className="text-xs text-muted-foreground mt-1 whitespace-pre-wrap">{ex.descricao_execucao}</p>
                        )}
                        {!ex.video_url && (
                          <MidiaComModelo midias={comGifsDoAcervo(ex)} nome={ex.nome_exercicio} comVideo={false} className="max-w-xs mt-2" />
                        )}

                        <div className="flex items-center gap-2 mt-2">
                          <Input
                            type="number"
                            inputMode="decimal"
                            placeholder="Carga (kg)"
                            className="h-8 w-28 text-sm"
                            value={estado.carga_kg}
                            onChange={(e) => atualizarCarga(ex.ordem, e.target.value)}
                            onBlur={() => salvarCarga(ex.ordem)}
                          />
                          {ex.video_url && (
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-8 px-2"
                              onClick={() =>
                                setVideoAberto({
                                  url: ex.video_url!,
                                  imagem: escolherMidiaExercicio(comGifsDoAcervo(ex), modeloPreferido).imagemUrl,
                                  nome: ex.nome_exercicio,
                                })
                              }
                            >
                              <PlayCircle className="h-3.5 w-3.5 mr-1" />
                              Ver execução
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        </>
      )}
        </TabsContent>

        <TabsContent value="calendario" className="space-y-4">
          <CalendarioTreinos />
        </TabsContent>
      </Tabs>

      {/* No Método, a conversa de treino é com o mentor, e ela vem primeiro.
          A academia não lê esta conversa — nem aqui nem no banco. */}
      {temMentor && (
        <div id={CONVERSA_COM_O_MENTOR} className="scroll-mt-4">
          <CanalMentor />
        </div>
      )}

      <Card id={CONVERSA_COM_A_ACADEMIA} className="scroll-mt-4">
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <MessageCircle className="h-4 w-4 text-primary" /> {temMentor ? "Histórico com a academia" : "Chat com o Treinador"}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {/* Chat com os professores da academia: parte do plano Free. No
              Método vira histórico, e o banco recusa mensagem nova. */}
          {alunoId && organization ? (
            <ChatPanel
              organizationId={organization.id}
              alunoId={alunoId}
              viewerType="aluno"
              type="treino"
              somenteLeitura={temMentor}
              motivoSomenteLeitura="Você agora é acompanhado pelo seu mentor ARKE. Esta conversa fica como histórico."
            />
          ) : null}
        </CardContent>
      </Card>

      <RegistrarAlertaCard compact />

      <Dialog open={!!videoAberto} onOpenChange={(open) => !open && setVideoAberto(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Vídeo de execução</DialogTitle>
          </DialogHeader>
          {/* Toca dentro do app: vídeo próprio no player nativo, YouTube embutido. Antes era um
              iframe com o link cru — link comum do YouTube não abre em iframe, e a tela ficava em branco. */}
          {videoAberto && <MidiaExercicio videoUrl={videoAberto.url} imagemUrl={videoAberto.imagem} nome={videoAberto.nome} />}
        </DialogContent>
      </Dialog>
    </div>
  );
}
