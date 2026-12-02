import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { exigirGravacao } from "@/lib/gravacao";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { AlertTriangle, ArrowDown, ArrowUp, Handshake, HeartPulse, Loader2, MessageCircle, TimerOff, UserMinus } from "lucide-react";
import { ChatMentor } from "@/components/chat/ChatMentor";
import type { Enums } from "@/integrations/supabase/types";
import { ErroAoCarregar } from "@/components/ErroAoCarregar";
import { AcoesDaConsulta, type ConsultaResumo } from "@/components/superadmin/ConsultaDoChamado";
import { ReconhecaMentor } from "@/components/superadmin/ReconhecaMentor";
import { categoriaDoChamado, corDoChamado, filtrarPorCor, ROTULO_COR, type CorSemaforo, type FiltroSemaforo } from "@/lib/semaforoMentor";
import { tendenciaDoScore } from "@/lib/scoreMetodo";

type Chamado = {
  tarefa_id: string;
  aluno_id: string;
  aluno_nome: string;
  organizacao_id: string;
  organizacao_nome: string;
  tipo: Enums<"tarefa_tipo">;
  motivo: string;
  prioridade: Enums<"tarefa_prioridade">;
  status: Enums<"tarefa_status">;
  sla_prazo: string | null;
  atrasada: boolean;
  fase: Enums<"fase_jornada"> | null;
  dias_inativo: number | null;
  constancia: number | null;
  nivel: string | null;
  nao_lidas: number;
  total_fila: number;
  total_atrasadas: number;
  origem_evento: string | null;
  data_agendada: string | null;
  consulta: ConsultaResumo | null;
  score: number | null;
  score_anterior: number | null;
};

/** A cor do semáforo na linha: a borda e o selo, só pelos tokens. */
const BORDA: Record<CorSemaforo, string> = {
  vermelho: "border-l-4 border-l-destructive",
  amarelo: "border-l-4 border-l-warning",
  neutro: "",
};
const SELO: Record<CorSemaforo, string> = {
  vermelho: "bg-destructive/10 text-destructive",
  amarelo: "bg-warning/15 text-warning",
  neutro: "",
};
const FILTROS: { valor: FiltroSemaforo; rotulo: string }[] = [
  { valor: "todos", rotulo: "Todos" },
  { valor: "vermelho", rotulo: "Vermelho" },
  { valor: "amarelo", rotulo: "Amarelo" },
];

/**
 * Quantos chamados a tela mostra. A fila vem ordenada pelo que pegar
 * primeiro, e o contexto de cada linha (constância, dias sem sinal) custa uma
 * consulta por aluno: com milhares de chamados acumulados, calcular todos a
 * cada minuto pesava no banco e passava do limite de mil linhas da API. O
 * total verdadeiro vem junto, para o cabeçalho não mentir.
 */
const LIMITE_FILA = 200;

const ICONE: Partial<Record<Enums<"tarefa_tipo">, typeof HeartPulse>> = {
  dor: HeartPulse,
  inercia: UserMinus,
  ciclo_travado: TimerOff,
  instrucao_presencial: Handshake,
};

const FASE_ROTULO: Record<string, string> = {
  mapa: "M.A.P.A.®",
  base: "B.A.S.E.®",
  rota: "R.O.T.A.®",
  apex: "A.P.E.X.®",
  legado: "L.E.G.A.D.O.®",
};

const prazoRelativo = (iso: string | null) => {
  if (!iso) return "sem prazo";
  const horas = Math.round((new Date(iso).getTime() - Date.now()) / 3_600_000);
  if (horas < 0) return `vencido há ${Math.abs(horas)}h`;
  if (horas < 24) return `vence em ${horas}h`;
  return `vence em ${Math.round(horas / 24)}d`;
};

/**
 * Os chamados que a célula de Mentor da ArkeFit precisa tratar.
 *
 * Duas coisas que esta tela existe para resolver, e que decidem se o BPO fecha:
 *
 * **O contexto vem na própria linha.** Fase, dias sem sinal e constância já
 * chegam de `get_fila_mentor()`. Sem isso o mentor abriria a ficha de cada
 * aluno para descobrir se o caso é resgate, ajuste ou acionamento da academia
 * — uma consulta por linha da fila, que é exatamente o que derruba quantos
 * alunos um mentor consegue servir. E esse número **é** a economia unitária do
 * modelo: a R$ 49 por aluno, um mentor precisa servir muita gente para se
 * pagar, e a diferença entre 50 e 250 está em quanto a tela decide por ele.
 *
 * **A ação sai daqui, não de outra tela.** Resolver com desfecho, mandar
 * instrução presencial para a academia e liberar a progressão são as três
 * saídas reais de um chamado; obrigar a navegar para cada uma seria o mesmo
 * problema por outro caminho.
 */
export function FilaChamadosMentor() {
  const { toast } = useToast();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [instrucaoPara, setInstrucaoPara] = useState<Chamado | null>(null);
  const [instrucao, setInstrucao] = useState("");
  const [resolvendo, setResolvendo] = useState<Chamado | null>(null);
  const [desfecho, setDesfecho] = useState("");
  // A conversa com o aluno aberta direto do chamado, sem passar pela ficha.
  const [conversaCom, setConversaCom] = useState<Chamado | null>(null);
  // O semáforo é a cor e o filtro: a ordem da fila não muda.
  const [filtro, setFiltro] = useState<FiltroSemaforo>("todos");

  const {
    data: fila = [],
    isLoading,
    error: erroFila,
    refetch: recarregarFila,
    isFetching: recarregandoFila,
  } = useQuery({
    // A fila responde por quem pergunta: a chave leva a pessoa.
    queryKey: ["fila-chamados-mentor", user?.id ?? null],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_fila_mentor", { _limite: LIMITE_FILA });
      if (error) throw error;
      return (data ?? []) as Chamado[];
    },
    refetchInterval: 60_000,
  });

  const invalidar = () => {
    void queryClient.invalidateQueries({ queryKey: ["fila-chamados-mentor"] });
  };

  const resolver = useMutation({
    mutationFn: async ({ chamado, texto }: { chamado: Chamado; texto: string }) => {
      // Desfecho obrigatório: é a regra do ciclo de atendimento do projeto —
      // uma pendência só se encerra quando há desfecho registrado.
      await exigirGravacao(supabase
        .from("tarefas")
        // `responsavel_id` e quem de fato atendeu, e sem ele a carga por
        // mentor fica vazia: a fila apareceria distribuida por ninguem, que e
        // justamente o estado em que uma celula de BPO sobrecarrega uma
        // pessoa so sem ninguem notar.
        .update({
          status: "concluida",
          desfecho_acao: texto,
          acao: "Atendimento do Mentor ArkeFit",
          responsavel_id: user?.id ?? null,
        })
        .eq("id", chamado.tarefa_id).select("id"));
    },
    onSuccess: () => {
      toast({ title: "Chamado encerrado", description: "O desfecho ficou registrado no histórico do aluno." });
      setResolvendo(null);
      setDesfecho("");
      invalidar();
    },
    onError: (e: Error) => toast({ title: "Não foi possível encerrar", description: e.message, variant: "destructive" }),
  });

  const enviarInstrucao = useMutation({
    mutationFn: async ({ chamado, texto }: { chamado: Chamado; texto: string }) => {
      const { error } = await supabase.rpc("criar_instrucao_presencial", {
        _aluno_id: chamado.aluno_id,
        _instrucao: texto,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast({
        title: "Instrução enviada",
        description: "A academia recebe na fila dela o que fazer no acolhimento presencial.",
      });
      setInstrucaoPara(null);
      setInstrucao("");
      invalidar();
    },
    onError: (e: Error) => toast({ title: "Não foi possível enviar", description: e.message, variant: "destructive" }),
  });

  const liberar = useMutation({
    mutationFn: async (chamado: Chamado) => {
      const { error } = await supabase.rpc("liberar_progressao_aluno", {
        _aluno_id: chamado.aluno_id,
        _observacao: "Progressão liberada pelo Mentor ArkeFit após avaliação do relato.",
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast({ title: "Progressão liberada", description: "A justificativa foi para o prontuário do aluno." });
      invalidar();
    },
    onError: (e: Error) => toast({ title: "Não foi possível liberar", description: e.message, variant: "destructive" }),
  });

  const visiveis = filtrarPorCor(fila, filtro);
  const total = fila[0]?.total_fila ?? fila.length;
  const vencidos = fila[0]?.total_atrasadas ?? fila.filter((c) => c.atrasada).length;

  if (isLoading) {
    return (
      <div className="flex justify-center py-10">
        <Loader2 className="h-6 w-6 animate-spin text-primary" aria-label="Carregando" />
      </div>
    );
  }

  // A fila caída não é "nenhum chamado aberto": é o mentor achando que está
  // tudo em dia com aluno esperando.
  if (erroFila && fila.length === 0) {
    return <ErroAoCarregar oQue="a fila de chamados" onTentarDeNovo={() => void recarregarFila()} tentando={recarregandoFila} />;
  }

  return (
    <div className="space-y-3">
      <ReconhecaMentor />

      {/* A carga da célula em números. É o instrumento que responde quantos
          alunos um mentor aguenta — a pergunta que decide a margem do BPO. */}
      <div className="flex flex-wrap items-center gap-3 text-xs">
        <span className="font-medium">{total} chamado(s) na fila</span>
        {total > fila.length && <span className="text-muted-foreground">mostrando os {fila.length} mais urgentes</span>}
        {vencidos > 0 && (
          <span className="flex items-center gap-1 text-destructive">
            <AlertTriangle className="h-3.5 w-3.5" />
            {vencidos} fora do SLA
          </span>
        )}
      </div>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar pelo semáforo">
        {FILTROS.map((f) => (
          <Button
            key={f.valor}
            size="sm"
            variant={filtro === f.valor ? "default" : "outline"}
            aria-pressed={filtro === f.valor}
            onClick={() => setFiltro(f.valor)}
          >
            {f.rotulo}
            {f.valor !== "todos" && <span className="ml-1 text-xs">({fila.filter((c) => corDoChamado(c) === f.valor).length})</span>}
          </Button>
        ))}
      </div>

      {visiveis.length === 0 ? (
        <p className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">
          {fila.length === 0
            ? "Nenhum chamado aberto. Os alunos que fogem do fluxo automático aparecem aqui."
            : "Nenhum chamado com esta cor agora."}
        </p>
      ) : (
        visiveis.map((c) => {
          const Icone = ICONE[c.tipo] ?? AlertTriangle;
          const cor = corDoChamado(c);
          const tendencia = tendenciaDoScore(c.score, c.score_anterior);
          return (
            <div
              key={c.tarefa_id}
              className={`rounded-md border p-3 ${BORDA[cor]} ${c.atrasada ? "border-destructive/50 bg-destructive/5" : ""}`}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 text-sm font-medium">
                    <Icone className="h-4 w-4 text-muted-foreground" />
                    <Link to={`/superadmin/mentoria/aluno/${c.aluno_id}`} className="underline-offset-2 hover:underline">
                      {c.aluno_nome}
                    </Link>
                    <span className="text-xs font-normal text-muted-foreground">· {c.organizacao_nome}</span>
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">{c.motivo}</p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {cor !== "neutro" && (
                    <span className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${SELO[cor]}`}>{ROTULO_COR[cor]}</span>
                  )}
                  <Badge variant={c.prioridade === "critica" ? "destructive" : "secondary"} className="text-[10px]">
                    {c.prioridade}
                  </Badge>
                  <span className={`text-[11px] ${c.atrasada ? "text-destructive" : "text-muted-foreground"}`}>
                    {prazoRelativo(c.sla_prazo)}
                  </span>
                </div>
              </div>

              {/* O contexto da decisão, já resolvido pelo banco. */}
              <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
                {c.fase && <span>Fase {FASE_ROTULO[c.fase] ?? c.fase}</span>}
                {c.nivel && <span>· {c.nivel}</span>}
                {c.dias_inativo !== null && (
                  <span className={c.dias_inativo >= 5 ? "text-warning" : ""}>
                    · {c.dias_inativo === 0 ? "ativo hoje" : `${c.dias_inativo}d sem sinal`}
                  </span>
                )}
                {c.constancia !== null && <span>· constância {c.constancia}%</span>}
                {c.score !== null && (
                  <span className="inline-flex items-center gap-0.5">
                    · score {c.score}
                    {tendencia !== null && tendencia !== 0 && (
                      <span className={`inline-flex items-center ${tendencia < 0 ? "text-destructive" : "text-success"}`}>
                        {tendencia < 0 ? <ArrowDown className="h-3 w-3" aria-hidden="true" /> : <ArrowUp className="h-3 w-3" aria-hidden="true" />}
                        <span className="sr-only">{tendencia < 0 ? "caiu" : "subiu"}</span>
                        {Math.abs(tendencia)}
                      </span>
                    )}
                  </span>
                )}
                {Number(c.nao_lidas) > 0 && (
                  <span className="text-primary">· {c.nao_lidas} mensagem(ns) esperando resposta</span>
                )}
              </div>

              {c.consulta && ["consulta", "preconsulta"].includes(categoriaDoChamado(c.origem_evento)) && (
                <div className="mt-2.5 rounded-md bg-muted/40 p-2">
                  <AcoesDaConsulta consulta={c.consulta} alunoNome={c.aluno_nome} onMudou={invalidar} />
                </div>
              )}

              <div className="mt-2.5 flex flex-wrap gap-2">
                {/* O mesmo chat da aba Conversa da ficha. A fila só traz aluno do
                    Método para o Mentor (get_fila_mentor), e o RLS de
                    mensagens_mentor diz o mesmo. */}
                <Button
                  size="sm"
                  variant="outline"
                  aria-label={`Mensagem para ${c.aluno_nome}`}
                  onClick={() => setConversaCom(c)}
                >
                  <MessageCircle className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                  Mensagem
                </Button>
                <Button size="sm" variant="outline" onClick={() => setResolvendo(c)}>
                  Encerrar com desfecho
                </Button>
                <Button size="sm" variant="outline" onClick={() => setInstrucaoPara(c)}>
                  <Handshake className="mr-1.5 h-3.5 w-3.5" />
                  Instrução presencial
                </Button>
                {c.tipo === "dor" && (
                  <Button size="sm" variant="outline" disabled={liberar.isPending} onClick={() => liberar.mutate(c)}>
                    Liberar progressão
                  </Button>
                )}
              </div>
            </div>
          );
        })
      )}

      <Dialog
        open={!!conversaCom}
        onOpenChange={(a) => {
          if (a) return;
          setConversaCom(null);
          // Ler a conversa marca as mensagens como lidas: as contagens baixam.
          invalidar();
          void queryClient.invalidateQueries({ queryKey: ["fila-mentor"] });
        }}
      >
        <DialogContent className="max-w-md max-h-[80vh] flex flex-col">
          <DialogHeader>
            <DialogTitle>Conversa — {conversaCom?.aluno_nome}</DialogTitle>
            <DialogDescription>{conversaCom?.organizacao_nome}</DialogDescription>
          </DialogHeader>
          {conversaCom && (
            <ChatMentor
              key={conversaCom.aluno_id}
              organizationId={conversaCom.organizacao_id}
              alunoId={conversaCom.aluno_id}
              viewerType="mentor"
              className="flex-1 min-h-0"
            />
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={!!resolvendo} onOpenChange={(a) => !a && setResolvendo(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Encerrar o chamado</DialogTitle>
            <DialogDescription>
              O desfecho é obrigatório e fica no histórico do aluno: é o que permite, depois, entender o que foi feito
              sem depender da memória de quem atendeu.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="desfecho-chamado">O que foi feito e como terminou</Label>
            <Input
              id="desfecho-chamado"
              value={desfecho}
              onChange={(e) => setDesfecho(e.target.value)}
              placeholder="Ex.: falei com o aluno, viagem de trabalho, volta na semana que vem"
            />
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setResolvendo(null)}>
              Voltar
            </Button>
            <Button
              disabled={!desfecho.trim() || resolver.isPending}
              onClick={() => resolvendo && resolver.mutate({ chamado: resolvendo, texto: desfecho.trim() })}
            >
              Encerrar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!instrucaoPara} onOpenChange={(a) => !a && setInstrucaoPara(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Instrução presencial para a academia</DialogTitle>
            <DialogDescription>
              O que só acontece no salão. A academia recebe isto como pendência dela — pronta para executar, sem ter de
              investigar nada.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="texto-instrucao">Instrução</Label>
            <Input
              id="texto-instrucao"
              value={instrucao}
              onChange={(e) => setInstrucao(e.target.value)}
              placeholder="Ex.: acolher na chegada hoje; já ajustamos a ficha por relato de dor no joelho"
            />
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setInstrucaoPara(null)}>
              Voltar
            </Button>
            <Button
              disabled={!instrucao.trim() || enviarInstrucao.isPending}
              onClick={() => instrucaoPara && enviarInstrucao.mutate({ chamado: instrucaoPara, texto: instrucao.trim() })}
            >
              Enviar para a academia
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
