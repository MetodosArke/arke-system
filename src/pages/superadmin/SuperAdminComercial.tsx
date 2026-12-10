import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Kanban, Link2, Plus, Search, ShoppingCart } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { exigirGravacao } from "@/lib/gravacao";
import { useToast } from "@/hooks/use-toast";
import { todasAsLinhas } from "@/lib/paginar";
import { cn } from "@/lib/utils";
import { ETAPAS_ABERTAS, FRENTES, ORIGENS, linkDoMapaMetodo, combinaBusca, numerosDoPipeline, tituloDoLead, type DadosLead } from "@/lib/crmComercial";
import { ROTULO_FAIXA, temperaturaDoLead, type FaixaTemperatura } from "@/lib/temperaturaLead";
import { RespostaAutomatica } from "@/components/superadmin/RespostaAutomatica";
import { useAcessoArkefit } from "@/hooks/useAcessoArkefit";
import { QuadroPipeline } from "@/components/superadmin/comercial/QuadroPipeline";
import { FormularioLead, type ModoFormulario } from "@/components/superadmin/comercial/FormularioLead";
import { DialogoPerda } from "@/components/superadmin/comercial/DialogoPerda";
import { useConfigLeticia } from "@/components/superadmin/comercial/useConfigLeticia";
import { useResponsaveis } from "@/components/superadmin/comercial/useResponsaveis";
import { useUltimosContatos } from "@/components/superadmin/comercial/useUltimosContatos";
import { COLUNAS_LEAD, type LeadComercial } from "@/components/superadmin/comercial/tipos";
import { ErroAoCarregar } from "@/components/ErroAoCarregar";
import { Button } from "@/components/ui/button";
import { PrestadorPagamentos } from "@/components/pagamento/PrestadorPagamentos";
import { VenderMetodo } from "@/components/superadmin/VenderMetodo";
import { QrDoLink } from "@/components/superadmin/QrDoLink";
import { LeituraPosturalDoLead } from "@/components/superadmin/comercial/LeituraPosturalDoLead";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

const CHAVE = ["leads-comerciais"];
// Ganhos e perdidos antigos saem do quadro, que é para trabalhar o que está em
// andamento; os números de conversão olham os mesmos 90 dias.
const DIAS_FECHADOS = 90;
const TODOS = "todos";
const SEM_RESPONSAVEL = "sem";

function Numero({ rotulo, valor, detalhe }: { rotulo: string; valor: string | number; detalhe?: string }) {
  return (
    <div className="rounded-lg border bg-card px-5 py-4">
      <p className="text-xs font-medium text-muted-foreground">{rotulo}</p>
      <p className="vm-numero mt-1 text-[1.625rem] font-bold leading-tight">{valor}</p>
      {detalhe && <p className="mt-1 text-[11px] text-muted-foreground">{detalhe}</p>}
    </div>
  );
}

/**
 * Visão Master → Pipeline comercial: o CRM da ArkeFit, com três frentes
 * (CRM da Visão Master, 27/11/2026): academias, pessoa física (o Método
 * direto) e profissionais. O mesmo quadro recebe os pedidos de demonstração do
 * site (sozinhos) e os leads que a equipe anota. Cada lead tem frente, etapa,
 * responsável e temperatura; o contato se registra na ficha. A Letícia
 * responde sozinha o site e, nos outros canais, só academia acionada no cartão.
 */
export default function SuperAdminComercial() {
  const { toast } = useToast();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const socio = useAcessoArkefit().pode("socio");
  const { data: cfgLeticia } = useConfigLeticia();
  const cfg = { ativo: cfgLeticia?.ativo ?? false, outrasOrigens: cfgLeticia?.outrasOrigens ?? false };
  const responsaveis = useResponsaveis();

  const [frente, setFrente] = useState(TODOS);
  const [busca, setBusca] = useState("");
  const [origem, setOrigem] = useState("todas");
  const [responsavel, setResponsavel] = useState(TODOS);
  const [faixa, setFaixa] = useState(TODOS);
  const [formulario, setFormulario] = useState<ModoFormulario>(null);
  const [perdendo, setPerdendo] = useState<LeadComercial | null>(null);
  const [vendendo, setVendendo] = useState<LeadComercial | null>(null);
  const [vendaAvulsa, setVendaAvulsa] = useState(false);
  const [lendoPostura, setLendoPostura] = useState<LeadComercial | null>(null);

  const { data: leads = [], isLoading, error, refetch, isFetching } = useQuery({
    queryKey: CHAVE,
    queryFn: async () => {
      const desde = new Date(Date.now() - DIAS_FECHADOS * 86_400_000).toISOString();
      return todasAsLinhas<LeadComercial>((de, ate) =>
        supabase
          .from("leads_comerciais")
          .select(COLUNAS_LEAD)
          .or(`status.in.(${ETAPAS_ABERTAS.join(",")}),status_desde.gte.${desde}`)
          .order("created_at", { ascending: false })
          .order("id")
          .range(de, ate) as unknown as PromiseLike<{ data: LeadComercial[] | null; error: { message: string } | null }>,
      );
    },
  });

  // O último contato de cada lead, para a temperatura (segue o RLS de contatos_comerciais).
  const ultimos = useUltimosContatos();

  const nomes = useMemo(() => new Map((responsaveis.data ?? []).map((r) => [r.user_id, r.nome])), [responsaveis.data]);
  const enriquecidos = useMemo(() => {
    const agora = new Date();
    return leads.map((l) => ({
      ...l,
      temperatura: temperaturaDoLead({ ...l, ultimo_contato: ultimos.data?.get(l.id) ?? null }, agora),
      responsavel_nome: l.responsavel_id ? (nomes.get(l.responsavel_id) ?? "Equipe ArkeFit") : null,
    }));
  }, [leads, ultimos.data, nomes]);

  const recarregar = () => void queryClient.invalidateQueries({ queryKey: CHAVE });
  // O link do Mapa do Método direto: quem responde entra aqui, na frente pessoa física.
  const copiarLinkDoMapa = async () => {
    const link = linkDoMapaMetodo(window.location.origin);
    try {
      await navigator.clipboard.writeText(link);
      toast({ title: "Link do Mapa copiado", description: "Acrescente ?origem=instagram (ou outro nome) para saber de onde veio cada lead." });
    } catch {
      toast({ title: "Copie o link", description: link });
    }
  };
  const falhou = (titulo: string) => (e: Error) => toast({ title: titulo, description: e.message, variant: "destructive" });

  const salvar = useMutation({
    mutationFn: async ({ dados, etapa, modo }: { dados: DadosLead; etapa: string; modo: ModoFormulario }) => {
      if (modo?.modo === "editar") {
        const lead = modo.lead;
        // No contato do site, o canal e o que a academia escreveu não se mexem.
        const { origem: _o, mensagem: _m, ...resto } = dados;
        const mudanca = lead.origem === "site" ? resto : dados;
        await exigirGravacao(supabase.from("leads_comerciais").update(mudanca).eq("id", lead.id).select("id"));
      } else {
        // Sem responsável escolhido, o banco põe quem criou (default auth.uid()).
        const { responsavel_id, ...resto } = dados;
        const { error: e } = await supabase
          .from("leads_comerciais")
          .insert({ ...resto, ...(responsavel_id ? { responsavel_id } : {}), status: etapa });
        if (e) throw e;
      }
    },
    onSuccess: (_d, { modo }) => {
      toast({ title: modo?.modo === "editar" ? "Lead salvo" : "Lead adicionado" });
      setFormulario(null);
      recarregar();
    },
    onError: falhou("Não foi possível salvar"),
  });

  // Mover é otimista: o cartão fica onde foi solto, e volta se o banco recusar.
  const mover = useMutation({
    mutationFn: async ({ lead, etapa, motivo }: { lead: LeadComercial; etapa: string; motivo?: string }) => {
      await exigirGravacao(
        supabase
          .from("leads_comerciais")
          .update({ status: etapa, motivo_perda: etapa === "perdido" ? (motivo ?? null) : null })
          .eq("id", lead.id)
          .select("id"),
      );
    },
    onMutate: async ({ lead, etapa, motivo }) => {
      await queryClient.cancelQueries({ queryKey: CHAVE });
      const antes = queryClient.getQueryData<LeadComercial[]>(CHAVE);
      queryClient.setQueryData<LeadComercial[]>(CHAVE, (atual) =>
        (atual ?? []).map((l) =>
          l.id === lead.id
            ? { ...l, status: etapa, status_desde: new Date().toISOString(), motivo_perda: etapa === "perdido" ? (motivo ?? null) : null }
            : l,
        ),
      );
      return { antes };
    },
    onError: (e: Error, _v, ctx) => {
      if (ctx?.antes) queryClient.setQueryData(CHAVE, ctx.antes);
      falhou("Não foi possível mover")(e);
    },
    onSuccess: (_d, { lead, etapa }) => {
      if (etapa === "ganho") {
        // Ao ganhar, cada frente segue para onde o cliente nasce.
        if (lead.frente === "pessoa_fisica") {
          setVendendo(lead);
        } else if (lead.frente === "profissional") {
          // Os dados vão no estado da navegação, nunca na URL.
          navigate("/superadmin/profissionais", {
            state: { novoProfissional: { nome: lead.nome ?? "", email: lead.email ?? "", telefone: lead.telefone ?? "" } },
          });
          toast({ title: "Ganho!", description: "Confira os dados e crie o painel do profissional." });
        } else {
          toast({ title: "Ganho!", description: "Crie a organização em Visão Geral → Nova organização." });
        }
      }
      setPerdendo(null);
    },
    onSettled: recarregar,
  });

  const excluir = useMutation({
    mutationFn: async (lead: LeadComercial) => {
      const { error: e } = await supabase.from("leads_comerciais").delete().eq("id", lead.id);
      if (e) throw e;
    },
    onSuccess: () => {
      toast({ title: "Lead excluído" });
      setFormulario(null);
      recarregar();
    },
    onError: falhou("Não foi possível excluir"),
  });

  const acionar = useMutation({
    mutationFn: async (lead: LeadComercial) => {
      const { error: e } = await supabase.rpc("acionar_agente_comercial", { _lead_id: lead.id });
      // A recusa do banco já diz o que falta (sem e-mail, Letícia desligada…).
      if (e) throw new Error(e.message);
    },
    onSuccess: (_d, lead) => {
      toast({ title: "Letícia acionada", description: `O primeiro e-mail para ${tituloDoLead(lead)} sai no próximo horário útil.` });
      recarregar();
    },
    onError: falhou("Não foi possível acionar a Letícia"),
  });

  const onMover = (lead: LeadComercial, etapa: string) => {
    if (etapa === "perdido") setPerdendo(lead);
    else mover.mutate({ lead, etapa });
  };

  const daFrente = useMemo(() => enriquecidos.filter((l) => frente === TODOS || (l.frente ?? "academia") === frente), [enriquecidos, frente]);
  const visiveis = useMemo(
    () =>
      daFrente.filter(
        (l) =>
          (origem === "todas" || l.origem === origem) &&
          (responsavel === TODOS || (responsavel === SEM_RESPONSAVEL ? !l.responsavel_id : l.responsavel_id === responsavel)) &&
          (faixa === TODOS || l.temperatura?.faixa === faixa) &&
          combinaBusca(l, busca),
      ),
    [daFrente, origem, responsavel, faixa, busca],
  );
  const n = numerosDoPipeline(daFrente);
  const filtrando = origem !== "todas" || busca.trim() !== "" || responsavel !== TODOS || faixa !== TODOS;
  const contagem = (f: string) => enriquecidos.filter((l) => f === TODOS || (l.frente ?? "academia") === f).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold">
            <Kanban className="h-5 w-5 text-primary" aria-hidden /> Pipeline comercial
          </h1>
          <p className="text-sm text-muted-foreground">Academias, pessoa física e profissionais, do primeiro contato ao fechamento.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {frente === "pessoa_fisica" && (
            <Button variant="outline" onClick={() => void copiarLinkDoMapa()}>
              <Link2 className="mr-1.5 h-4 w-4" aria-hidden /> Copiar link do Mapa
            </Button>
          )}
          {frente === "pessoa_fisica" && (
            <QrDoLink link={linkDoMapaMetodo(window.location.origin)} titulo="Mapa ARKE · Método online" />
          )}
          {/* A venda do Método pela Visão Master (11/11/2026), da área Comercial:
              num botão, para o quadro ficar com a tela (10/12/2026). */}
          <Button variant="outline" onClick={() => setVendaAvulsa(true)}>
            <ShoppingCart className="mr-1.5 h-4 w-4" aria-hidden /> Vender o Método
          </Button>
          <Button onClick={() => setFormulario({ modo: "novo" })}>
            <Plus className="mr-1.5 h-4 w-4" aria-hidden /> Adicionar lead
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5 border-b pb-2" role="tablist" aria-label="Frente">
        {[{ id: TODOS, rotulo: "Todas" }, ...FRENTES].map((f) => (
          <button
            key={f.id}
            type="button"
            role="tab"
            aria-selected={frente === f.id}
            onClick={() => setFrente(f.id)}
            className={cn(
              "rounded-md px-3 py-1.5 text-sm transition-colors",
              frente === f.id ? "bg-primary/15 font-medium text-foreground" : "text-muted-foreground hover:bg-muted",
            )}
          >
            {f.rotulo} <span className="tabular-nums text-xs text-muted-foreground">{contagem(f.id)}</span>
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Numero rotulo="Em aberto" valor={n.abertos} />
        <Numero rotulo="Novos" valor={n.novos} detalhe="esperando o primeiro contato" />
        <Numero rotulo="Apresentações agendadas" valor={n.demos} />
        <Numero
          rotulo="Ganhos em 30 dias"
          valor={n.ganhos30}
          detalhe={n.conversao90 === null ? "nenhum fechamento em 90 dias" : `${n.conversao90}% de conversão em 90 dias`}
        />
      </div>

      {/* O selo do prestador (Resolução Conjunta nº 16/2025): o Pipeline vende o
          Método, então ele fica à vista mesmo com a venda num botão. */}
      <PrestadorPagamentos />

      {/* Ligar a resposta automática da Letícia é do Sócio (definir_agente_comercial). */}
      {socio && <RespostaAutomatica />}

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" aria-hidden />
          <Input
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar nome, academia, cidade…"
            aria-label="Buscar no pipeline"
            className="h-9 pl-8"
          />
        </div>
        <Select value={responsavel} onValueChange={setResponsavel}>
          <SelectTrigger className="h-9 w-auto min-w-[12rem]" aria-label="Filtrar por responsável">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={TODOS}>Todos os responsáveis</SelectItem>
            <SelectItem value={SEM_RESPONSAVEL}>Sem responsável</SelectItem>
            {(responsaveis.data ?? []).map((r) => (
              <SelectItem key={r.user_id} value={r.user_id}>
                {r.nome}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={faixa} onValueChange={setFaixa}>
          <SelectTrigger className="h-9 w-auto min-w-[10.5rem]" aria-label="Filtrar por temperatura">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={TODOS}>Toda temperatura</SelectItem>
            {(Object.keys(ROTULO_FAIXA) as FaixaTemperatura[]).map((f) => (
              <SelectItem key={f} value={f}>
                {ROTULO_FAIXA[f]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filtrar por canal">
          {[{ id: "todas", rotulo: "Todos", cor: "" }, ...ORIGENS].map((o) => (
            <button
              key={o.id}
              type="button"
              aria-pressed={origem === o.id}
              onClick={() => setOrigem(o.id)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs transition-colors",
                origem === o.id ? "border-primary bg-primary/15 text-foreground" : "text-muted-foreground hover:border-primary/40",
              )}
            >
              {o.cor && <span className={cn("h-2 w-2 rounded-full", o.cor)} aria-hidden />}
              {o.rotulo}
            </button>
          ))}
        </div>
        {filtrando && (
          <span className="text-xs text-muted-foreground">
            {visiveis.length} de {daFrente.length}
          </span>
        )}
      </div>

      {isLoading && (
        <p className="text-sm text-muted-foreground" role="status">
          Carregando…
        </p>
      )}
      {error && <ErroAoCarregar oQue="o pipeline" onTentarDeNovo={() => void refetch()} tentando={isFetching} />}
      {!isLoading && !error && (
        <QuadroPipeline
          leads={visiveis}
          cfg={cfg}
          acoes={{
            onEditar: (lead) => setFormulario({ modo: "editar", lead }),
            onMover,
            onAcionar: (lead) => acionar.mutate(lead),
            onLeituraPostural: (lead) => setLendoPostura(lead),
            acionando: acionar.isPending ? (acionar.variables?.id ?? null) : null,
          }}
          vazioNovos={
            filtrando
              ? "Nada com este filtro."
              : "Os pedidos de demonstração do site aparecem aqui sozinhos. Quem chamou no WhatsApp ou ligou, use Adicionar lead."
          }
        />
      )}
      <p className="text-[11px] text-muted-foreground">Ganhos e perdidos aparecem por {DIAS_FECHADOS} dias depois do fechamento.</p>

      <FormularioLead
        estado={formulario}
        existentes={leads}
        responsaveis={responsaveis.data ?? []}
        frenteInicial={frente === TODOS ? undefined : frente}
        salvando={salvar.isPending}
        excluindo={excluir.isPending}
        onFechar={() => setFormulario(null)}
        onSalvar={(dados, etapa) => salvar.mutate({ dados, etapa, modo: formulario })}
        onExcluir={(lead) => excluir.mutate(lead)}
      />
      <DialogoPerda
        academia={perdendo ? tituloDoLead(perdendo) : null}
        aberto={!!perdendo}
        salvando={mover.isPending}
        onCancelar={() => setPerdendo(null)}
        onConfirmar={(motivo) => perdendo && mover.mutate({ lead: perdendo, etapa: "perdido", motivo })}
      />
      <Dialog open={vendaAvulsa} onOpenChange={setVendaAvulsa}>
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Vender o Método</DialogTitle>
            <DialogDescription>Para quem já decidiu: preencha os dados, o nível e o valor, e venda.</DialogDescription>
          </DialogHeader>
          {vendaAvulsa && <VenderMetodo />}
        </DialogContent>
      </Dialog>
      {/* Pessoa física ganha: a venda do Método direto, com nome e telefone preenchidos. */}
      <Dialog open={!!vendendo} onOpenChange={(v) => !v && setVendendo(null)}>
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Ganho! Agora, a venda do Método</DialogTitle>
            <DialogDescription>Os dados do lead já estão no formulário. Confira, complete o CPF e o valor, e venda.</DialogDescription>
          </DialogHeader>
          {vendendo && (
            <VenderMetodo
              key={vendendo.id}
              inicial={{ nome: vendendo.nome ?? "", telefone: vendendo.telefone ?? "", email: vendendo.email ?? "", direto: true, leadComercialId: vendendo.id }}
            />
          )}
        </DialogContent>
      </Dialog>
      {/* A Leitura Postural do avaliado (o dia de avaliações, Módulo Parceiro): sem foto, depois do Mapa. */}
      <LeituraPosturalDoLead lead={lendoPostura} onFechar={() => setLendoPostura(null)} />
    </div>
  );
}
