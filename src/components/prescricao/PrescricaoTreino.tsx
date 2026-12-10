import { useEffect, useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { todasAsLinhas } from "@/lib/paginar";
import { perfisDosUsuarios } from "@/lib/perfis";
import { useRascunho } from "@/hooks/useRascunho";
import { chaveRascunho, descreverQuandoSalvou } from "@/lib/rascunho";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Plus, Trash2, FolderOpen, UserRound, Pencil } from "lucide-react";
import { exigirGravacao } from "@/lib/gravacao";
import { useToast } from "@/hooks/use-toast";
import { AcervoPainel } from "@/components/admin/AcervoPainel";
import { SeletorExercicio } from "@/components/acervo/SeletorExercicio";
import { EditorSeries } from "@/components/acervo/EditorSeries";
import { MiniaturaExercicio } from "@/components/acervo/MidiaExercicio";
import { useModeloExercicio } from "@/hooks/useModeloExercicio";
import { escolherMidiaExercicio, exercicioDoAcervo, globaisPorNome } from "@/lib/modeloExercicio";
import { DIVISOES, divisoesDoTreino, paraGravar, rotuloTecnica, seriesDoExercicio, type SerieDetalhe } from "@/lib/seriesTreino";
import { formatarDataBR } from "@/lib/dataBrasilia";
import { ErroAoCarregar } from "@/components/ErroAoCarregar";
import { bibliotecaDoEscopo, exercicioDoEscopo, type EscopoPrescricao } from "@/components/prescricao/escopo";
import { TreinoDoZero } from "@/components/prescricao/TreinoDoZero";
import { SugerirPeloMapa } from "@/components/prescricao/SugerirPeloMapa";
import { AprovacoesDoCoordenador } from "@/components/prescricao/AprovacoesDoCoordenador";
import { LIMITE_MUDANCA, mudancaDaFicha } from "@/lib/fichaPeloMapa";
import { SugestaoProgressao } from "@/components/prescricao/SugestaoProgressao";
import { doresDoUltimoMapa } from "@/components/mapa/consultasMapa";
import { itensDoSnapshot, itensParaPublicar, problemaDoTreinoDoZero, type ItemDoZero } from "@/lib/treinoDoZero";

const SERIES_PADRAO: SerieDetalhe[] = Array.from({ length: 3 }, () => ({ reps: "12", descanso_seg: 60, tecnica: null }));

const EXERCICIO_VAZIO = {
  nome_exercicio: "",
  divisao: "A",
  series_lista: SERIES_PADRAO,
  observacoes: "",
  video_url: "",
  descricao_execucao: "",
  gif_url: "",
  equipamento: "",
  exercicio_id: "",
};

const STATUS_TREINO_LABEL: Record<string, string> = {
  ativo: "Ativo",
  inativo: "Inativo",
  concluido: "Concluído",
};

/**
 * Biblioteca de modelos de treino e publicação para o aluno.
 *
 * Serve à academia (`/admin/treinos`) e ao mentor da ArkeFit (ficha do aluno
 * do Método, na Mentoria). O que muda entre os dois está em `escopo`: de qual
 * biblioteca vêm os modelos e para quem se publica. Quem pode publicar para
 * quem é o banco que decide; a tela só não oferece o que seria recusado.
 */
export function PrescricaoTreino({
  escopo,
  alunoInicial,
  aoPublicar,
  aoCancelar,
  rodape,
}: {
  escopo: EscopoPrescricao;
  alunoInicial?: string;
  aoPublicar?: () => void;
  aoCancelar?: () => void;
  /** "fixo": barra no pé da página (tela da academia). "embutido": botão dentro do cartão (ficha do mentor). */
  rodape: "fixo" | "embutido";
}) {
  const { toast } = useToast();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const biblioteca = bibliotecaDoEscopo(escopo);
  const alunoFixo = escopo.tipo === "metodo" ? escopo.aluno : null;

  const [novoModeloTitulo, setNovoModeloTitulo] = useState("");
  const [modeloSelecionado, setModeloSelecionado] = useState<string | null>(null);
  const [novoExercicio, setNovoExercicio] = useState(EXERCICIO_VAZIO);
  const [exercicioBibliotecaId, setExercicioBibliotecaId] = useState("");

  // Rascunho do exercício em digitação.
  //
  // Os exercícios já adicionados estão no banco — só o que está sendo
  // escrito agora corre risco. Parece pouco, mas `descricao_execucao` é
  // onde o professor escreve a orientação de execução por extenso, e
  // reescrever um parágrafo é o tipo de perda que faz a pessoa abreviar na
  // segunda tentativa.
  //
  // A chave inclui o modelo: rascunho de uma ficha jamais aparece noutra.
  const { rascunhoDisponivel: exercicioSalvo, descartar: descartarExercicio } = useRascunho(
    modeloSelecionado ? chaveRascunho("treino-exercicio", modeloSelecionado) : null,
    novoExercicio,
    { ativo: !!novoExercicio.nome_exercicio || !!novoExercicio.descricao_execucao }
  );

  // Aqui restaurar é seguro sem perguntar: o campo está vazio, o rascunho é
  // do mesmo modelo e da mesma sessão. Não há dado de outra intenção para
  // sobrescrever.
  useEffect(() => {
    if (exercicioSalvo?.dados && !novoExercicio.nome_exercicio) {
      // Completa com o padrão: rascunho de antes das séries individuais não tem series_lista.
      setNovoExercicio({ ...EXERCICIO_VAZIO, ...exercicioSalvo.dados });
      descartarExercicio();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exercicioSalvo]);

  // A consulta não filtra: a regra de acesso devolve o acervo global e os
  // exercícios próprios das academias da pessoa. Por isso a chave leva a
  // pessoa: a lista de uma academia não pode servir a quem entra depois. O
  // seletor mostra só o global e o da academia do aluno (`exercicioDoEscopo`).
  const { data: todosOsExercicios = [] } = useQuery({
    queryKey: ["exercicios-biblioteca", user?.id ?? null],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("exercicios_biblioteca")
        .select(
          "id, nome, grupo_muscular, grupos_musculares, equipamento, organization_id, ativo, series_padrao, repeticoes_padrao, descanso_padrao_seg, video_url, descricao_execucao, gif_url, gif_masculino_url, gif_feminino_url, locais"
        )
        .order("grupo_muscular")
        .order("nome");
      if (error) throw error;
      return data;
    },
  });
  // A miniatura da ficha segue o modelo que a pessoa escolheu: os GIFs por
  // modelo vêm do acervo, pelo exercicio_id do item; sem ele, pelo exercício
  // global de nome exato; sem par, o gif_url do item.
  const { preferencia: modeloPreferido } = useModeloExercicio();
  const acervoPorId = useMemo(() => new Map(todosOsExercicios.map((e) => [e.id, e])), [todosOsExercicios]);
  const acervoGlobalPorNome = useMemo(() => globaisPorNome(todosOsExercicios), [todosOsExercicios]);
  const bibliotecaExercicios = useMemo(
    () => todosOsExercicios.filter((e) => exercicioDoEscopo(escopo, e.organization_id)),
    [todosOsExercicios, escopo],
  );

  const aplicarExercicioBiblioteca = (id: string) => {
    setExercicioBibliotecaId(id);
    const item = bibliotecaExercicios.find((e) => e.id === id);
    if (!item) return;
    setNovoExercicio((p) => ({
      ...p,
      nome_exercicio: item.nome,
      series_lista: seriesDoExercicio({
        series: item.series_padrao,
        repeticoes: item.repeticoes_padrao,
        descanso_seg: item.descanso_padrao_seg,
      }),
      video_url: item.video_url ?? "",
      descricao_execucao: item.descricao_execucao ?? "",
      gif_url: item.gif_url ?? "",
      equipamento: item.equipamento ?? "",
      exercicio_id: item.id,
    }));
  };

  const alunoDeInicio = alunoFixo?.id ?? alunoInicial ?? "";
  const [abaAtiva, setAbaAtiva] = useState(alunoInicial ? "publicar" : "biblioteca");
  const [alunoPublicar, setAlunoPublicar] = useState<string>(alunoDeInicio);
  const [modeloPublicar, setModeloPublicar] = useState<string>("");
  const [tituloPublicar, setTituloPublicar] = useState("");
  const [validadeFim, setValidadeFim] = useState("");
  const [modeloCarregadoId, setModeloCarregadoId] = useState<string | null>(null);
  const [perfilAberto, setPerfilAberto] = useState(false);
  // Publicar a partir de um modelo da biblioteca ou montar o treino do zero,
  // só para este aluno (09/10/2026).
  const [origem, setOrigem] = useState<"modelo" | "zero">("modelo");
  const [itensDoZero, setItensDoZero] = useState<ItemDoZero[]>([]);
  // A ficha que veio do Mapa: a base para medir quanto o professor mudou (regra do coordenador).
  const [fichaSugerida, setFichaSugerida] = useState<ItemDoZero[] | null>(null);
  // Editar o treino já publicado (10/11/2026): o conteúdo vai para o editor do
  // zero, e publicar gera uma versão nova; a anterior fica inativa no histórico.
  const [editando, setEditando] = useState<{ id: string; titulo: string } | null>(null);

  // O treino do zero só existe na tela até ser publicado: uma lista inteira
  // de exercícios é a digitação cara que o rascunho protege. A chave é a do
  // aluno fixo (ficha do Método) ou a da biblioteca; nunca restaura sozinho.
  const { rascunhoDisponivel: treinoDoZeroSalvo, descartar: descartarTreinoDoZero } = useRascunho(
    chaveRascunho("treino-do-zero", alunoFixo?.id ?? biblioteca.chave),
    itensDoZero,
    { ativo: itensDoZero.length > 0 }
  );

  useEffect(() => {
    if (alunoInicial) {
      setAlunoPublicar(alunoInicial);
      setAbaAtiva("publicar");
    }
  }, [alunoInicial]);

  // Alterações ainda não salvas: rascunho de modelo/exercício não confirmado
  // ou seleção de publicação preenchida mas não enviada.
  const temAlteracoesNaoSalvas = useMemo(
    () =>
      novoModeloTitulo.trim() !== "" ||
      novoExercicio.nome_exercicio.trim() !== "" ||
      tituloPublicar.trim() !== "" ||
      validadeFim !== "" ||
      itensDoZero.length > 0,
    [novoModeloTitulo, novoExercicio.nome_exercicio, tituloPublicar, validadeFim, itensDoZero.length]
  );

  const cancelar = () => {
    if (temAlteracoesNaoSalvas) {
      const confirmar = window.confirm("Você tem alterações não salvas. Deseja realmente sair sem salvar?");
      if (!confirmar) return;
    }
    aoCancelar?.();
  };

  const {
    data: modelos = [],
    error: erroModelos,
    refetch: recarregarModelos,
    isFetching: recarregandoModelos,
  } = useQuery({
    queryKey: ["modelos-treino", biblioteca.chave],
    queryFn: async () => {
      const consulta = supabase.from("modelos_treino").select("id, titulo").order("titulo");
      const { data, error } = await (escopo.tipo === "academia"
        ? consulta.eq("organization_id", escopo.organizationId)
        : consulta.eq("biblioteca", "metodo"));
      if (error) throw error;
      return data;
    },
  });

  const {
    data: exercicios = [],
    error: erroExercicios,
    refetch: recarregarExercicios,
    isFetching: recarregandoExercicios,
  } = useQuery({
    queryKey: ["modelo-treino-exercicios", modeloSelecionado],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("modelo_treino_exercicios")
        .select("*")
        .eq("modelo_id", modeloSelecionado!)
        .order("ordem");
      if (error) throw error;
      return data;
    },
    enabled: !!modeloSelecionado,
  });

  const { data: alunos = [] } = useQuery({
    queryKey: ["admin-alunos-select", escopo.tipo === "academia" ? escopo.organizationId : null],
    queryFn: async () => {
      if (escopo.tipo !== "academia") return [];
      const alunosData = await todasAsLinhas((de, ate) =>
        supabase
          .from("alunos")
          .select("id, user_id, metodo_arke_status")
          .eq("organization_id", escopo.organizationId)
          .order("id")
          .range(de, ate)
      );
      const perfis = await perfisDosUsuarios(alunosData.map((a) => a.user_id));
      const nomeByUserId = new Map([...perfis].map(([id, p]) => [id, p.full_name]));
      return alunosData.map((a) => ({
        id: a.id,
        nome: nomeByUserId.get(a.user_id) ?? "—",
        // O treino do aluno do Método é prescrito pelo mentor da ArkeFit, e o banco recusa a academia.
        doMetodo: a.metodo_arke_status === "ativo",
      }));
    },
    enabled: escopo.tipo === "academia",
  });

  const {
    data: historico = [],
    error: erroHistorico,
    refetch: recarregarHistorico,
    isFetching: recarregandoHistorico,
  } = useQuery({
    queryKey: ["treinos-historico", alunoPublicar],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("treinos")
        .select("id, titulo, status, versao_id, validade_inicio, validade_fim, created_at, prescritor_registro")
        .eq("aluno_id", alunoPublicar)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
    enabled: !!alunoPublicar,
  });

  const {
    data: exerciciosModeloCarregado = [],
    error: erroCarregado,
    refetch: recarregarCarregado,
    isFetching: recarregandoCarregado,
  } = useQuery({
    queryKey: ["modelo-treino-exercicios-carregado", modeloCarregadoId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("modelo_treino_exercicios")
        .select("*")
        .eq("modelo_id", modeloCarregadoId!)
        .order("ordem");
      if (error) throw error;
      return data;
    },
    enabled: !!modeloCarregadoId,
  });

  const { data: perfilAluno } = useQuery({
    queryKey: ["aluno-perfil-rapido", alunoPublicar],
    queryFn: async () => {
      const [{ data: alunoRow }, { data: anamneseRow }] = await Promise.all([
        supabase.from("alunos").select("objetivo").eq("id", alunoPublicar).maybeSingle(),
        supabase.from("anamnese_acolhimento").select("dores_lesoes").eq("aluno_id", alunoPublicar).maybeSingle(),
      ]);
      return {
        objetivo: alunoRow?.objetivo ?? null,
        // Quem entrou pelo Mapa não tem anamnese de texto: as dores vêm das respostas do Mapa.
        doresLesoes: anamneseRow?.dores_lesoes || (await doresDoUltimoMapa(alunoPublicar)),
      };
    },
    enabled: !!alunoPublicar && perfilAberto,
  });

  const ultimaFichaAtiva = historico.find((h) => h.status === "ativo") ?? null;

  const criarModelo = useMutation({
    mutationFn: async (titulo: string) => {
      const { data, error } = await supabase
        .from("modelos_treino")
        .insert({ organization_id: biblioteca.organization_id, biblioteca: biblioteca.biblioteca, titulo })
        .select("id")
        .single();
      if (error) throw error;
      return data.id;
    },
    onSuccess: (id) => {
      setNovoModeloTitulo("");
      setModeloSelecionado(id);
      void queryClient.invalidateQueries({ queryKey: ["modelos-treino", biblioteca.chave] });
    },
    onError: (error: Error) => toast({ title: "Erro ao criar modelo", description: error.message, variant: "destructive" }),
  });

  const adicionarExercicio = useMutation({
    mutationFn: async () => {
      if (!modeloSelecionado) throw new Error("Selecione um modelo");
      const { error } = await supabase.from("modelo_treino_exercicios").insert({
        modelo_id: modeloSelecionado,
        ordem: exercicios.length,
        divisao: novoExercicio.divisao,
        nome_exercicio: novoExercicio.nome_exercicio,
        // Resumo nos campos antigos + detalhe só quando as séries diferem.
        ...paraGravar(novoExercicio.series_lista),
        equipamento: novoExercicio.equipamento || null,
        exercicio_id: novoExercicio.exercicio_id || null,
        observacoes: novoExercicio.observacoes || null,
        video_url: novoExercicio.video_url || null,
        descricao_execucao: novoExercicio.descricao_execucao || null,
        gif_url: novoExercicio.gif_url || null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      // A próxima entra na mesma divisão: normalmente se monta uma divisão inteira de cada vez.
      setNovoExercicio((p) => ({ ...EXERCICIO_VAZIO, divisao: p.divisao }));
      setExercicioBibliotecaId("");
      descartarExercicio();
      void queryClient.invalidateQueries({ queryKey: ["modelo-treino-exercicios", modeloSelecionado] });
    },
    onError: (error: Error) => toast({ title: "Erro ao adicionar exercício", description: error.message, variant: "destructive" }),
  });

  const removerExercicio = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("modelo_treino_exercicios").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["modelo-treino-exercicios", modeloSelecionado] }),
  });

  const organizacaoDaAcademia = escopo.tipo === "academia" ? escopo.organizationId : null;
  const coordenacao = useQuery({
    queryKey: ["coordenacao-treino", organizacaoDaAcademia, user?.id ?? null],
    enabled: !!organizacaoDaAcademia && !!user?.id,
    queryFn: async () => {
      const [tem, eu] = await Promise.all([
        supabase.rpc("academia_tem_coordenador", { _organization_id: organizacaoDaAcademia! }),
        supabase.from("organization_members").select("role, coordenador").eq("organization_id", organizacaoDaAcademia!).eq("user_id", user!.id).maybeSingle(),
      ]);
      if (tem.error) throw tem.error;
      if (eu.error) throw eu.error;
      // Quem decide (o coordenador e a gestão) publica direto.
      const decide = eu.data?.role === "gestor" || !!eu.data?.coordenador;
      return { regraValendo: tem.data === true && !decide, decide };
    },
  });
  const mudancaAtual = fichaSugerida ? mudancaDaFicha(fichaSugerida, itensDoZero) : 0;
  const vaiAoCoordenador = origem === "zero" && !!coordenacao.data?.regraValendo && mudancaAtual > LIMITE_MUDANCA;

  const publicar = useMutation({
    mutationFn: async (
      dados: { aluno: string; titulo: string; validadeFim: string; substitui?: string } & (
        | { origem: "modelo"; modelo: string }
        | { origem: "zero"; itens: ItemDoZero[]; aoCoordenador?: number }
      )
    ) => {
      if (dados.origem === "zero") {
        if (!dados.aluno || !dados.titulo) throw new Error("Preencha aluno e título");
        const problema = problemaDoTreinoDoZero(dados.itens);
        if (problema) throw new Error(problema);
        if (dados.aoCoordenador !== undefined) {
          const { error } = await supabase.rpc("pedir_aprovacao_treino", {
            _aluno_id: dados.aluno,
            _titulo: dados.titulo,
            _itens: itensParaPublicar(dados.itens),
            _mudanca: Math.round(dados.aoCoordenador * 1000) / 1000,
            _validade_fim: dados.validadeFim || undefined,
          });
          if (error) throw error;
          return;
        }
        const { error } = await supabase.rpc("publicar_treino_do_zero", {
          _aluno_id: dados.aluno,
          _titulo: dados.titulo,
          _itens: itensParaPublicar(dados.itens),
          _validade_fim: dados.validadeFim || undefined,
        });
        if (error) throw error;
        // ponytail: duas chamadas, não uma transação. Se esta falhar, ficam dois ativos e o app abre o mais recente, que é o novo.
        if (dados.substitui) {
          await exigirGravacao(supabase.from("treinos").update({ status: "inativo" }).eq("id", dados.substitui).select("id"));
        }
        return;
      }
      if (!dados.aluno || !dados.modelo || !dados.titulo) throw new Error("Preencha aluno, modelo e título");
      const { error } = await supabase.rpc("publicar_treino", {
        _aluno_id: dados.aluno,
        _modelo_id: dados.modelo,
        _titulo: dados.titulo,
        _validade_fim: dados.validadeFim || undefined,
      });
      if (error) throw error;
    },
    onSuccess: (_, dados) => {
      const aoCoordenador = dados.origem === "zero" && dados.aoCoordenador !== undefined;
      toast({
        title: aoCoordenador ? "Ficha enviada ao coordenador" : dados.substitui ? "Treino atualizado!" : "Treino publicado!",
        description: aoCoordenador
          ? "Ela mudou mais de 40% da sugerida pelo Mapa. O aluno recebe assim que o coordenador aprovar."
          : dados.substitui
          ? "A versão nova já está com o aluno; a anterior ficou no histórico, como inativa."
          : "O snapshot foi congelado e já está disponível para o aluno.",
      });
      setEditando(null);
      setTituloPublicar("");
      setValidadeFim("");
      if (dados.origem === "zero") {
        setFichaSugerida(null);
        void queryClient.invalidateQueries({ queryKey: ["aprovacoes-treino"] });
        setItensDoZero([]);
        descartarTreinoDoZero();
      }
      void queryClient.invalidateQueries({ queryKey: ["treinos-historico", alunoPublicar] });
      // Ficha que foi ao coordenador não foi publicada: fica na tela, com o pedido no topo da aba.
      if (!aoCoordenador) aoPublicar?.();
    },
    onError: (error: Error) => toast({ title: "Erro ao publicar", description: error.message, variant: "destructive" }),
  });

  const problemaDoZero = origem === "zero" ? problemaDoTreinoDoZero(itensDoZero) : null;
  const podePublicar =
    !!alunoPublicar &&
    !!tituloPublicar &&
    (origem === "modelo" ? !!modeloPublicar : !problemaDoZero) &&
    !publicar.isPending;
  const publicarAgora = () =>
    publicar.mutate(
      origem === "zero"
        ? {
            origem,
            aluno: alunoPublicar,
            itens: itensDoZero,
            titulo: tituloPublicar,
            validadeFim,
            substitui: editando?.id,
            ...(vaiAoCoordenador ? { aoCoordenador: mudancaAtual } : {}),
          }
        : { origem, aluno: alunoPublicar, modelo: modeloPublicar, titulo: tituloPublicar, validadeFim }
    );

  const editarTreino = async (id: string) => {
    const { data, error } = await supabase
      .from("treinos")
      .select("id, titulo, validade_fim, snapshot_conteudo")
      .eq("id", id)
      .single();
    if (error) {
      toast({ title: "Não foi possível abrir o treino", description: error.message, variant: "destructive" });
      return;
    }
    setOrigem("zero");
    setItensDoZero(itensDoSnapshot(data.snapshot_conteudo));
    setTituloPublicar(data.titulo);
    setValidadeFim(data.validade_fim ?? "");
    setEditando({ id: data.id, titulo: data.titulo });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const cancelarEdicao = () => {
    setEditando(null);
    setItensDoZero([]);
    setTituloPublicar("");
    setValidadeFim("");
  };

  return (
    <div className="space-y-4">
      <Tabs value={abaAtiva} onValueChange={setAbaAtiva}>
        <TabsList>
          <TabsTrigger value="biblioteca">
            {escopo.tipo === "metodo" ? "Biblioteca do Método" : "Biblioteca de Modelos"}
          </TabsTrigger>
          <TabsTrigger value="publicar">Publicar para Aluno</TabsTrigger>
          {/* O acervo global é mantido em Visão Master → Acervo Global. */}
          {escopo.tipo === "academia" && <TabsTrigger value="acervo">Acervo de Exercícios</TabsTrigger>}
        </TabsList>

        <TabsContent value="biblioteca" className="space-y-4">
          {escopo.tipo === "metodo" && (
            <p className="text-xs text-muted-foreground">
              Modelos do Método ARKE: só a equipe da ArkeFit vê e usa. As academias não enxergam esta biblioteca.
            </p>
          )}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Novo modelo</CardTitle>
            </CardHeader>
            <CardContent className="flex gap-2">
              <Input placeholder="Título do modelo" value={novoModeloTitulo} onChange={(e) => setNovoModeloTitulo(e.target.value)} />
              <Button
                disabled={!novoModeloTitulo.trim() || criarModelo.isPending}
                onClick={() => criarModelo.mutate(novoModeloTitulo.trim())}
              >
                <Plus className="h-4 w-4 mr-1" /> Criar
              </Button>
            </CardContent>
          </Card>

          <div className="flex flex-wrap gap-2">
            {modelos.map((m) => (
              <Button
                key={m.id}
                variant={modeloSelecionado === m.id ? "default" : "outline"}
                size="sm"
                onClick={() => setModeloSelecionado(m.id)}
              >
                {m.titulo}
              </Button>
            ))}
          </div>

          {modeloSelecionado && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Exercícios</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {erroExercicios && exercicios.length === 0 ? (
                  <ErroAoCarregar
                    oQue="os exercícios do modelo"
                    onTentarDeNovo={() => void recarregarExercicios()}
                    tentando={recarregandoExercicios}
                  />
                ) : (
                  exercicios.length === 0 && <p className="text-sm text-muted-foreground">Nenhum exercício neste modelo ainda.</p>
                )}
                {divisoesDoTreino(exercicios).map((div) => (
                  <div key={div} className="space-y-1">
                    <p className="text-sm font-semibold">Treino {div}</p>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Exercício</TableHead>
                          <TableHead>Séries</TableHead>
                          <TableHead />
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {exercicios
                          .filter((ex) => (ex.divisao || "A") === div)
                          .map((ex) => {
                            const series = seriesDoExercicio(ex);
                            const tecnicas = [...new Set(series.map((x) => rotuloTecnica(x.tecnica)).filter(Boolean))];
                            return (
                              <TableRow key={ex.id}>
                                <TableCell>
                                  <div className="flex items-center gap-2">
                                    <MiniaturaExercicio
                                      imagemUrl={
                                        escolherMidiaExercicio(
                                          {
                                            ...ex,
                                            gif_masculino_url: exercicioDoAcervo(ex, acervoPorId, acervoGlobalPorNome)?.gif_masculino_url,
                                            gif_feminino_url: exercicioDoAcervo(ex, acervoPorId, acervoGlobalPorNome)?.gif_feminino_url,
                                          },
                                          modeloPreferido,
                                        ).imagemUrl
                                      }
                                      videoUrl={ex.video_url}
                                      nome={ex.nome_exercicio}
                                    />
                                    <span>{ex.nome_exercicio}</span>
                                  </div>
                                </TableCell>
                                <TableCell className="text-sm">
                                  {series.length} × {ex.repeticoes}
                                  <span className="text-muted-foreground"> · {ex.descanso_seg}s</span>
                                  {tecnicas.map((t) => (
                                    <Badge key={t} variant="outline" className="ml-1 text-[10px]">
                                      {t}
                                    </Badge>
                                  ))}
                                </TableCell>
                                <TableCell className="w-10">
                                  <Button variant="ghost" size="icon" aria-label={`Remover ${ex.nome_exercicio}`} onClick={() => removerExercicio.mutate(ex.id)}>
                                    <Trash2 className="h-4 w-4" />
                                  </Button>
                                </TableCell>
                              </TableRow>
                            );
                          })}
                      </TableBody>
                    </Table>
                  </div>
                ))}

                <div className="pt-3 border-t border-border space-y-3">
                  <div className="space-y-1.5">
                    <Label className="text-xs text-muted-foreground">Divisão</Label>
                    <div className="flex flex-wrap gap-1.5" role="group" aria-label="Divisão do treino">
                      {DIVISOES.filter((d) => divisoesDoTreino(exercicios).includes(d) || d === DIVISOES[Math.min(DIVISOES.length - 1, divisoesDoTreino(exercicios).length)]).map((d) => (
                        <Button
                          key={d}
                          type="button"
                          size="sm"
                          variant={novoExercicio.divisao === d ? "default" : "outline"}
                          aria-pressed={novoExercicio.divisao === d}
                          onClick={() => setNovoExercicio((p) => ({ ...p, divisao: d }))}
                        >
                          Treino {d}
                        </Button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs text-muted-foreground">Escolha no acervo (filtre por grupo, equipamento e local)</Label>
                    <SeletorExercicio exercicios={bibliotecaExercicios} selecionadoId={exercicioBibliotecaId} onSelect={(ex) => aplicarExercicioBiblioteca(ex.id)} />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="novo-exercicio-nome" className="text-xs text-muted-foreground">
                      Nome do exercício (vem do acervo; pode escrever um novo)
                    </Label>
                    <Input
                      id="novo-exercicio-nome"
                      placeholder="Nome do exercício"
                      value={novoExercicio.nome_exercicio}
                      onChange={(e) => setNovoExercicio((p) => ({ ...p, nome_exercicio: e.target.value, exercicio_id: "" }))}
                    />
                  </div>

                  <EditorSeries series={novoExercicio.series_lista} onChange={(series_lista) => setNovoExercicio((p) => ({ ...p, series_lista }))} />

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <Input
                      placeholder="Como executar (opcional)"
                      aria-label="Como executar"
                      value={novoExercicio.descricao_execucao}
                      onChange={(e) => setNovoExercicio((p) => ({ ...p, descricao_execucao: e.target.value }))}
                    />
                    <Input
                      placeholder="Observação para o aluno (opcional)"
                      aria-label="Observação para o aluno"
                      value={novoExercicio.observacoes}
                      onChange={(e) => setNovoExercicio((p) => ({ ...p, observacoes: e.target.value }))}
                    />
                  </div>
                </div>
                <Button
                  size="sm"
                  disabled={!novoExercicio.nome_exercicio.trim() || adicionarExercicio.isPending}
                  onClick={() => adicionarExercicio.mutate()}
                >
                  <Plus className="h-4 w-4 mr-1" /> Adicionar exercício
                </Button>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="publicar">
          {organizacaoDaAcademia && coordenacao.data && (
            <AprovacoesDoCoordenador organizationId={organizacaoDaAcademia} podeDecidir={coordenacao.data.decide} alunos={alunos} />
          )}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Publicar treino</CardTitle>
              <p className="text-xs text-muted-foreground">
                O aluno recebe o treino como ele está na hora de publicar. Mudar um modelo da biblioteca depois não muda o que ele já recebeu.
              </p>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label>Aluno</Label>
                  {alunoPublicar && (
                    <Button type="button" variant="ghost" size="sm" className="h-6 px-2" onClick={() => setPerfilAberto(true)}>
                      <UserRound className="h-3.5 w-3.5 mr-1" />
                      Perfil Rápido
                    </Button>
                  )}
                </div>
                {alunoFixo ? (
                  <p className="text-sm font-medium">{alunoFixo.nome}</p>
                ) : (
                  <Select value={alunoPublicar} onValueChange={setAlunoPublicar}>
                    <SelectTrigger><SelectValue placeholder="Selecione o aluno" /></SelectTrigger>
                    <SelectContent>
                      {alunos.map((a) => (
                        <SelectItem key={a.id} value={a.id} disabled={a.doMetodo}>
                          {a.nome}
                          {a.doMetodo && " · Método ARKE (treino com o mentor)"}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </div>
              {/* A sugestão de progressão do aluno escolhido: só lê, e a decisão é de quem publica logo abaixo. */}
              {alunoPublicar && <SugestaoProgressao alunoId={alunoPublicar} escopo={escopo.tipo} />}
              {editando && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-primary/40 bg-primary/5 p-3" role="status">
                  <p className="text-xs">
                    Editando <b>{editando.titulo}</b>. Ao publicar, a versão nova vai para o aluno e esta fica no histórico, como inativa.
                  </p>
                  <Button size="sm" variant="ghost" onClick={cancelarEdicao}>
                    Cancelar edição
                  </Button>
                </div>
              )}
              <div className="space-y-1.5">
                <Label>Como montar o treino</Label>
                <div className="flex flex-wrap gap-2" role="group" aria-label="Como montar o treino">
                  <Button
                    type="button"
                    size="sm"
                    variant={origem === "modelo" ? "default" : "outline"}
                    aria-pressed={origem === "modelo"}
                    onClick={() => setOrigem("modelo")}
                  >
                    Usar um modelo
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant={origem === "zero" ? "default" : "outline"}
                    aria-pressed={origem === "zero"}
                    onClick={() => setOrigem("zero")}
                  >
                    Começar do zero
                  </Button>
                </div>
              </div>
              {origem === "zero" ? (
                <div className="space-y-2">
                  {treinoDoZeroSalvo && itensDoZero.length === 0 && (
                    // Oferece, não restaura sozinho: a lista pode ser de outro aluno.
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-500/40 bg-amber-500/5 p-3">
                      <p className="text-xs">
                        Há um treino montado e não publicado desta sessão ({descreverQuandoSalvou(treinoDoZeroSalvo.salvoEm)}).
                      </p>
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setItensDoZero(treinoDoZeroSalvo.dados);
                            descartarTreinoDoZero();
                          }}
                        >
                          Restaurar
                        </Button>
                        <Button size="sm" variant="ghost" onClick={descartarTreinoDoZero}>
                          Descartar
                        </Button>
                      </div>
                    </div>
                  )}
                  {alunoPublicar && (
                    <SugerirPeloMapa
                      alunoId={alunoPublicar}
                      primeiroTreinoEm={historico.length ? historico[historico.length - 1].created_at : null}
                      exercicios={bibliotecaExercicios}
                      onAplicar={(itens) => {
                        setItensDoZero(itens);
                        setFichaSugerida(itens);
                      }}
                    />
                  )}
                  <TreinoDoZero
                    itens={itensDoZero}
                    onChange={setItensDoZero}
                    exercicios={bibliotecaExercicios}
                    modeloPreferido={modeloPreferido}
                  />
                  {problemaDoZero && itensDoZero.length > 0 && (
                    <p className="text-xs text-destructive" role="alert">
                      {problemaDoZero}
                    </p>
                  )}
                </div>
              ) : (
              <div className="space-y-1.5">
                <Label>Modelo</Label>
                <div className="flex gap-2">
                  <Select
                    value={modeloPublicar}
                    onValueChange={(v) => {
                      setModeloPublicar(v);
                      setModeloCarregadoId(null);
                    }}
                  >
                    <SelectTrigger><SelectValue placeholder="Selecione o modelo" /></SelectTrigger>
                    <SelectContent>
                      {modelos.map((m) => (
                        <SelectItem key={m.id} value={m.id}>{m.titulo}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={!modeloPublicar}
                    onClick={() => setModeloCarregadoId(modeloPublicar)}
                  >
                    <FolderOpen className="h-4 w-4 mr-1" />
                    Carregar Modelo
                  </Button>
                </div>
                {erroModelos && modelos.length === 0 && (
                  <ErroAoCarregar oQue="os modelos" onTentarDeNovo={() => void recarregarModelos()} tentando={recarregandoModelos} className="p-2" />
                )}
                {escopo.tipo === "metodo" && !erroModelos && modelos.length === 0 && (
                  <p className="text-xs text-muted-foreground">
                    A biblioteca do Método ainda está vazia. Monte o primeiro modelo na aba ao lado, ou comece do zero.
                  </p>
                )}
              </div>
              )}

              {origem === "modelo" && modeloCarregadoId && (
                <div className="space-y-1.5 pt-1 border-t border-border">
                  <p className="text-xs font-semibold text-muted-foreground pt-2">Ficha carregada</p>
                  {erroCarregado && exerciciosModeloCarregado.length === 0 ? (
                    <ErroAoCarregar
                      oQue="a ficha do modelo"
                      onTentarDeNovo={() => void recarregarCarregado()}
                      tentando={recarregandoCarregado}
                      className="p-2"
                    />
                  ) : exerciciosModeloCarregado.length === 0 ? (
                    <p className="text-sm text-muted-foreground">Este modelo ainda não tem exercícios cadastrados.</p>
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Exercício</TableHead>
                          <TableHead>Séries</TableHead>
                          <TableHead>Repetições</TableHead>
                          <TableHead>Descanso (s)</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {exerciciosModeloCarregado.map((ex) => (
                          <TableRow key={ex.id}>
                            <TableCell>{ex.nome_exercicio}</TableCell>
                            <TableCell>{ex.series}</TableCell>
                            <TableCell>{ex.repeticoes}</TableCell>
                            <TableCell>{ex.descanso_seg}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                </div>
              )}
              <div className="space-y-1.5">
                <Label>Título do treino publicado</Label>
                <Input value={tituloPublicar} onChange={(e) => setTituloPublicar(e.target.value)} placeholder="Ex.: Treino A — Adaptação" />
              </div>
              <div className="space-y-1.5">
                <Label>Validade até (opcional)</Label>
                <Input type="date" value={validadeFim} onChange={(e) => setValidadeFim(e.target.value)} />
              </div>
              {rodape === "embutido" && (
                <Button className="w-full" disabled={!podePublicar} onClick={publicarAgora}>
                  {publicar.isPending ? "Enviando..." : vaiAoCoordenador ? "Enviar ao coordenador" : "Publicar treino"}
                </Button>
              )}
            </CardContent>
          </Card>

          {alunoPublicar && (
            <Card className="mt-4">
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Histórico de versões</CardTitle>
                <p className="text-xs text-muted-foreground">
                  Cada publicação gera uma versão travada (snapshot imutável). Para mudar o treino ativo, use
                  Editar: ele abre no editor e, ao publicar, vira uma versão nova; a anterior fica aqui, como inativa.
                </p>
              </CardHeader>
              <CardContent>
                {erroHistorico && historico.length === 0 ? (
                  <ErroAoCarregar
                    oQue="os treinos publicados"
                    onTentarDeNovo={() => void recarregarHistorico()}
                    tentando={recarregandoHistorico}
                  />
                ) : historico.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Nenhum treino publicado para este aluno ainda.</p>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Título</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Publicado em</TableHead>
                        <TableHead>Validade</TableHead>
                        <TableHead>Versão</TableHead>
                        <TableHead><span className="sr-only">Ações</span></TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {historico.map((h) => (
                        <TableRow key={h.id}>
                          <TableCell>
                            {h.titulo}
                            {h.prescritor_registro && (
                              <span className="block text-[11px] text-muted-foreground">CREF {h.prescritor_registro}</span>
                            )}
                          </TableCell>
                          <TableCell>
                            <Badge variant={h.status === "ativo" ? "default" : "outline"}>
                              {STATUS_TREINO_LABEL[h.status ?? ""] ?? h.status}
                            </Badge>
                          </TableCell>
                          <TableCell>{formatarDataBR(h.created_at)}</TableCell>
                          <TableCell>
                            {h.validade_inicio ? formatarDataBR(h.validade_inicio) : "—"}
                            {h.validade_fim ? ` até ${formatarDataBR(h.validade_fim)}` : ""}
                          </TableCell>
                          <TableCell className="font-mono text-xs text-muted-foreground">
                            {h.versao_id.slice(0, 8)}
                          </TableCell>
                          <TableCell>
                            {h.status === "ativo" && (
                              <Button size="sm" variant="outline" onClick={() => void editarTreino(h.id)} aria-label={`Editar o treino ${h.titulo}`}>
                                <Pencil className="h-3.5 w-3.5 mr-1" />
                                Editar
                              </Button>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {escopo.tipo === "academia" && (
          <TabsContent value="acervo">
            <AcervoPainel />
          </TabsContent>
        )}
      </Tabs>

      {rodape === "fixo" && (
        <div className="fixed bottom-0 left-0 right-0 z-20 border-t border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80">
          <div className="max-w-3xl mx-auto flex items-center justify-end gap-2 px-4 py-3">
            <Button variant="outline" onClick={cancelar}>
              Cancelar
            </Button>
            <Button
              className="gradient-primary text-primary-foreground font-semibold"
              disabled={!podePublicar}
              onClick={publicarAgora}
            >
              {publicar.isPending ? "Enviando..." : vaiAoCoordenador ? "Enviar ao coordenador" : "Salvar e Publicar B.A.S.E.®"}
            </Button>
          </div>
        </div>
      )}

      <Sheet open={perfilAberto} onOpenChange={setPerfilAberto}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>Perfil Rápido do Aluno</SheetTitle>
          </SheetHeader>
          <div className="space-y-4 mt-4">
            <div className="space-y-1">
              <p className="text-xs font-semibold text-muted-foreground">Objetivo</p>
              <p className="text-sm">{perfilAluno?.objetivo || "Não informado"}</p>
            </div>
            <div className="space-y-1">
              <p className="text-xs font-semibold text-muted-foreground">Lesões / Restrições</p>
              <p className="text-sm whitespace-pre-wrap">{perfilAluno?.doresLesoes || "Nenhuma relatada"}</p>
            </div>
            <div className="space-y-1">
              <p className="text-xs font-semibold text-muted-foreground">Última Ficha Ativa</p>
              {ultimaFichaAtiva ? (
                <p className="text-sm">
                  {ultimaFichaAtiva.titulo} — publicada em{" "}
                  {formatarDataBR(ultimaFichaAtiva.created_at)}
                </p>
              ) : (
                <p className="text-sm text-muted-foreground">Nenhum treino ativo publicado.</p>
              )}
            </div>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
