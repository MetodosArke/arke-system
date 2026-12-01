import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ListChecks, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useAcessoArkefit } from "@/hooks/useAcessoArkefit";
import { ErroAoCarregar } from "@/components/ErroAoCarregar";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { FRENTES } from "@/lib/crmComercial";
import { diaBrasilia, hojeBrasilia } from "@/lib/dataBrasilia";
import { porLotes, todasAsLinhas } from "@/lib/paginar";
import { temperaturaDoLead } from "@/lib/temperaturaLead";
import type { FaseRondaArkefit } from "@/lib/rondaArkefit";
import { useResponsaveis } from "@/components/superadmin/comercial/useResponsaveis";
import { useUltimosContatos } from "@/components/superadmin/comercial/useUltimosContatos";
import { KanbanRonda } from "@/components/superadmin/ronda/KanbanRonda";
import { FichaRondaArkefit } from "@/components/superadmin/ronda/FichaRondaArkefit";
import { NumerosRonda } from "@/components/superadmin/ronda/NumerosRonda";
import { RoteirosRonda, type RoteiroRonda } from "@/components/superadmin/ronda/RoteirosRonda";
import { COLUNAS_ITEM, type ItemRondaArkefit } from "@/components/superadmin/ronda/tipos";

const TODOS = "todos";
const GERAL = "geral";

type LinhaItem = Omit<ItemRondaArkefit, "frente" | "negocio" | "lead_status" | "temperatura" | "responsavel_nome">;
type LeadDaRonda = { id: string; frente: string; academia: string | null; status: string; origem: string; status_desde: string; apresentacao_em: string | null };

/**
 * Visão Master → Ronda da ArkeFit (CRM da Visão Master, 27/11/2026): com quem
 * falar hoje, e por quê, em kanban (Vendas, Clientes, Retornos). A lista nasce
 * de madrugada (`gerar_ronda_arkefit`); o contato grava só por
 * `registrar_contato_comercial`. O Comercial vê tudo; o Suporte e o Financeiro,
 * as fases deles (RLS). Os números do período são da área Comercial.
 */
export default function SuperAdminRonda() {
  const { user } = useAuth();
  const { pode } = useAcessoArkefit();
  const comercial = pode("comercial");
  const socio = pode("socio");
  const hoje = hojeBrasilia();
  const [data, setData] = useState(hoje);
  const [frente, setFrente] = useState(TODOS);
  const [responsavel, setResponsavel] = useState(TODOS);
  const [soMeus, setSoMeus] = useState(false);
  const [aberto, setAberto] = useState<string | null>(null);

  const responsaveis = useResponsaveis(comercial);
  const ultimos = useUltimosContatos(comercial);

  const itens = useQuery({
    queryKey: ["crm-ronda-itens", data],
    queryFn: async () => {
      const linhas = await todasAsLinhas<LinhaItem>((de, ate) =>
        supabase
          .from("ronda_arkefit_itens")
          .select(COLUNAS_ITEM)
          .eq("data", data)
          .order("created_at")
          .order("id")
          .range(de, ate) as unknown as PromiseLike<{ data: LinhaItem[] | null; error: { message: string } | null }>,
      );
      // Os leads, para a frente, a etapa e a temperatura (só a área Comercial lê o Pipeline).
      const leadIds = [...new Set(linhas.flatMap((l) => (l.lead_id ? [l.lead_id] : [])))];
      const leads = comercial
        ? await porLotes(leadIds, (lote) =>
            supabase.from("leads_comerciais").select("id, frente, academia, status, origem, status_desde, apresentacao_em").in("id", lote),
          )
        : [];
      return { linhas, leads: new Map((leads as LeadDaRonda[]).map((l) => [l.id, l])) };
    },
  });

  // Os contatos de hoje, para os números do dia (00h a 24h de Brasília).
  const contatosHoje = useQuery({
    queryKey: ["crm-contatos-hoje", hoje],
    queryFn: async () =>
      todasAsLinhas<{ canal: string }>((de, ate) =>
        supabase
          .from("contatos_comerciais")
          .select("canal")
          .gte("created_at", `${hoje}T00:00:00-03:00`)
          .lt("created_at", `${diaBrasilia(1, new Date(`${hoje}T12:00:00-03:00`))}T00:00:00-03:00`)
          .order("id")
          .range(de, ate) as unknown as PromiseLike<{ data: { canal: string }[] | null; error: { message: string } | null }>,
      ),
  });

  const roteiros = useQuery({
    queryKey: ["crm-roteiros"],
    queryFn: async (): Promise<RoteiroRonda[]> => {
      const { data: r, error } = await supabase.from("ronda_arkefit_scripts").select("id, fase, frente, texto").order("fase");
      if (error) throw error;
      return r ?? [];
    },
  });

  const nomes = useMemo(() => new Map((responsaveis.data ?? []).map((r) => [r.user_id, r.nome])), [responsaveis.data]);
  const todos = useMemo((): ItemRondaArkefit[] => {
    const agora = new Date();
    const leads = itens.data?.leads ?? new Map<string, LeadDaRonda>();
    return (itens.data?.linhas ?? []).map((l) => {
      const lead = l.lead_id ? leads.get(l.lead_id) : undefined;
      return {
        ...l,
        fase: l.fase as FaseRondaArkefit,
        frente: lead?.frente ?? (l.aluno_id ? "pessoa_fisica" : "academia"),
        negocio: lead ? lead.academia : l.organization_id ? l.nome : null,
        lead_status: lead?.status ?? null,
        temperatura: lead ? temperaturaDoLead({ ...lead, ultimo_contato: ultimos.data?.get(lead.id) ?? null }, agora) : null,
        responsavel_nome: l.responsavel_id ? (l.responsavel_id === user?.id ? "Você" : (nomes.get(l.responsavel_id) ?? "Equipe ArkeFit")) : null,
      };
    });
  }, [itens.data, ultimos.data, nomes, user?.id]);

  const visiveis = useMemo(
    () =>
      todos.filter(
        (i) =>
          (frente === TODOS || i.frente === frente) &&
          (!soMeus || i.responsavel_id === user?.id) &&
          (responsavel === TODOS || (responsavel === GERAL ? i.responsavel_id === null : i.responsavel_id === responsavel)),
      ),
    [todos, frente, soMeus, responsavel, user?.id],
  );
  const item = todos.find((i) => i.id === aberto) ?? null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold">
            <ListChecks className="h-5 w-5 text-primary" aria-hidden /> Ronda da ArkeFit
          </h1>
          <p className="text-sm text-muted-foreground">Com quem falar hoje, e por quê: vendas, clientes e retornos.</p>
        </div>
        <label className="flex items-center gap-2 text-sm text-muted-foreground">
          Dia
          <Input
            type="date"
            value={data}
            max={hoje}
            onChange={(e) => {
              setData(e.target.value || hoje);
              setAberto(null);
            }}
            className="w-auto"
          />
        </label>
      </div>

      <Tabs defaultValue="ronda">
        <TabsList>
          <TabsTrigger value="ronda">Ronda</TabsTrigger>
          <TabsTrigger value="roteiros">Roteiros</TabsTrigger>
        </TabsList>
        <TabsContent value="ronda" className="space-y-4">
          {contatosHoje.isError ? (
            <ErroAoCarregar oQue="os contatos de hoje" onTentarDeNovo={() => void contatosHoje.refetch()} tentando={contatosHoje.isFetching} />
          ) : (
            <NumerosRonda
              itens={data === hoje ? todos : []}
              contatosHoje={contatosHoje.data ?? []}
              comPeriodo={comercial}
              responsaveis={responsaveis.data ?? []}
            />
          )}

          <div className="flex flex-wrap items-center gap-2">
            <Select value={frente} onValueChange={setFrente}>
              <SelectTrigger className="w-44" aria-label="Filtrar por frente">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={TODOS}>Todas as frentes</SelectItem>
                {FRENTES.map((f) => (
                  <SelectItem key={f.id} value={f.id}>
                    {f.rotulo}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {comercial && (
              <Select value={responsavel} onValueChange={setResponsavel}>
                <SelectTrigger className="w-48" aria-label="Filtrar por responsável">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={TODOS}>Todos os responsáveis</SelectItem>
                  <SelectItem value={GERAL}>Ronda geral</SelectItem>
                  {(responsaveis.data ?? []).map((r) => (
                    <SelectItem key={r.user_id} value={r.user_id}>
                      {r.nome}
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
            {data !== hoje && <span className="text-xs text-muted-foreground">Dia anterior: só leitura.</span>}
          </div>

          {itens.isLoading ? (
            <div className="flex items-center gap-2 py-10 text-sm text-muted-foreground" role="status">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Carregando a Ronda…
            </div>
          ) : itens.isError ? (
            <ErroAoCarregar oQue="a Ronda" onTentarDeNovo={() => void itens.refetch()} tentando={itens.isFetching} />
          ) : roteiros.isError ? (
            <ErroAoCarregar oQue="os roteiros" onTentarDeNovo={() => void roteiros.refetch()} tentando={roteiros.isFetching} />
          ) : (
            <KanbanRonda itens={visiveis} roteiros={roteiros.data ?? []} aoAbrir={(i) => setAberto(i.id)} />
          )}
        </TabsContent>
        <TabsContent value="roteiros">
          {roteiros.isError ? (
            <ErroAoCarregar oQue="os roteiros" onTentarDeNovo={() => void roteiros.refetch()} tentando={roteiros.isFetching} />
          ) : (
            <RoteirosRonda roteiros={roteiros.data ?? []} podeEditar={socio} />
          )}
        </TabsContent>
      </Tabs>

      <FichaRondaArkefit item={item} roteiros={roteiros.data ?? []} somenteLeitura={data !== hoje} aoFechar={() => setAberto(null)} />
    </div>
  );
}
