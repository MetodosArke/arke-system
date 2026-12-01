import { useEffect, useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { todasAsLinhas } from "@/lib/paginar";
import { perfisDosUsuarios } from "@/lib/perfis";
import { mensagemDeErroEdge } from "@/lib/erroEdge";
import { MENSAGEM_DA_FALHA, motivoDaFalhaDoPdf } from "@/lib/falhaDoPdf";
import { reportarErro } from "@/lib/monitoramento";
import { useRascunho } from "@/hooks/useRascunho";
import { chaveRascunho, descreverQuandoSalvou } from "@/lib/rascunho";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Combobox } from "@/components/ui/combobox";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { Plus, Trash2, FolderOpen, UserRound, FileUp, Loader2, TriangleAlert } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { formatarDataBR } from "@/lib/dataBrasilia";
import { ErroAoCarregar } from "@/components/ErroAoCarregar";
import type { Json } from "@/integrations/supabase/types";
import { bibliotecaDoEscopo, type EscopoPrescricao } from "@/components/prescricao/escopo";
import { doresDoUltimoMapa } from "@/components/mapa/consultasMapa";

// Tom leve do dourado da marca nos botões de importar PDF: é o atalho que mais
// poupa trabalho da nutricionista, e sem destaque ele se perdia entre os
// botões de contorno.
const DESTAQUE_PDF = "border-primary/40 bg-primary/10 hover:bg-primary/20 hover:text-foreground";

// Importação de dieta por PDF (voltou em 25/09/2026, agora no Brasil). O
// texto do PDF é lido no navegador — o arquivo não sai do aparelho — e a
// edge function importar-dieta-pdf monta as refeições com IA processada em
// São Paulo (Amazon Bedrock). Cada item volta conferido contra o texto
// original: o que não bate chega marcado "confira" para a nutricionista.
interface ItemExtraidoPdf {
  alimento: string;
  quantidade: string;
  substituicoes: string[];
  conferir?: boolean;
}

interface RefeicaoExtraidaPdf {
  nome: string;
  horario: string | null;
  itens: ItemExtraidoPdf[];
}

interface DietaExtraidaPdf {
  titulo_dieta: string;
  observacoes_gerais: string | null;
  refeicoes: RefeicaoExtraidaPdf[];
  itens_para_conferir?: number;
}

// O arquivo é lido no aparelho; o limite só evita travar o celular.
const TAMANHO_MAXIMO_PDF_BYTES = 15_000_000;

// Sem texto não há o que ler: PDF escaneado (imagem). Nem chama a leitura.
const pdfSemTexto = (texto: string) => (texto.match(/[A-Za-zÀ-ÿ]/g) ?? []).length < 60;

// Sem alimento, quantidade e substituições do jeito que o banco guarda.
const itensParaSalvar = (itens: ItemExtraidoPdf[]) =>
  itens.map(({ alimento, quantidade, substituicoes }) => ({ alimento, quantidade, substituicoes }));


const STATUS_DIETA_LABEL: Record<string, string> = {
  ativo: "Ativo",
  inativo: "Inativo",
  concluido: "Concluído",
};

/**
 * Biblioteca de modelos de dieta, importação de PDF e publicação para o aluno.
 *
 * Serve à academia (`/admin/dietas`) e ao mentor da ArkeFit (ficha do aluno do
 * Método). O que muda entre os dois está em `escopo`, como em
 * `PrescricaoTreino`.
 */
export function PrescricaoDieta({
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
  rodape: "fixo" | "embutido";
}) {
  const { toast } = useToast();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const biblioteca = bibliotecaDoEscopo(escopo);
  const alunoFixo = escopo.tipo === "metodo" ? escopo.aluno : null;
  // A dieta publicada é da organização do aluno, mesmo quando quem publica é a ArkeFit.
  const organizacaoDoAluno = escopo.tipo === "academia" ? escopo.organizationId : escopo.aluno.organizationId;
  const alunoIdFromNav = alunoInicial;

  const [novoModeloTitulo, setNovoModeloTitulo] = useState("");
  const [modeloSelecionado, setModeloSelecionado] = useState<string | null>(null);
  const [novaRefeicao, setNovaRefeicao] = useState({
    nome_refeicao: "",
    horario_sugerido: "",
    itens: "",
    calorias_kcal: "",
    proteinas_g: "",
    carboidratos_g: "",
    gorduras_g: "",
  });
  const [alimentoBibliotecaId, setAlimentoBibliotecaId] = useState("");

  // Mesmo raciocínio do exercício: as refeições já adicionadas estão no
  // banco, e o que corre risco é a que está sendo escrita — onde `itens`
  // costuma ser uma lista digitada linha a linha.
  const { rascunhoDisponivel: refeicaoSalva, descartar: descartarRefeicao } = useRascunho(
    modeloSelecionado ? chaveRascunho("dieta-refeicao", modeloSelecionado) : null,
    novaRefeicao,
    { ativo: !!novaRefeicao.nome_refeicao || !!novaRefeicao.itens }
  );

  useEffect(() => {
    if (refeicaoSalva?.dados && !novaRefeicao.nome_refeicao) {
      setNovaRefeicao(refeicaoSalva.dados);
      descartarRefeicao();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refeicaoSalva]);
  const [importarPdfAberto, setImportarPdfAberto] = useState(false);
  const [dietaExtraida, setDietaExtraida] = useState<DietaExtraidaPdf | null>(null);
  // "modelo": salva na Biblioteca para reaproveitar depois; "aluno": publica
  // direto no prontuário do aluno já selecionado na aba "Publicar para
  // Aluno", sem passar pela Biblioteca.
  const [importarPdfModo, setImportarPdfModo] = useState<"modelo" | "aluno">("modelo");
  const [conferiuItens, setConferiuItens] = useState(false);

  // Sem filtro, como a biblioteca de exercícios: a regra de acesso decide o
  // que vem, e a chave leva a pessoa.
  const { data: bibliotecaAlimentos = [] } = useQuery({
    queryKey: ["alimentos-biblioteca", user?.id ?? null],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("alimentos_biblioteca")
        .select("id, nome, categoria, porcao_g, calorias_kcal, proteinas_g, carboidratos_g, gorduras_g")
        .order("categoria")
        .order("nome");
      if (error) throw error;
      return data;
    },
  });

  const adicionarAlimentoDaBiblioteca = (id: string) => {
    setAlimentoBibliotecaId(id);
    const item = bibliotecaAlimentos.find((a) => a.id === id);
    if (!item) return;
    setNovaRefeicao((p) => ({
      ...p,
      itens: p.itens ? `${p.itens}, ${item.nome} (${item.porcao_g}g)` : `${item.nome} (${item.porcao_g}g)`,
      calorias_kcal: String((Number(p.calorias_kcal) || 0) + Number(item.calorias_kcal)),
      proteinas_g: String((Number(p.proteinas_g) || 0) + Number(item.proteinas_g)),
      carboidratos_g: String((Number(p.carboidratos_g) || 0) + Number(item.carboidratos_g)),
      gorduras_g: String((Number(p.gorduras_g) || 0) + Number(item.gorduras_g)),
    }));
  };

  const [abaAtiva, setAbaAtiva] = useState(alunoIdFromNav ? "publicar" : "biblioteca");
  const [alunoPublicar, setAlunoPublicar] = useState<string>(alunoFixo?.id ?? alunoIdFromNav ?? "");
  const [modeloPublicar, setModeloPublicar] = useState<string>("");
  const [tituloPublicar, setTituloPublicar] = useState("");
  const [modeloCarregadoId, setModeloCarregadoId] = useState<string | null>(null);
  const [perfilAberto, setPerfilAberto] = useState(false);

  // Rascunho da extração de PDF.
  //
  // É o conteúdo mais caro da tela: custou uma leitura por IA e uma
  // revisão item a item. E até aqui ele era descartado por um clique —
  // fechar o diálogo fazia `setDietaExtraida(null)`, jogando fora a
  // extração inteira sem perguntar. Agora ela espera na sessão de
  // trabalho, e a pessoa decide se retoma ou descarta.
  const rascunhoPdf = { dietaExtraida, novoModeloTitulo, importarPdfModo, alunoPublicar };
  type RascunhoPdf = typeof rascunhoPdf;

  const { rascunhoDisponivel: pdfSalvo, descartar: descartarRascunhoPdf } = useRascunho<RascunhoPdf>(
    chaveRascunho("dieta-pdf", biblioteca.chave),
    rascunhoPdf,
    { ativo: !!dietaExtraida }
  );

  const restaurarPdf = () => {
    const d = pdfSalvo?.dados;
    if (!d?.dietaExtraida) return;
    setDietaExtraida(d.dietaExtraida);
    setNovoModeloTitulo(d.novoModeloTitulo ?? "");
    setImportarPdfModo(d.importarPdfModo ?? "modelo");
    if (d.alunoPublicar && !alunoFixo) setAlunoPublicar(d.alunoPublicar);
    descartarRascunhoPdf();
  };


  useEffect(() => {
    if (alunoIdFromNav) {
      setAlunoPublicar(alunoIdFromNav);
      setAbaAtiva("publicar");
    }
  }, [alunoIdFromNav]);

  // Alterações ainda não salvas: rascunho de modelo/refeição não confirmado
  // ou seleção de publicação preenchida mas não enviada.
  const temAlteracoesNaoSalvas = useMemo(
    () =>
      novoModeloTitulo.trim() !== "" ||
      novaRefeicao.nome_refeicao.trim() !== "" ||
      tituloPublicar.trim() !== "",
    [novoModeloTitulo, novaRefeicao.nome_refeicao, tituloPublicar]
  );

  const cancelar = () => {
    if (temAlteracoesNaoSalvas) {
      const confirmar = window.confirm(
        "Você tem alterações não salvas. Deseja realmente sair sem salvar?"
      );
      if (!confirmar) return;
    }
    aoCancelar?.();
  };

  const { data: modelos = [] } = useQuery({
    queryKey: ["modelos-dieta", biblioteca.chave],
    queryFn: async () => {
      const consulta = supabase.from("modelos_dieta").select("id, titulo").order("titulo");
      const { data, error } = await (escopo.tipo === "academia"
        ? consulta.eq("organization_id", escopo.organizationId)
        : consulta.eq("biblioteca", "metodo"));
      if (error) throw error;
      return data;
    },
  });

  const { data: refeicoes = [] } = useQuery({
    queryKey: ["modelo-dieta-refeicoes", modeloSelecionado],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("modelo_dieta_refeicoes")
        .select("*")
        .eq("modelo_id", modeloSelecionado!)
        .order("ordem");
      if (error) throw error;
      return data;
    },
    enabled: !!modeloSelecionado,
  });

  const { data: alunos = [] } = useQuery({
    queryKey: ["admin-alunos-select-dieta", escopo.tipo === "academia" ? escopo.organizationId : null],
    queryFn: async () => {
      if (escopo.tipo !== "academia") return [];
      const alunosData = await todasAsLinhas((de, ate) =>
        supabase
          .from("alunos")
          .select("id, user_id, metodo_arke_status")
          .eq("organization_id", escopo.organizationId)
          .is("anonimizado_em", null)
          .order("id")
          .range(de, ate)
      );
      const perfis = await perfisDosUsuarios(alunosData.map((a) => a.user_id));
      const nomeByUserId = new Map([...perfis].map(([id, p]) => [id, p.full_name]));
      return alunosData.map((a) => ({
        id: a.id,
        nome: nomeByUserId.get(a.user_id) ?? "—",
        // A dieta do aluno do Método é da nutricionista da ArkeFit, e o banco recusa a academia.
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
    queryKey: ["dietas-historico", alunoPublicar],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("dietas")
        .select("id, titulo, status, versao_id, created_at, prescritor_registro")
        .eq("aluno_id", alunoPublicar)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
    enabled: !!alunoPublicar,
  });

  const {
    data: refeicoesModeloCarregado = [],
    error: erroCarregado,
    refetch: recarregarCarregado,
    isFetching: recarregandoCarregado,
  } = useQuery({
    queryKey: ["modelo-dieta-refeicoes-carregado", modeloCarregadoId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("modelo_dieta_refeicoes")
        .select("*")
        .eq("modelo_id", modeloCarregadoId!)
        .order("ordem");
      if (error) throw error;
      return data;
    },
    enabled: !!modeloCarregadoId,
  });

  const { data: perfilAluno } = useQuery({
    queryKey: ["aluno-perfil-rapido-dieta", alunoPublicar],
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
        .from("modelos_dieta")
        .insert({ organization_id: biblioteca.organization_id, biblioteca: biblioteca.biblioteca, titulo })
        .select("id")
        .single();
      if (error) throw error;
      return data.id;
    },
    onSuccess: (id) => {
      setNovoModeloTitulo("");
      setModeloSelecionado(id);
      void queryClient.invalidateQueries({ queryKey: ["modelos-dieta", biblioteca.chave] });
    },
    onError: (error: Error) => toast({ title: "Erro ao criar modelo", description: error.message, variant: "destructive" }),
  });

  const adicionarRefeicao = useMutation({
    mutationFn: async () => {
      if (!modeloSelecionado) throw new Error("Selecione um modelo");
      const { error } = await supabase.from("modelo_dieta_refeicoes").insert({
        modelo_id: modeloSelecionado,
        ordem: refeicoes.length,
        nome_refeicao: novaRefeicao.nome_refeicao,
        horario_sugerido: novaRefeicao.horario_sugerido || null,
        itens: novaRefeicao.itens || null,
        calorias_kcal: novaRefeicao.calorias_kcal ? Number(novaRefeicao.calorias_kcal) : null,
        proteinas_g: novaRefeicao.proteinas_g ? Number(novaRefeicao.proteinas_g) : null,
        carboidratos_g: novaRefeicao.carboidratos_g ? Number(novaRefeicao.carboidratos_g) : null,
        gorduras_g: novaRefeicao.gorduras_g ? Number(novaRefeicao.gorduras_g) : null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      setNovaRefeicao({
        nome_refeicao: "",
        horario_sugerido: "",
        itens: "",
        calorias_kcal: "",
        proteinas_g: "",
        carboidratos_g: "",
        gorduras_g: "",
      });
      setAlimentoBibliotecaId("");
      descartarRefeicao();
      void queryClient.invalidateQueries({ queryKey: ["modelo-dieta-refeicoes", modeloSelecionado] });
    },
    onError: (error: Error) => toast({ title: "Erro ao adicionar refeição", description: error.message, variant: "destructive" }),
  });


  const importarDietaPdf = useMutation({
    mutationFn: async (file: File) => {
      if (file.size > TAMANHO_MAXIMO_PDF_BYTES) {
        throw new Error("PDF muito grande (máximo 15 MB).");
      }
      let texto: string;
      try {
        const { extrairTextoDoPdf } = await import("@/lib/textoDoPdf");
        texto = await extrairTextoDoPdf(file);
      } catch (erro) {
        // O arquivo de leitura pode ser justamente o que sumiu com a
        // publicação, então a classificação não depende dele.
        const motivo = motivoDaFalhaDoPdf(erro);
        if (motivo === "versao_antiga" || motivo === "outro") {
          reportarErro(erro, { etapa: "importar_dieta_pdf", motivo, nome: erro instanceof Error ? erro.name : typeof erro });
        }
        throw new Error(MENSAGEM_DA_FALHA[motivo]);
      }
      if (pdfSemTexto(texto)) {
        throw new Error(
          "Este PDF não tem texto para ler: provavelmente é uma imagem (digitalizado). Exporte o PDF direto do programa em que a dieta foi montada, ou digite a dieta."
        );
      }
      const { data, error } = await supabase.functions.invoke<DietaExtraidaPdf>("importar-dieta-pdf", { body: { texto } });
      if (error) throw new Error(await mensagemDeErroEdge(error, "Não foi possível ler o PDF da dieta."));
      if (!data) throw new Error("A leitura voltou vazia. Tente de novo.");
      return data;
    },
    onSuccess: (dieta) => {
      setConferiuItens(false);
      setDietaExtraida(dieta);
      setNovoModeloTitulo(dieta.titulo_dieta || "Dieta importada de PDF");
    },
    onError: (error: Error) =>
      toast({ title: "Não foi possível importar o PDF", description: error.message, variant: "destructive" }),
  });

  const confirmarImportacaoPdf = useMutation({
    mutationFn: async () => {
      if (!dietaExtraida || dietaExtraida.refeicoes.length === 0) throw new Error("Nada para importar");
      const titulo = novoModeloTitulo.trim() || dietaExtraida.titulo_dieta || "Dieta importada de PDF";

      if (importarPdfModo === "aluno") {
        if (!alunoPublicar) throw new Error("Selecione o aluno antes de importar.");
        const snapshot = dietaExtraida.refeicoes.map((r, index) => ({
          ordem: index + 1,
          nome_refeicao: r.nome || `Refeição ${index + 1}`,
          horario_sugerido: r.horario || null,
          itens: r.itens.map((i) => `${i.alimento} — ${i.quantidade}`).join("\n") || null,
          itens_estruturados: itensParaSalvar(r.itens),
          calorias_kcal: null,
          proteinas_g: null,
          carboidratos_g: null,
          gorduras_g: null,
        }));
        const { error } = await supabase.from("dietas").insert({
          organization_id: organizacaoDoAluno,
          aluno_id: alunoPublicar,
          titulo,
          snapshot_conteudo: snapshot as unknown as Json,
          observacoes_gerais: dietaExtraida.observacoes_gerais || null,
        });
        if (error) throw error;
        return null;
      }

      const { data: modelo, error: modeloError } = await supabase
        .from("modelos_dieta")
        .insert({
          organization_id: biblioteca.organization_id,
          biblioteca: biblioteca.biblioteca,
          titulo,
          observacoes: dietaExtraida.observacoes_gerais || null,
        })
        .select("id")
        .single();
      if (modeloError) throw modeloError;
      const { error: refeicoesError } = await supabase.from("modelo_dieta_refeicoes").insert(
        dietaExtraida.refeicoes.map((r, index) => ({
          modelo_id: modelo.id,
          ordem: index + 1,
          nome_refeicao: r.nome || `Refeição ${index + 1}`,
          horario_sugerido: r.horario || null,
          itens: r.itens.map((i) => `${i.alimento} — ${i.quantidade}`).join("\n") || null,
          itens_estruturados: itensParaSalvar(r.itens) as unknown as Json,
        }))
      );
      if (refeicoesError) throw refeicoesError;
      return modelo.id;
    },
    onSuccess: (id) => {
      setNovoModeloTitulo("");
      setDietaExtraida(null);
      // Importada de verdade: o rascunho perdeu a razão de existir e não
      // pode ficar oferecendo restaurar o que já virou dieta.
      descartarRascunhoPdf();
      setImportarPdfAberto(false);
      if (importarPdfModo === "aluno") {
        toast({ title: "Dieta publicada!", description: "O PDF foi importado e já está disponível para o aluno." });
        void queryClient.invalidateQueries({ queryKey: ["dietas-historico", alunoPublicar] });
        aoPublicar?.();
        return;
      }
      toast({ title: "Modelo importado!", description: "Revise as refeições e ajuste o que for preciso antes de publicar." });
      setModeloSelecionado(id);
      void queryClient.invalidateQueries({ queryKey: ["modelos-dieta", biblioteca.chave] });
    },
    onError: (error: Error) =>
      toast({
        title: importarPdfModo === "aluno" ? "Erro ao publicar dieta" : "Erro ao salvar modelo importado",
        description: error.message,
        variant: "destructive",
      }),
  });


  const removerRefeicao = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("modelo_dieta_refeicoes").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["modelo-dieta-refeicoes", modeloSelecionado] }),
  });

  const publicar = useMutation({
    mutationFn: async (dados: { aluno: string; modelo: string; titulo: string }) => {
      if (!dados.aluno || !dados.modelo || !dados.titulo) throw new Error("Preencha aluno, modelo e título");
      const { error } = await supabase.rpc("publicar_dieta", {
        _aluno_id: dados.aluno,
        _modelo_id: dados.modelo,
        _titulo: dados.titulo,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast({ title: "Dieta publicada!", description: "O snapshot foi congelado e já está disponível para o aluno." });
      setTituloPublicar("");
      void queryClient.invalidateQueries({ queryKey: ["dietas-historico", alunoPublicar] });
      aoPublicar?.();
    },
    onError: (error: Error) => toast({ title: "Erro ao publicar", description: error.message, variant: "destructive" }),
  });

  const podePublicar = !!alunoPublicar && !!modeloPublicar && !!tituloPublicar && !publicar.isPending;
  const publicarAgora = () => publicar.mutate({ aluno: alunoPublicar, modelo: modeloPublicar, titulo: tituloPublicar });

  return (
    <div className="space-y-4">
      <Tabs value={abaAtiva} onValueChange={setAbaAtiva}>
        <TabsList>
          <TabsTrigger value="biblioteca">
            {escopo.tipo === "metodo" ? "Biblioteca do Método" : "Biblioteca de Modelos"}
          </TabsTrigger>
          <TabsTrigger value="publicar">Publicar para Aluno</TabsTrigger>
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
            <CardContent className="flex flex-wrap gap-2">
              <Input placeholder="Título do modelo" value={novoModeloTitulo} onChange={(e) => setNovoModeloTitulo(e.target.value)} />
              <Button
                disabled={!novoModeloTitulo.trim() || criarModelo.isPending}
                onClick={() => criarModelo.mutate(novoModeloTitulo.trim())}
              >
                <Plus className="h-4 w-4 mr-1" /> Criar
              </Button>
              <Button
                variant="outline"
                className={DESTAQUE_PDF}
                onClick={() => {
                  setImportarPdfModo("modelo");
                  setImportarPdfAberto(true);
                }}
              >
                <FileUp className="h-4 w-4 mr-1" /> Importar de PDF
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
                <CardTitle className="text-base">Refeições</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Refeição</TableHead>
                      <TableHead>Horário</TableHead>
                      <TableHead>Itens</TableHead>
                      <TableHead>Macros</TableHead>
                      <TableHead />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {refeicoes.map((r) => (
                      <TableRow key={r.id}>
                        <TableCell>{r.nome_refeicao}</TableCell>
                        <TableCell>{r.horario_sugerido ?? "—"}</TableCell>
                        <TableCell className="max-w-xs truncate">{r.itens ?? "—"}</TableCell>
                        <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                          {r.calorias_kcal ? `${r.calorias_kcal}kcal` : ""}
                          {r.proteinas_g ? ` · ${r.proteinas_g}g P` : ""}
                          {r.carboidratos_g ? ` · ${r.carboidratos_g}g C` : ""}
                          {r.gorduras_g ? ` · ${r.gorduras_g}g G` : ""}
                          {!r.calorias_kcal && !r.proteinas_g && !r.carboidratos_g && !r.gorduras_g && "—"}
                        </TableCell>
                        <TableCell>
                          <Button aria-label="Remover a refeição" variant="ghost" size="icon" onClick={() => removerRefeicao.mutate(r.id)}>
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>

                <div className="pt-2 border-t border-border space-y-1.5">
                  <Label className="text-xs text-muted-foreground">Adicionar alimento da Tabela B.A.S.E.® (opcional)</Label>
                  <Combobox
                    value={alimentoBibliotecaId}
                    onValueChange={adicionarAlimentoDaBiblioteca}
                    placeholder="Buscar alimento (soma calorias e macros automaticamente)..."
                    searchPlaceholder="Digite o nome do alimento ou categoria..."
                    emptyText="Nenhum alimento encontrado."
                    options={bibliotecaAlimentos.map((a) => ({
                      value: a.id,
                      label: `${a.categoria} — ${a.nome} (${a.porcao_g}g · ${a.calorias_kcal}kcal)`,
                    }))}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <Input
                    placeholder="Nome da refeição (ex.: Café da manhã)"
                    value={novaRefeicao.nome_refeicao}
                    onChange={(e) => setNovaRefeicao((p) => ({ ...p, nome_refeicao: e.target.value }))}
                  />
                  <Input
                    type="time"
                    value={novaRefeicao.horario_sugerido}
                    onChange={(e) => setNovaRefeicao((p) => ({ ...p, horario_sugerido: e.target.value }))}
                  />
                  <Textarea
                    className="sm:col-span-2"
                    placeholder="Itens da refeição"
                    value={novaRefeicao.itens}
                    onChange={(e) => setNovaRefeicao((p) => ({ ...p, itens: e.target.value }))}
                  />
                  <Input
                    type="number"
                    inputMode="decimal"
                    placeholder="Calorias (kcal)"
                    value={novaRefeicao.calorias_kcal}
                    onChange={(e) => setNovaRefeicao((p) => ({ ...p, calorias_kcal: e.target.value }))}
                  />
                  <Input
                    type="number"
                    inputMode="decimal"
                    placeholder="Proteína (g)"
                    value={novaRefeicao.proteinas_g}
                    onChange={(e) => setNovaRefeicao((p) => ({ ...p, proteinas_g: e.target.value }))}
                  />
                  <Input
                    type="number"
                    inputMode="decimal"
                    placeholder="Carboidrato (g)"
                    value={novaRefeicao.carboidratos_g}
                    onChange={(e) => setNovaRefeicao((p) => ({ ...p, carboidratos_g: e.target.value }))}
                  />
                  <Input
                    type="number"
                    inputMode="decimal"
                    placeholder="Gordura (g)"
                    value={novaRefeicao.gorduras_g}
                    onChange={(e) => setNovaRefeicao((p) => ({ ...p, gorduras_g: e.target.value }))}
                  />
                </div>
                <Button
                  size="sm"
                  disabled={!novaRefeicao.nome_refeicao.trim() || adicionarRefeicao.isPending}
                  onClick={() => adicionarRefeicao.mutate()}
                >
                  <Plus className="h-4 w-4 mr-1" /> Adicionar refeição
                </Button>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="publicar">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Publicar dieta</CardTitle>
              <p className="text-xs text-muted-foreground">
                O aluno recebe a dieta como ela está na hora de publicar. Mudar o modelo depois não muda o que ele já recebeu. Alunos do Método ARKE aparecem desabilitados:
                a dieta deles é da nutricionista da ArkeFit.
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
                          {a.doMetodo && " · Método ARKE (dieta com a ArkeFit)"}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </div>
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
              </div>


              <div className="pt-1">
                <p className="text-xs text-muted-foreground mb-1.5">
                  Ou pule o modelo e publique um PDF direto para este aluno:
                </p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className={DESTAQUE_PDF}
                  disabled={!alunoPublicar}
                  onClick={() => {
                    setImportarPdfModo("aluno");
                    setImportarPdfAberto(true);
                  }}
                >
                  <FileUp className="h-4 w-4 mr-1" /> Importar de PDF para este aluno
                </Button>
              </div>

              {modeloCarregadoId && (
                <div className="space-y-1.5 pt-1 border-t border-border">
                  <p className="text-xs font-semibold text-muted-foreground pt-2">Ficha carregada</p>
                  {erroCarregado && refeicoesModeloCarregado.length === 0 ? (
                    <ErroAoCarregar
                      oQue="a ficha do modelo"
                      onTentarDeNovo={() => void recarregarCarregado()}
                      tentando={recarregandoCarregado}
                      className="p-2"
                    />
                  ) : refeicoesModeloCarregado.length === 0 ? (
                    <p className="text-sm text-muted-foreground">Este modelo ainda não tem refeições cadastradas.</p>
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Refeição</TableHead>
                          <TableHead>Horário</TableHead>
                          <TableHead>Itens</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {refeicoesModeloCarregado.map((r) => (
                          <TableRow key={r.id}>
                            <TableCell>{r.nome_refeicao}</TableCell>
                            <TableCell>{r.horario_sugerido ?? "—"}</TableCell>
                            <TableCell className="max-w-xs truncate">{r.itens ?? "—"}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                </div>
              )}
              <div className="space-y-1.5">
                <Label>Título da dieta publicada</Label>
                <Input value={tituloPublicar} onChange={(e) => setTituloPublicar(e.target.value)} placeholder="Ex.: Plano Alimentar — Fase 1" />
              </div>
              {rodape === "embutido" && (
                <Button className="w-full" disabled={!podePublicar} onClick={publicarAgora}>
                  {publicar.isPending ? "Publicando..." : "Publicar dieta"}
                </Button>
              )}
            </CardContent>
          </Card>

          {alunoPublicar && (
            <Card className="mt-4">
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Histórico de versões</CardTitle>
                <p className="text-xs text-muted-foreground">
                  Cada publicação gera uma versão travada (snapshot imutável) — o histórico abaixo é só
                  para consulta e rastreabilidade; versões antigas não podem ser editadas.
                </p>
              </CardHeader>
              <CardContent>
                {erroHistorico && historico.length === 0 ? (
                  <ErroAoCarregar
                    oQue="as dietas publicadas"
                    onTentarDeNovo={() => void recarregarHistorico()}
                    tentando={recarregandoHistorico}
                  />
                ) : historico.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Nenhuma dieta publicada para este aluno ainda.</p>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Título</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Publicado em</TableHead>
                        <TableHead>Versão</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {historico.map((h) => (
                        <TableRow key={h.id}>
                          <TableCell>
                            {h.titulo}
                            {h.prescritor_registro && (
                              <span className="block text-[11px] text-muted-foreground">CRN {h.prescritor_registro}</span>
                            )}
                          </TableCell>
                          <TableCell>
                            <Badge variant={h.status === "ativo" ? "default" : "outline"}>
                              {STATUS_DIETA_LABEL[h.status ?? ""] ?? h.status}
                            </Badge>
                          </TableCell>
                          <TableCell>{formatarDataBR(h.created_at)}</TableCell>
                          <TableCell className="font-mono text-xs text-muted-foreground">
                            {h.versao_id.slice(0, 8)}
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
              {publicar.isPending ? "Publicando..." : "Salvar e Publicar B.A.S.E.®"}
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
                <p className="text-sm text-muted-foreground">Nenhuma dieta ativa publicada.</p>
              )}
            </div>
          </div>
        </SheetContent>
      </Sheet>

      <Dialog
        open={importarPdfAberto}
        onOpenChange={(open) => {
          setImportarPdfAberto(open);
          // Antes, fechar o diálogo descartava a extração inteira sem
          // perguntar. Ela agora fica no rascunho da sessão, e reabrir
          // oferece retomar.
          if (!open) setDietaExtraida(null);
        }}
      >
        <DialogContent
          className="max-w-lg"
          onPointerDownOutside={(e) => e.preventDefault()}
          onInteractOutside={(e) => e.preventDefault()}
        >
          <DialogHeader>
            <DialogTitle>
              {importarPdfModo === "aluno" ? "Importar PDF direto para o aluno" : "Importar dieta de PDF"}
            </DialogTitle>
          </DialogHeader>

          {!dietaExtraida && pdfSalvo?.dados?.dietaExtraida && (
            // Retomar custa um clique; refazer custa outra extração paga e
            // outra revisão item a item.
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-500/40 bg-amber-500/5 p-3">
              <p className="text-xs">
                Há uma extração não finalizada desta sessão ({descreverQuandoSalvou(pdfSalvo.salvoEm)}):{" "}
                <span className="font-medium">
                  {pdfSalvo.dados.dietaExtraida.refeicoes?.length ?? 0} refeição(ões)
                </span>
                .
              </p>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" onClick={restaurarPdf}>
                  Retomar
                </Button>
                <Button size="sm" variant="ghost" onClick={descartarRascunhoPdf}>
                  Descartar
                </Button>
              </div>
            </div>
          )}

          {!dietaExtraida ? (
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">
                {importarPdfModo === "aluno"
                  ? "Envie o PDF do plano alimentar. Depois da revisão, ele é publicado direto no prontuário do aluno selecionado, sem passar pela Biblioteca de Modelos."
                  : "Envie o PDF do plano alimentar, de outro programa ou digitado. As refeições vão para a Biblioteca, onde você ajusta o que precisar."}
              </p>
              <p className="text-xs text-muted-foreground">
                O texto do PDF é lido neste aparelho, e só ele segue para a leitura por inteligência artificial, processada no Brasil. O arquivo não é enviado, e as linhas de identificação, como o nome do paciente, saem antes. Revise sempre: nada é salvo sem você.
              </p>
              <Input
                type="file"
                accept="application/pdf,.pdf"
                className="h-auto cursor-pointer py-1.5 file:mr-3 file:cursor-pointer file:rounded-md file:bg-primary/15 file:px-3 file:py-1.5 file:font-semibold hover:file:bg-primary/25"
                disabled={importarDietaPdf.isPending}
                onChange={(e) => {
                  const input = e.target;
                  const file = input.files?.[0];
                  if (!file) return;
                  // Só zera o input depois que a leitura terminar: em alguns
                  // navegadores Android, limpar o value com o arquivo ainda
                  // sendo lido invalida a referência e a leitura falha.
                  importarDietaPdf.mutate(file, {
                    onSettled: () => {
                      input.value = "";
                    },
                  });
                }}
              />
              {importarDietaPdf.isPending && (
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" /> Lendo o PDF e montando as refeições…
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label>{importarPdfModo === "aluno" ? "Título da dieta" : "Título do modelo"}</Label>
                <Input
                  placeholder="Ex.: Plano importado — Fase 1"
                  value={novoModeloTitulo}
                  onChange={(e) => setNovoModeloTitulo(e.target.value)}
                />
              </div>
              {dietaExtraida.observacoes_gerais && (
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">Observações gerais</Label>
                  <p className="text-sm whitespace-pre-line rounded-md border border-border p-2 bg-muted/30">
                    {dietaExtraida.observacoes_gerais}
                  </p>
                </div>
              )}
              {(dietaExtraida.itens_para_conferir ?? 0) > 0 && (
                <div className="flex gap-2 rounded-lg border border-warning/40 bg-warning/5 p-3 text-xs">
                  <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden />
                  <p>
                    {dietaExtraida.itens_para_conferir === 1
                      ? "1 item não aparece do mesmo jeito no PDF."
                      : `${dietaExtraida.itens_para_conferir} itens não aparecem do mesmo jeito no PDF.`}{" "}
                    Estão marcados com <span className="font-semibold">confira</span>: compare com o original antes de salvar.
                  </p>
                </div>
              )}
              <p className="text-xs text-muted-foreground">
                {dietaExtraida.refeicoes.length} refeiç{dietaExtraida.refeicoes.length === 1 ? "ão encontrada" : "ões encontradas"}.{" "}
                {importarPdfModo === "aluno"
                  ? "Revise antes de publicar — a dieta publicada é uma versão travada (snapshot), não editável depois."
                  : "Revise antes de salvar — você poderá editar cada refeição depois na Biblioteca."}
              </p>
              <div className="max-h-72 overflow-y-auto rounded-md border border-border divide-y divide-border">
                {dietaExtraida.refeicoes.map((r, i) => (
                  <div key={i} className="p-2.5 text-sm">
                    <div className="flex items-center justify-between">
                      <p className="font-medium">{r.nome}</p>
                      {r.horario && <span className="text-xs text-muted-foreground">{r.horario}</span>}
                    </div>
                    <ul className="mt-1 space-y-1">
                      {r.itens.map((item, j) => (
                        <li key={j} className="text-xs text-muted-foreground">
                          {item.conferir && (
                            <Badge variant="outline" className="mr-1.5 border-warning/50 px-1 py-0 text-[10px] font-semibold text-warning">
                              confira
                            </Badge>
                          )}
                          {item.alimento} — {item.quantidade}
                          {item.substituicoes.length > 0 && (
                            <span className="italic"> (substituições: {item.substituicoes.join(", ")})</span>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          )}

          {dietaExtraida && importarPdfModo === "aluno" && (dietaExtraida.itens_para_conferir ?? 0) > 0 && (
            // A dieta publicada é um snapshot travado: item errado chegaria ao aluno sem volta.
            <label className="flex items-start gap-2 text-xs">
              <Checkbox checked={conferiuItens} onCheckedChange={(v) => setConferiuItens(v === true)} className="mt-0.5" />
              Conferi com o PDF original os itens marcados com "confira".
            </label>
          )}

          <DialogFooter>
            {dietaExtraida && (
              <Button variant="outline" onClick={() => setDietaExtraida(null)}>
                Voltar
              </Button>
            )}
            <Button
              disabled={
                !dietaExtraida ||
                confirmarImportacaoPdf.isPending ||
                (importarPdfModo === "aluno" && (dietaExtraida.itens_para_conferir ?? 0) > 0 && !conferiuItens)
              }
              onClick={() => confirmarImportacaoPdf.mutate()}
            >
              {confirmarImportacaoPdf.isPending
                ? "Salvando..."
                : importarPdfModo === "aluno"
                  ? "Publicar para o aluno"
                  : "Salvar modelo"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

    </div>
  );
}
