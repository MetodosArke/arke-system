import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { exigirGravacao } from "@/lib/gravacao";
import { porLotes, todasAsLinhas } from "@/lib/paginar";
import { nomesDosUsuarios, perfisDosUsuarios } from "@/lib/perfis";
import {
  CATEGORIAS_FILA,
  CATEGORIA_DO_TIPO,
  FILTROS_PADRAO,
  contarPorCategoria,
  filtrarSemCategoria,
  type CategoriaFila,
  type FiltroPrazo,
  type FiltrosFila,
} from "@/lib/filaAtendimento";
import { planoDoAluno } from "@/lib/planoAluno";
import { canaisDaConversaComAluno, type CanalConversa } from "@/lib/conversaComAluno";
import { useNutricionistaDaAcademia } from "@/hooks/useNutricionistaDaAcademia";
import { BotaoMensagem, ConversaDaFilaDialog, type ConversaDaFila } from "@/components/admin/ConversaDaFila";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { diaBrasilia, formatarDataBR } from "@/lib/dataBrasilia";
import { Input } from "@/components/ui/input";
import {
  ClipboardList,
  ArrowUpCircle,
  UserCheck,
  HeartPulse,
  ClipboardEdit,
  RouteOff,
  MessageCircleWarning,
  LogIn,
  CircleHelp,
  Dumbbell,
  UtensilsCrossed,
  FileText,
  Clock,
  CalendarClock,
  BellRing,
  Wallet,
  Sparkles,
  TrendingDown,
  Stethoscope,
  UserMinus,
  TimerOff,
  Handshake,
  Fingerprint,
  ThumbsDown,
} from "lucide-react";
import type { Tables, Enums } from "@/integrations/supabase/types";
import { atendeSaude } from "@/lib/acessoPainel";
import { podePrescrever } from "@/lib/prescricaoPermitida";
import { ErroAoCarregar } from "@/components/ErroAoCarregar";
import { PRIORIDADE_LABEL, STATUS_LABEL, TIPO_LABEL } from "@/lib/rotulosTarefa";
import { DetalheDaTarefa } from "@/components/admin/DetalheDaTarefa";

type Tarefa = Tables<"tarefas">;
type Anamnese = Tables<"anamnese_acolhimento">;
type Prioridade = Enums<"tarefa_prioridade">;
type Status = Enums<"tarefa_status">;
type Tipo = Enums<"tarefa_tipo">;

// Quais ações rápidas de prescrição fazem sentido para cada tipo de alerta.
const ACOES_RAPIDAS: Record<Tipo, ("treino" | "dieta")[]> = {
  ativacao: [],
  anamnese: ["treino", "dieta"],
  dor: ["treino"],
  barreira: ["treino"],
  ajuste: ["treino", "dieta"],
  outro: [],
  cobranca: [],
  acolhimento_elite: [],
  engajamento_baixo: [],
  atestado: [],
  // Os tres abaixo sao da fila do Mentor (ArkeFit) e o RLS os esconde da
  // academia. Ficam aqui porque o mapa e exaustivo por tipo — menos
  // "instrucao_presencial", que a academia de fato ve e resolve no salao.
  inercia: [],
  ciclo_travado: [],
  instrucao_presencial: [],
  equipamento: [],
  avaliacao_baixa: [],
  ajuste_plano: [],
};

const ANAMNESE_CAMPOS: { key: keyof Anamnese; label: string }[] = [
  { key: "objetivo_principal", label: "Objetivo principal" },
  { key: "expectativas", label: "Expectativas com a ARKE" },
  { key: "rotina_diaria", label: "Rotina diária" },
  { key: "tempo_disponivel", label: "Tempo disponível para treinar" },
  { key: "experiencias_exercicio", label: "Experiências anteriores com exercício" },
  { key: "dores_lesoes", label: "Dores ou lesões" },
  { key: "medicamentos", label: "Medicamentos" },
  { key: "estilo_treino", label: "Estilo de treino preferido" },
  { key: "alimentacao_rotina", label: "Rotina alimentar" },
  { key: "alimentos_gosta", label: "Alimentos que gosta" },
  { key: "alimentos_nao_gosta", label: "Alimentos que não gosta / não pode comer" },
];

const PRIORIDADE_VARIANT: Record<Prioridade, "default" | "secondary" | "destructive"> = {
  baixa: "secondary",
  media: "default",
  alta: "default",
  critica: "destructive",
};


// Cores em gradiente de severidade — usadas na bolinha de cada aba de
// prioridade, para o gestor identificar a urgência de relance, sem
// precisar ler o texto.
const PRIORIDADE_DOT_COLOR: Record<Prioridade, string> = {
  baixa: "bg-slate-400",
  media: "bg-blue-500",
  alta: "bg-orange-500",
  critica: "bg-red-500",
};

// Ordem de prioridade para o ordenamento da fila: crítica primeiro.
const PRIORIDADE_PESO: Record<Prioridade, number> = {
  critica: 0,
  alta: 1,
  media: 2,
  baixa: 3,
};



const TIPO_ICON: Record<Tipo, typeof HeartPulse> = {
  ativacao: LogIn,
  anamnese: ClipboardEdit,
  dor: HeartPulse,
  barreira: RouteOff,
  ajuste: MessageCircleWarning,
  outro: CircleHelp,
  cobranca: Wallet,
  acolhimento_elite: Sparkles,
  engajamento_baixo: TrendingDown,
  atestado: Stethoscope,
  inercia: UserMinus,
  ciclo_travado: TimerOff,
  instrucao_presencial: Handshake,
  equipamento: Fingerprint,
  avaliacao_baixa: ThumbsDown,
  ajuste_plano: ThumbsDown,
};

// Indicadores visuais de SLA: vermelho para dor/vencido, amarelo para
// anamnese, verde para pedidos de ajuste. Demais tipos ficam neutros.
const TIPO_COLOR_CLASS: Record<Tipo, string> = {
  ativacao: "",
  anamnese: "bg-amber-500/15 text-warning border-amber-500/40",
  dor: "bg-red-500/15 text-destructive border-red-500/40",
  barreira: "",
  ajuste: "bg-emerald-500/15 text-success border-emerald-500/40",
  outro: "",
  cobranca: "bg-red-500/15 text-destructive border-red-500/40",
  acolhimento_elite: "bg-violet-500/15 text-foreground border-violet-500/40",
  engajamento_baixo: "bg-orange-500/15 text-warning border-orange-500/40",
  atestado: "bg-rose-500/15 text-destructive border-rose-500/40",
  inercia: "bg-orange-500/15 text-warning border-orange-500/40",
  ciclo_travado: "",
  // A instrucao vem do Mentor e e presencial: destaque para nao se perder na
  // lista, porque o aluno chega hoje.
  instrucao_presencial: "bg-sky-500/15 text-foreground border-sky-500/40",
  // Remoção de dado biométrico parada: obrigação legal, não pode sumir na fila.
  equipamento: "bg-rose-500/15 text-destructive border-rose-500/40",
  // A nota de 0 a 6 da pesquisa de satisfação: risco de evasão, como a inércia.
  avaliacao_baixa: "bg-orange-500/15 text-warning border-orange-500/40",
  // O Check de Rota com nota baixa (Mapa ARKE): ajustar o plano antes do desânimo.
  ajuste_plano: "bg-orange-500/15 text-warning border-orange-500/40",
};

const FILTRO_STATUS_OPCOES: Status[] = ["aberta", "em_andamento", "aguardando"];

export default function AdminDashboard() {
  const { organization, user, organizationRole, hasRole } = useAuth();
  const contexto = {
    tipoOrganizacao: organization?.tipo,
    especialidade: organization?.especialidadeProfissional,
    papel: organizationRole,
    adminArke: hasRole("admin_arke"),
  };
  const veSaude = atendeSaude(contexto);
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [tarefaSelecionada, setTarefaSelecionada] = useState<Tarefa | null>(null);
  const [desfecho, setDesfecho] = useState("");
  const [tarefaAgendar, setTarefaAgendar] = useState<Tarefa | null>(null);
  const [dataAgendadaInput, setDataAgendadaInput] = useState("");
  const [filtros, setFiltros] = useState<FiltrosFila>(FILTROS_PADRAO);
  const mudarFiltro = <K extends keyof FiltrosFila>(chave: K, valor: FiltrosFila[K]) =>
    setFiltros((f) => ({ ...f, [chave]: valor }));
  const [escopo, setEscopo] = useState<"minha" | "organizacao" | "historico">("minha");
  const [anamneseAlunoId, setAnamneseAlunoId] = useState<string | null>(null);
  const [conversa, setConversa] = useState<ConversaDaFila | null>(null);
  const academiaTemNutri = useNutricionistaDaAcademia(organization?.id);

  const {
    data: tarefas = [],
    isLoading,
    error: erroTarefas,
    refetch: recarregarTarefas,
    isFetching: recarregandoTarefas,
  } = useQuery({
    queryKey: ["tarefas-fila", organization?.id],
    queryFn: async () => {
      return todasAsLinhas((de, ate) =>
        supabase
          .from("tarefas")
          .select("*")
          .eq("organization_id", organization!.id)
          .in("status", FILTRO_STATUS_OPCOES)
          .order("id")
          .range(de, ate)
      );
    },
    enabled: !!organization?.id,
  });

  const {
    data: anamnese,
    isLoading: isLoadingAnamnese,
    error: erroAnamnese,
    refetch: recarregarAnamnese,
    isFetching: recarregandoAnamnese,
  } = useQuery({
    queryKey: ["anamnese-aluno", anamneseAlunoId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("anamnese_acolhimento")
        .select("*")
        .eq("aluno_id", anamneseAlunoId!)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    enabled: !!anamneseAlunoId,
  });

  // O plano e o nome de cada aluno da fila: é o que decide se o botão
  // "Mensagem" aparece e em que canal a conversa abre (a mesma regra da ficha).
  const alunoIdsDaFila = useMemo(
    () => [...new Set(tarefas.map((t) => t.aluno_id).filter((id): id is string => !!id))].sort(),
    [tarefas]
  );
  const { data: alunosDaFila } = useQuery({
    queryKey: ["fila-alunos-da-conversa", organization?.id, alunoIdsDaFila],
    queryFn: async () => {
      const alunos = await porLotes(alunoIdsDaFila, (lote) =>
        supabase.from("alunos").select("id, user_id, metodo_arke_status, nivel_atacado").in("id", lote)
      );
      const perfis = await perfisDosUsuarios([...new Set(alunos.map((a) => a.user_id))]);
      return new Map(
        alunos.map((a) => [a.id, { nome: perfis.get(a.user_id)?.full_name ?? "Aluno", plano: planoDoAluno(a) }])
      );
    },
    enabled: !!organization?.id && alunoIdsDaFila.length > 0,
  });

  // Sem canal (aluno do Método, ou o plano ainda não chegou), sem botão: a
  // fila não oferece conversa que a ficha não abriria.
  const conversaCom = (alunoId: string): ConversaDaFila | null => {
    const aluno = alunosDaFila?.get(alunoId);
    if (!aluno) return null;
    const canais: CanalConversa[] = canaisDaConversaComAluno({
      papel: organizationRole,
      veSaude,
      plano: aluno.plano,
      academiaTemNutri,
    });
    return canais.length > 0 ? { alunoId, nome: aluno.nome, canais } : null;
  };

  const prescrever = (tipo: "treino" | "dieta", alunoId: string) => {
    navigate(tipo === "treino" ? "/admin/treinos" : "/admin/dietas", { state: { alunoId } });
  };

  const tarefasOrdenadas = useMemo(
    () =>
      [...tarefas].sort((a, b) => {
        const pesoDiff = PRIORIDADE_PESO[a.prioridade] - PRIORIDADE_PESO[b.prioridade];
        if (pesoDiff !== 0) return pesoDiff;
        return new Date(a.sla_prazo).getTime() - new Date(b.sla_prazo).getTime();
      }),
    [tarefas]
  );

  const minhaFila = useMemo(
    () => tarefasOrdenadas.filter((t) => t.responsavel_id === user?.id || t.responsavel_id === null),
    [tarefasOrdenadas, user?.id]
  );

  const tarefasEscopo = escopo === "minha" ? minhaFila : tarefasOrdenadas;

  // Quem já assumiu alguma tarefa da fila, para o filtro de responsável.
  const responsaveisIds = useMemo(
    () => [...new Set(tarefas.map((t) => t.responsavel_id).filter((id): id is string => !!id && id !== user?.id))].sort(),
    [tarefas, user?.id]
  );
  const { data: nomesResponsaveis } = useQuery({
    queryKey: ["fila-responsaveis", organization?.id, responsaveisIds],
    queryFn: () => nomesDosUsuarios(responsaveisIds),
    enabled: responsaveisIds.length > 0,
  });

  // A categoria fica de fora do filtro comum para cada aba mostrar a própria contagem.
  const tarefasSemCategoria = useMemo(
    () =>
      filtrarSemCategoria(tarefasEscopo, filtros, {
        userId: user?.id,
        nomeDoAluno: (id) => alunosDaFila?.get(id)?.nome,
      }),
    [tarefasEscopo, filtros, user?.id, alunosDaFila]
  );
  const contagemCategorias = useMemo(() => contarPorCategoria(tarefasSemCategoria), [tarefasSemCategoria]);
  const tarefasFiltradas = useMemo(
    () =>
      filtros.categoria === "todas"
        ? tarefasSemCategoria
        : tarefasSemCategoria.filter((t) => CATEGORIA_DO_TIPO[t.tipo] === filtros.categoria),
    [tarefasSemCategoria, filtros.categoria]
  );
  const filtrando = JSON.stringify(filtros) !== JSON.stringify(FILTROS_PADRAO);

  const assumirTarefa = useMutation({
    mutationFn: async (tarefaId: string) => {
      if (!user) throw new Error("Usuário não autenticado");
      await exigirGravacao(supabase.from("tarefas").update({ responsavel_id: user.id }).eq("id", tarefaId).select("id"));
    },
    onSuccess: () => {
      toast({ title: "Pendência assumida", description: "Ela agora está na sua fila." });
      void queryClient.invalidateQueries({ queryKey: ["tarefas-fila", organization?.id] });
    },
    onError: (error: Error) => {
      toast({ title: "Não foi possível assumir", description: error.message, variant: "destructive" });
    },
  });

  const concluirTarefa = useMutation({
    mutationFn: async () => {
      if (!tarefaSelecionada) return;
      await exigirGravacao(supabase
        .from("tarefas")
        .update({ status: "concluida", desfecho_acao: desfecho })
        .eq("id", tarefaSelecionada.id).select("id"));
    },
    onSuccess: () => {
      toast({ title: "Tarefa encerrada", description: "Desfecho registrado com sucesso." });
      setTarefaSelecionada(null);
      setDesfecho("");
      void queryClient.invalidateQueries({ queryKey: ["tarefas-fila", organization?.id] });
    },
    onError: (error: Error) => {
      toast({ title: "Não foi possível encerrar", description: error.message, variant: "destructive" });
    },
  });

  // Marca a data combinada com o aluno (ex.: consulta de Acolhimento
  // M.A.P.A.®) sem encerrar a tarefa — o desfecho só é registrado depois
  // que o encontro realmente acontece. O aluno passa a ver essa data real
  // no card "Próximo Evento" do dashboard dele.
  const agendarTarefa = useMutation({
    mutationFn: async () => {
      if (!tarefaAgendar || !dataAgendadaInput) return;
      await exigirGravacao(supabase
        .from("tarefas")
        .update({ data_agendada: new Date(dataAgendadaInput).toISOString() })
        .eq("id", tarefaAgendar.id).select("id"));
    },
    onSuccess: () => {
      toast({ title: "Agendado!", description: "O aluno já vê essa data no app dele." });
      setTarefaAgendar(null);
      setDataAgendadaInput("");
      void queryClient.invalidateQueries({ queryKey: ["tarefas-fila", organization?.id] });
    },
    onError: (error: Error) => {
      toast({ title: "Não foi possível agendar", description: error.message, variant: "destructive" });
    },
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <ClipboardList className="h-5 w-5 text-primary" />
        <h1 className="text-xl font-bold">Minha Fila</h1>
      </div>

      <Tabs value={escopo} onValueChange={(v) => setEscopo(v as "minha" | "organizacao" | "historico")}>
        <TabsList className="h-auto flex-wrap">
          <TabsTrigger value="minha">Minha Fila</TabsTrigger>
          <TabsTrigger value="organizacao">Fila da Organização</TabsTrigger>
          <TabsTrigger value="historico">Histórico</TabsTrigger>
        </TabsList>

        <TabsContent value="historico" className="space-y-4 mt-4">
          {organization && <HistoricoDaFila organizationId={organization.id} userId={user?.id} />}
        </TabsContent>

        <TabsContent value={escopo === "historico" ? "minha" : escopo} className="space-y-4 mt-4">
          <Tabs value={filtros.categoria} onValueChange={(v) => mudarFiltro("categoria", v as CategoriaFila | "todas")}>
            <TabsList className="h-auto flex-wrap" aria-label="Categorias da fila">
              <TabsTrigger value="todas">Todas ({tarefasSemCategoria.length})</TabsTrigger>
              {(Object.keys(CATEGORIAS_FILA) as CategoriaFila[])
                // Sem tarefa na categoria, sem aba (a recepção nunca recebe as de saúde).
                .filter((c) => contagemCategorias[c] > 0 || filtros.categoria === c)
                .map((c) => (
                  <TabsTrigger key={c} value={c}>
                    {CATEGORIAS_FILA[c]} ({contagemCategorias[c]})
                  </TabsTrigger>
                ))}
            </TabsList>
          </Tabs>

          <div className="flex flex-wrap items-center gap-2">
            <Input
              className="w-full sm:w-[220px]"
              placeholder="Buscar pelo nome do aluno"
              aria-label="Buscar pelo nome do aluno"
              value={filtros.busca}
              onChange={(e) => mudarFiltro("busca", e.target.value)}
            />

            <Select value={filtros.responsavel} onValueChange={(v) => mudarFiltro("responsavel", v)}>
              <SelectTrigger className="w-[180px]" aria-label="Responsável"><SelectValue placeholder="Responsável" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Qualquer responsável</SelectItem>
                <SelectItem value="eu">Assumidas por mim</SelectItem>
                <SelectItem value="ninguem">Sem responsável</SelectItem>
                {responsaveisIds.map((id) => (
                  <SelectItem key={id} value={id}>{nomesResponsaveis?.get(id) ?? "Equipe"}</SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={filtros.prazo} onValueChange={(v) => mudarFiltro("prazo", v as FiltroPrazo)}>
              <SelectTrigger className="w-[150px]" aria-label="Prazo"><SelectValue placeholder="Prazo" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Qualquer prazo</SelectItem>
                <SelectItem value="vencida">Vencidas</SelectItem>
                <SelectItem value="hoje">Vencem hoje</SelectItem>
                <SelectItem value="semana">Esta semana</SelectItem>
              </SelectContent>
            </Select>

            <Select value={filtros.prioridade} onValueChange={(v) => mudarFiltro("prioridade", v as Prioridade | "todas")}>
              <SelectTrigger className="w-[160px]" aria-label="Prioridade"><SelectValue placeholder="Prioridade" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="todas">Toda prioridade</SelectItem>
                {(Object.keys(PRIORIDADE_LABEL) as Prioridade[]).map((p) => (
                  <SelectItem key={p} value={p}>
                    <span className="inline-flex items-center gap-1.5">
                      <span className={cn("h-2 w-2 rounded-full shrink-0", PRIORIDADE_DOT_COLOR[p])} />
                      {PRIORIDADE_LABEL[p]}
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={filtros.status} onValueChange={(v) => mudarFiltro("status", v as Status | "todas")}>
              <SelectTrigger className="w-[160px]" aria-label="Situação"><SelectValue placeholder="Situação" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="todas">Toda situação</SelectItem>
                {FILTRO_STATUS_OPCOES.map((s) => (
                  <SelectItem key={s} value={s}>{STATUS_LABEL[s]}</SelectItem>
                ))}
              </SelectContent>
            </Select>

            {filtrando && (
              <Button variant="ghost" size="sm" onClick={() => setFiltros(FILTROS_PADRAO)}>
                Limpar filtros
              </Button>
            )}
          </div>

          {isLoading && <p className="text-sm text-muted-foreground">Carregando...</p>}

          {/* A fila caída não é "nenhuma pendência": é a equipe achando que está em dia. */}
          {erroTarefas && (
            <Card>
              <ErroAoCarregar oQue="a fila" onTentarDeNovo={() => void recarregarTarefas()} tentando={recarregandoTarefas} />
            </Card>
          )}

          {!isLoading && !erroTarefas && tarefasFiltradas.length === 0 && (
            <Card>
              <CardContent className="py-8 text-center text-sm text-muted-foreground">
                Nenhuma pendência encontrada com esses filtros.
              </CardContent>
            </Card>
          )}

          <div className="space-y-3">
            {tarefasFiltradas.map((tarefa) => {
              const TipoIcon = TIPO_ICON[tarefa.tipo];
              const semResponsavel = !tarefa.responsavel_id;
              const souResponsavel = tarefa.responsavel_id === user?.id;
              const vencida = new Date(tarefa.sla_prazo).getTime() < Date.now();
              const conversaDoCartao = tarefa.aluno_id ? conversaCom(tarefa.aluno_id) : null;
              return (
                <Card key={tarefa.id}>
                  <CardHeader className="pb-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="space-y-1">
                        <CardTitle className="text-sm font-semibold">{tarefa.motivo}</CardTitle>
                        <div className="flex flex-wrap gap-1.5">
                          <Badge variant="outline" className={cn("gap-1 font-normal", TIPO_COLOR_CLASS[tarefa.tipo])}>
                            <TipoIcon className="h-3 w-3" />
                            {TIPO_LABEL[tarefa.tipo]}
                          </Badge>
                          {vencida && (
                            <Badge variant="outline" className="gap-1 font-normal bg-red-500/15 text-destructive border-red-500/40">
                              <Clock className="h-3 w-3" />
                              Vencido
                            </Badge>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {tarefa.escalada_em && (
                          <Badge variant="outline" className="text-warning border-orange-500/40">
                            <ArrowUpCircle className="h-3 w-3 mr-1" /> Escalada
                          </Badge>
                        )}
                        <Badge variant={PRIORIDADE_VARIANT[tarefa.prioridade]} className="gap-1.5">
                          <span className={cn("h-1.5 w-1.5 rounded-full", PRIORIDADE_DOT_COLOR[tarefa.prioridade])} />
                          {PRIORIDADE_LABEL[tarefa.prioridade]}
                        </Badge>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    {tarefa.tipo === "avaliacao_baixa" && <ComentarioDaAvaliacao origemEvento={tarefa.origem_evento} />}
                    <p className="text-xs text-muted-foreground">
                      {tarefa.aluno_id && alunosDaFila?.get(tarefa.aluno_id) && `Aluno: ${alunosDaFila.get(tarefa.aluno_id)!.nome} · `}
                      Prazo: {new Date(tarefa.sla_prazo).toLocaleString("pt-BR")} · Status: {STATUS_LABEL[tarefa.status]}
                      {!semResponsavel && !souResponsavel && " · Responsável: outro membro da equipe"}
                      {souResponsavel && " · Responsável: você"}
                    </p>
                    {tarefa.aviso_automatico_em && (
                      <p className="text-xs text-primary flex items-center gap-1">
                        <BellRing className="h-3.5 w-3.5" />
                        Aviso automático enviado ao aluno em {formatarDataBR(tarefa.aviso_automatico_em)}
                      </p>
                    )}
                    {tarefa.acao && <p className="text-sm">{tarefa.acao}</p>}
                    {tarefa.data_agendada && (
                      <p className="text-xs text-primary flex items-center gap-1">
                        <CalendarClock className="h-3.5 w-3.5" />
                        Agendado para {new Date(tarefa.data_agendada).toLocaleString("pt-BR", {
                          day: "2-digit",
                          month: "2-digit",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </p>
                    )}
                    <div className="flex flex-wrap gap-2">
                      {tarefa.tipo === "anamnese" && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setTarefaAgendar(tarefa);
                            setDataAgendadaInput(
                              tarefa.data_agendada ? tarefa.data_agendada.slice(0, 16) : ""
                            );
                          }}
                        >
                          <CalendarClock className="h-3.5 w-3.5 mr-1" />
                          {tarefa.data_agendada ? "Reagendar" : "Agendar"}
                        </Button>
                      )}
                      {semResponsavel && (
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={assumirTarefa.isPending}
                          onClick={() => assumirTarefa.mutate(tarefa.id)}
                        >
                          <UserCheck className="h-3.5 w-3.5 mr-1" />
                          Assumir
                        </Button>
                      )}
                      {conversaDoCartao && (
                        <BotaoMensagem nome={conversaDoCartao.nome} onClick={() => setConversa(conversaDoCartao)} />
                      )}
                      {/* A anamnese é de quem atende a saúde: a recepção não abre (o banco também recusa). */}
                      {tarefa.aluno_id && veSaude && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setAnamneseAlunoId(tarefa.aluno_id)}
                        >
                          <FileText className="h-3.5 w-3.5 mr-1" />
                          Ver Anamnese
                        </Button>
                      )}
                      {tarefa.aluno_id &&
                        // O botão leva à tela de prescrever: só para quem a abre (o professor não abre Dietas, a nutricionista não abre Treinos, a recepção nenhuma das duas).
                        ACOES_RAPIDAS[tarefa.tipo]
                          .filter((acao) => podePrescrever(acao, contexto))
                          .map((acao) => (
                          <Button
                            key={acao}
                            size="sm"
                            variant="outline"
                            onClick={() => prescrever(acao, tarefa.aluno_id!)}
                          >
                            {acao === "treino" ? (
                              <Dumbbell className="h-3.5 w-3.5 mr-1" />
                            ) : (
                              <UtensilsCrossed className="h-3.5 w-3.5 mr-1" />
                            )}
                            Prescrever {acao === "treino" ? "Treino" : "Dieta"}
                          </Button>
                        ))}
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setTarefaSelecionada(tarefa);
                          setDesfecho("");
                        }}
                      >
                        Registrar desfecho e encerrar
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </TabsContent>
      </Tabs>

      <Dialog open={!!tarefaSelecionada} onOpenChange={(open) => !open && setTarefaSelecionada(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Registrar parecer técnico e encerrar</DialogTitle>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="desfecho">Parecer técnico / desfecho da ação (obrigatório)</Label>
            <Textarea
              id="desfecho"
              value={desfecho}
              onChange={(e) => setDesfecho(e.target.value)}
              placeholder='Ex.: "Anamnese analisada e treino de acolhimento B.A.S.E.® montado."'
            />
          </div>
          <DialogFooter>
            <Button
              disabled={!desfecho.trim() || concluirTarefa.isPending}
              onClick={() => concluirTarefa.mutate()}
            >
              Encerrar com desfecho
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!tarefaAgendar} onOpenChange={(open) => !open && setTarefaAgendar(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Agendar — {tarefaAgendar?.motivo}</DialogTitle>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="data-agendada">Data e hora combinadas com o aluno</Label>
            <Input
              id="data-agendada"
              type="datetime-local"
              value={dataAgendadaInput}
              onChange={(e) => setDataAgendadaInput(e.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              Essa data aparece direto no app do aluno, no card "Próximo Evento de Acompanhamento".
            </p>
          </div>
          <DialogFooter>
            <Button
              disabled={!dataAgendadaInput || agendarTarefa.isPending}
              onClick={() => agendarTarefa.mutate()}
            >
              Confirmar agendamento
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConversaDaFilaDialog conversa={conversa} organizationId={organization?.id} onFechar={() => setConversa(null)} />

      <Dialog open={!!anamneseAlunoId} onOpenChange={(open) => !open && setAnamneseAlunoId(null)}>
        <DialogContent className="max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Anamnese de Acolhimento (M.A.P.A.®)</DialogTitle>
          </DialogHeader>
          {isLoadingAnamnese && <p className="text-sm text-muted-foreground">Carregando...</p>}
          {erroAnamnese && (
            <ErroAoCarregar oQue="a anamnese" onTentarDeNovo={() => void recarregarAnamnese()} tentando={recarregandoAnamnese} />
          )}
          {!isLoadingAnamnese && !erroAnamnese && !anamnese && (
            <p className="text-sm text-muted-foreground">Este aluno ainda não concluiu a anamnese de acolhimento.</p>
          )}
          {anamnese && (
            <div className="space-y-3">
              {ANAMNESE_CAMPOS.map(({ key, label }) =>
                anamnese[key] ? (
                  <div key={key} className="space-y-0.5">
                    <p className="text-xs font-semibold text-muted-foreground">{label}</p>
                    <p className="text-sm whitespace-pre-wrap">{String(anamnese[key])}</p>
                  </div>
                ) : null
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

/**
 * O comentário da nota baixa (pesquisa de satisfação). Ele mora na resposta, e
 * não no motivo da tarefa, para a saída do aluno apagá-lo de um lugar só; a
 * tarefa aponta para a resposta pela origem (`avaliacao_baixa:<id>`). Só a
 * gestão vê a tarefa e lê a resposta (20261450010000).
 */
function ComentarioDaAvaliacao({ origemEvento }: { origemEvento: string }) {
  const respostaId = origemEvento.slice("avaliacao_baixa:".length);
  const { data: resposta, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ["fila-comentario-avaliacao", respostaId],
    queryFn: async () => {
      const { data, error } = await supabase.from("pesquisa_satisfacao").select("comentario").eq("id", respostaId).maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  if (isLoading) return null;
  if (error) {
    return <ErroAoCarregar className="p-2" oQue="o comentário do aluno" onTentarDeNovo={() => void refetch()} tentando={isFetching} />;
  }
  return resposta?.comentario ? (
    <blockquote className="border-l-2 border-border pl-3 text-sm whitespace-pre-wrap">“{resposta.comentario}”</blockquote>
  ) : (
    <p className="text-sm text-muted-foreground">O aluno não deixou comentário.</p>
  );
}

type PeriodoHistorico = "7" | "30" | "90" | "365";

/**
 * O histórico da fila: o que foi concluído ou cancelado no período, com o
 * desfecho registrado, quem tratou e quando. Cada linha abre o detalhe. Só
 * leitura: a pendência encerrada não volta a ser trabalhada daqui. A consulta
 * é própria, com chave própria, separada da fila aberta.
 */
function HistoricoDaFila({ organizationId, userId }: { organizationId: string; userId?: string }) {
  const [periodo, setPeriodo] = useState<PeriodoHistorico>("30");
  const [situacao, setSituacao] = useState<"concluida" | "cancelada" | "todas">("todas");
  const [responsavel, setResponsavel] = useState<"todos" | "eu">("todos");
  const [aberta, setAberta] = useState<Tarefa | null>(null);

  const { data, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ["tarefas-historico", organizationId, periodo],
    queryFn: async () => {
      const desde = `${diaBrasilia(-Number(periodo))}T00:00:00-03:00`;
      const tarefas = await todasAsLinhas((de, ate) =>
        supabase
          .from("tarefas")
          .select("*")
          .eq("organization_id", organizationId)
          .in("status", ["concluida", "cancelada"])
          .gte("updated_at", desde)
          .order("id")
          .range(de, ate)
      );
      const alunos = await porLotes([...new Set(tarefas.map((t) => t.aluno_id).filter((id): id is string => !!id))], (lote) =>
        supabase.from("alunos").select("id, user_id").in("id", lote)
      );
      const responsaveis = tarefas.map((t) => t.responsavel_id).filter((id): id is string => !!id);
      const perfis = await perfisDosUsuarios([...new Set([...responsaveis, ...alunos.map((a) => a.user_id)])]);
      const nomeAluno = new Map(alunos.map((a) => [a.id, perfis.get(a.user_id)?.full_name ?? "Aluno"]));
      const nomePessoa = (id: string | null) => (id ? perfis.get(id)?.full_name ?? "Membro da equipe" : "Sem responsável");
      return { tarefas, nomeAluno, nomePessoa };
    },
  });

  const lista = useMemo(() => {
    const quando = (t: Tarefa) => t.concluida_em ?? t.updated_at;
    return (data?.tarefas ?? [])
      .filter((t) => situacao === "todas" || t.status === situacao)
      .filter((t) => responsavel === "todos" || t.responsavel_id === userId)
      .sort((a, b) => quando(b).localeCompare(quando(a)));
  }, [data, situacao, responsavel, userId]);

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <Select value={periodo} onValueChange={(v) => setPeriodo(v as PeriodoHistorico)}>
          <SelectTrigger className="w-[170px]" aria-label="Período"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="7">Últimos 7 dias</SelectItem>
            <SelectItem value="30">Últimos 30 dias</SelectItem>
            <SelectItem value="90">Últimos 90 dias</SelectItem>
            <SelectItem value="365">Último ano</SelectItem>
          </SelectContent>
        </Select>
        <Select value={situacao} onValueChange={(v) => setSituacao(v as "concluida" | "cancelada" | "todas")}>
          <SelectTrigger className="w-[230px]" aria-label="Situação"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="todas">Concluídas e canceladas</SelectItem>
            <SelectItem value="concluida">Só concluídas</SelectItem>
            <SelectItem value="cancelada">Só canceladas</SelectItem>
          </SelectContent>
        </Select>
        <Select value={responsavel} onValueChange={(v) => setResponsavel(v as "todos" | "eu")}>
          <SelectTrigger className="w-[170px]" aria-label="Responsável"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="todos">Toda a equipe</SelectItem>
            <SelectItem value="eu">Tratadas por mim</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {isLoading && <p className="text-sm text-muted-foreground" role="status">Carregando...</p>}
      {error && (
        <Card>
          <ErroAoCarregar oQue="o histórico da fila" onTentarDeNovo={() => void refetch()} tentando={isFetching} />
        </Card>
      )}
      {!isLoading && !error && lista.length === 0 && (
        <Card>
          <CardContent className="py-8 text-center text-sm text-muted-foreground">
            Nenhuma pendência encerrada nesse período com esses filtros.
          </CardContent>
        </Card>
      )}

      <div className="space-y-2">
        {lista.map((t) => {
          const TipoIcon = TIPO_ICON[t.tipo];
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setAberta(t)}
              className="w-full text-left rounded-lg border bg-card p-3 hover:border-primary transition-colors"
            >
              <div className="flex items-start justify-between gap-2">
                <p className="text-sm font-medium min-w-0">{t.motivo}</p>
                <Badge variant={t.status === "concluida" ? "secondary" : "outline"} className="shrink-0">{STATUS_LABEL[t.status]}</Badge>
              </div>
              <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1 flex-wrap">
                <TipoIcon className="h-3 w-3" /> {TIPO_LABEL[t.tipo]}
                {t.aluno_id && data?.nomeAluno.get(t.aluno_id) && <> · {data.nomeAluno.get(t.aluno_id)}</>}
                {" · "}
                {formatarDataBR(t.concluida_em ?? t.updated_at)} · {data?.nomePessoa(t.responsavel_id)}
              </p>
            </button>
          );
        })}
      </div>

      <Dialog open={!!aberta} onOpenChange={(o) => !o && setAberta(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{aberta?.motivo}</DialogTitle>
          </DialogHeader>
          {aberta && (
            <DetalheDaTarefa
              tarefa={aberta}
              aluno={aberta.aluno_id ? data?.nomeAluno.get(aberta.aluno_id) ?? "Aluno" : null}
              responsavel={data?.nomePessoa(aberta.responsavel_id) ?? null}
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
