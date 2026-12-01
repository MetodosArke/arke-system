import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ErroAoCarregar } from "@/components/ErroAoCarregar";
import { cuidaDoDinheiro } from "@/lib/acessoPainel";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { hojeBrasilia } from "@/lib/dataBrasilia";
import { porLotes, todasAsLinhas } from "@/lib/paginar";
import { ROTULO_FASE, retornosHojeEAmanha, somarDias, type FaseRonda } from "@/lib/rondaDiaria";
import { temperaturaDoLeadAcademia, type FaixaTemperatura } from "@/lib/temperaturaLead";
import { FichaRonda } from "@/components/admin/ronda/FichaRonda";
import { FichaCheckRota } from "@/components/admin/ronda/FichaCheckRota";
import { ScriptsRonda } from "@/components/admin/ronda/ScriptsRonda";
import { KanbanRonda } from "@/components/admin/ronda/KanbanRonda";
import { NumerosHoje } from "@/components/admin/ronda/NumerosHoje";
import { ResultadosRonda } from "@/components/admin/ronda/ResultadosRonda";
import { lerComEtapaDesde, useNumerosRonda, useScriptsRonda, useUltimosContatosDosLeads } from "@/components/admin/ronda/consultas";
import { useProfessoresDaAcademia } from "@/components/admin/ProfessorReferencia";

export type ItemRonda = {
  id: string;
  fase: FaseRonda;
  aluno_id: string | null;
  lead_id: string | null;
  tarefa_id: string | null;
  responsavel_id: string | null;
  motivo: string;
  feito_em: string | null;
  nome: string;
  telefone: string | null;
  email: string | null;
  nascimento: string | null;
  /** Situação do aluno na academia (`em_dia`, `inadimplente`, `pausado`); nulo para interessado. */
  situacao: string | null;
  metodo: boolean;
  ultimo_acesso: string | null;
  proximo_vencimento: string | null;
  /** Só no interessado aberto (a regra do Pipeline, adaptada ao Funil). */
  temperatura: { pontos: number; faixa: FaixaTemperatura } | null;
};

type LeadDaRonda = {
  id: string;
  nome: string;
  telefone: string | null;
  email: string | null;
  etapa: string;
  origem: string | null;
  aula_experimental_em: string | null;
  etapa_desde?: string;
  updated_at: string;
};

const TODOS = "todos";
const GERAL = "geral";

/**
 * Painel → Ronda Diária (25/11/2026; kanban, números e resultados em
 * 01/12/2026): com quem falar hoje, por grupo. Gestão e recepção veem a
 * academia inteira, com filtro por professor; o professor, os dele e os gerais
 * (RLS). A lista nasce de madrugada (`gerar_ronda_do_dia`); o contato grava só
 * por `registrar_contato_ronda` (docs/superpowers/specs/2026-11-25-ronda-diaria-design.md).
 */
export default function AdminRonda() {
  const { organization, organizationRole, hasRole, user } = useAuth();
  const orgId = organization?.id ?? null;
  const hoje = hojeBrasilia();
  const [data, setData] = useState(hoje);
  const [itemId, setItemId] = useState<string | null>(null);
  const [professor, setProfessor] = useState(TODOS);
  const [soMeus, setSoMeus] = useState(false);
  const veTudo = cuidaDoDinheiro({
    tipoOrganizacao: organization?.tipo,
    especialidade: organization?.especialidadeProfissional,
    papel: organizationRole,
    adminArke: hasRole("admin_arke"),
  });
  const professores = useProfessoresDaAcademia(veTudo ? orgId : null);
  const ultimos = useUltimosContatosDosLeads(orgId);
  const scripts = useScriptsRonda(orgId ?? "");
  const numeros30 = useNumerosRonda(orgId, 30);

  const itens = useQuery({
    queryKey: ["ronda-itens", orgId, data],
    enabled: !!orgId,
    queryFn: async () => {
      const linhas = await todasAsLinhas((de, ate) =>
        supabase
          .from("ronda_itens")
          .select("id, fase, aluno_id, lead_id, tarefa_id, responsavel_id, motivo, feito_em")
          .eq("organization_id", orgId!)
          .eq("data", data)
          .order("created_at")
          .order("id")
          .range(de, ate),
      );
      const alunoIds = linhas.flatMap((l) => (l.aluno_id ? [l.aluno_id] : []));
      const leadIds = linhas.flatMap((l) => (l.lead_id ? [l.lead_id] : []));
      const alunos = new Map(
        (await porLotes(alunoIds, (lote) => supabase.rpc("dados_contato_alunos_ronda", { _aluno_ids: lote }))).map((r) => [r.aluno_id, r]),
      );
      const leads = await lerComEtapaDesde(
        async (comEtapaDesde): Promise<LeadDaRonda[]> =>
          comEtapaDesde
            ? porLotes(leadIds, (lote) =>
                supabase.from("leads").select("id, nome, telefone, email, etapa, origem, aula_experimental_em, etapa_desde, updated_at").in("id", lote),
              )
            : porLotes(leadIds, (lote) => supabase.from("leads").select("id, nome, telefone, email, etapa, origem, aula_experimental_em, updated_at").in("id", lote)),
      );
      return { linhas, alunos, leads: new Map(leads.map((l) => [l.id, l])) };
    },
  });

  // Os contatos do dia escolhido (00h a 24h de Brasília), para os canais.
  const contatosDoDia = useQuery({
    queryKey: ["ronda-contatos-do-dia", orgId, data],
    enabled: !!orgId,
    queryFn: async () =>
      todasAsLinhas((de, ate) =>
        supabase
          .from("ronda_contatos")
          .select("canal")
          .eq("organization_id", orgId!)
          .gte("created_at", `${data}T00:00:00-03:00`)
          .lt("created_at", `${somarDias(data, 1)}T00:00:00-03:00`)
          .order("id")
          .range(de, ate),
      ),
  });

  // Os retornos agendados para hoje e amanhã (os contatos com retorno).
  const agendados = useQuery({
    queryKey: ["ronda-retornos-agendados", orgId, hoje],
    enabled: !!orgId,
    queryFn: async () =>
      todasAsLinhas((de, ate) =>
        supabase
          .from("ronda_contatos")
          .select("agendado_para")
          .eq("organization_id", orgId!)
          .eq("resultado", "agendado")
          .gte("agendado_para", `${hoje}T00:00:00-03:00`)
          .lt("agendado_para", `${somarDias(hoje, 2)}T00:00:00-03:00`)
          .order("id")
          .range(de, ate),
      ),
  });

  const todos = useMemo((): ItemRonda[] => {
    if (!itens.data) return [];
    const agora = new Date();
    const { linhas, alunos, leads } = itens.data;
    return linhas.map((l): ItemRonda => {
      const a = l.aluno_id ? alunos.get(l.aluno_id) : undefined;
      const p = l.lead_id ? leads.get(l.lead_id) : undefined;
      return {
        ...l,
        fase: l.fase as FaseRonda,
        nome: a?.nome ?? p?.nome ?? "Sem nome",
        telefone: a?.telefone ?? p?.telefone ?? null,
        email: p?.email ?? null,
        nascimento: a?.data_nascimento ?? null,
        situacao: a?.situacao ?? null,
        metodo: a?.metodo ?? false,
        ultimo_acesso: a?.ultimo_acesso ?? null,
        proximo_vencimento: a?.proximo_vencimento ?? null,
        temperatura: p
          ? temperaturaDoLeadAcademia({ ...p, etapa_desde: p.etapa_desde ?? p.updated_at, ultimo_contato: ultimos.data?.get(p.id) ?? null }, agora)
          : null,
      };
    });
  }, [itens.data, ultimos.data]);

  const visiveis = useMemo(
    () =>
      todos.filter(
        (i) =>
          (!soMeus || i.responsavel_id === user?.id) &&
          (!veTudo || professor === TODOS || (professor === GERAL ? i.responsavel_id === null : i.responsavel_id === professor)),
      ),
    [todos, veTudo, professor, soMeus, user?.id],
  );
  const item = todos.find((i) => i.id === itemId) ?? null;
  const somenteLeitura = data !== hoje;

  if (!orgId) return null;
  return (
    <div className="min-w-0 space-y-4">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">Ronda Diária</h1>
        <p className="text-sm text-muted-foreground">Com quem falar hoje, e por quê.</p>
      </div>
      <Tabs defaultValue="hoje">
        <TabsList>
          <TabsTrigger value="hoje">Hoje</TabsTrigger>
          <TabsTrigger value="resultados">Resultados</TabsTrigger>
          <TabsTrigger value="scripts">Scripts</TabsTrigger>
        </TabsList>
        <TabsContent value="hoje" className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {veTudo && (
              <Select
                value={professor}
                onValueChange={(v) => {
                  setProfessor(v);
                  setItemId(null);
                }}
              >
                <SelectTrigger className="w-56" aria-label="Filtrar por professor">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={TODOS}>Todos os professores</SelectItem>
                  <SelectItem value={GERAL}>Ronda geral</SelectItem>
                  {(professores.data ?? []).map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.nome}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            <button
              type="button"
              aria-pressed={soMeus}
              onClick={() => setSoMeus((v) => !v)}
              className={`rounded-full border px-3 py-1 text-xs transition-colors ${soMeus ? "border-primary bg-primary/15 text-foreground" : "text-muted-foreground hover:border-primary/40"}`}
            >
              Só os meus
            </button>
            <label className="flex items-center gap-2 text-sm text-muted-foreground">
              Dia
              <Input
                type="date"
                value={data}
                max={hoje}
                onChange={(e) => {
                  setData(e.target.value || hoje);
                  setItemId(null);
                }}
                className="w-auto"
              />
            </label>
            {somenteLeitura && <span className="text-xs text-muted-foreground">Dia anterior: só leitura.</span>}
          </div>

          {itens.isLoading ? (
            <div className="flex items-center gap-2 py-10 text-sm text-muted-foreground" role="status">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Carregando a Ronda…
            </div>
          ) : itens.isError ? (
            <ErroAoCarregar oQue="a Ronda" onTentarDeNovo={() => void itens.refetch()} tentando={itens.isFetching} />
          ) : contatosDoDia.isError ? (
            <ErroAoCarregar oQue="os contatos do dia" onTentarDeNovo={() => void contatosDoDia.refetch()} tentando={contatosDoDia.isFetching} />
          ) : agendados.isError ? (
            <ErroAoCarregar oQue="os retornos" onTentarDeNovo={() => void agendados.refetch()} tentando={agendados.isFetching} />
          ) : scripts.isError ? (
            <ErroAoCarregar oQue="os scripts" onTentarDeNovo={() => void scripts.refetch()} tentando={scripts.isFetching} />
          ) : (
            <>
              <NumerosHoje itens={visiveis} contatos={contatosDoDia.data ?? []} retornos={retornosHojeEAmanha(agendados.data ?? [], hoje)} numeros30={numeros30} />
              <KanbanRonda itens={visiveis} scripts={scripts.data ?? new Map()} academia={organization?.nome ?? ""} aoAbrir={(i) => setItemId(i.id)} />
            </>
          )}
        </TabsContent>
        <TabsContent value="resultados">
          <ResultadosRonda organizationId={orgId} />
        </TabsContent>
        <TabsContent value="scripts">
          <ScriptsRonda organizationId={orgId} />
        </TabsContent>
      </Tabs>

      <Sheet open={!!item} onOpenChange={(v) => !v && setItemId(null)}>
        <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-lg">
          {item && (
            <>
              <SheetHeader className="sr-only">
                <SheetTitle>{item.nome}</SheetTitle>
                <SheetDescription>
                  {ROTULO_FASE[item.fase]} · {item.motivo}
                </SheetDescription>
              </SheetHeader>
              {item.fase === "check_rota" ? (
                <FichaCheckRota key={item.id} item={item} somenteLeitura={somenteLeitura} organizationId={orgId} />
              ) : (
                <FichaRonda key={item.id} item={item} somenteLeitura={somenteLeitura} organizationId={orgId} academia={organization?.nome ?? ""} />
              )}
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
