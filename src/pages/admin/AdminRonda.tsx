import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ErroAoCarregar } from "@/components/ErroAoCarregar";
import { cuidaDoDinheiro } from "@/lib/acessoPainel";
import { hojeBrasilia } from "@/lib/dataBrasilia";
import { porLotes, todasAsLinhas } from "@/lib/paginar";
import type { FaseRonda } from "@/lib/rondaDiaria";
import { ColunaFases } from "@/components/admin/ronda/ColunaFases";
import { ColunaPessoas } from "@/components/admin/ronda/ColunaPessoas";
import { FichaRonda } from "@/components/admin/ronda/FichaRonda";
import { FichaCheckRota } from "@/components/admin/ronda/FichaCheckRota";
import { ScriptsRonda } from "@/components/admin/ronda/ScriptsRonda";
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
};

const TODOS = "todos";
const GERAL = "geral";

/**
 * Painel → Ronda Diária (25/11/2026): com quem falar hoje, por fase. Gestão e
 * recepção veem a academia inteira, com filtro por professor; o professor, os
 * dele e os gerais (RLS). A lista nasce de madrugada (`gerar_ronda_do_dia`); o
 * contato grava só por `registrar_contato_ronda`
 * (docs/superpowers/specs/2026-11-25-ronda-diaria-design.md).
 */
export default function AdminRonda() {
  const { organization, organizationRole, hasRole } = useAuth();
  const orgId = organization?.id ?? null;
  const hoje = hojeBrasilia();
  const [data, setData] = useState(hoje);
  const [fase, setFase] = useState<FaseRonda | null>(null);
  const [itemId, setItemId] = useState<string | null>(null);
  const [professor, setProfessor] = useState(TODOS);
  const veTudo = cuidaDoDinheiro({
    tipoOrganizacao: organization?.tipo,
    especialidade: organization?.especialidadeProfissional,
    papel: organizationRole,
    adminArke: hasRole("admin_arke"),
  });
  const professores = useProfessoresDaAcademia(veTudo ? orgId : null);

  const itens = useQuery({
    queryKey: ["ronda-itens", orgId, data],
    enabled: !!orgId,
    queryFn: async (): Promise<ItemRonda[]> => {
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
      const leads = new Map(
        (await porLotes(leadIds, (lote) => supabase.from("leads").select("id, nome, telefone, email").in("id", lote))).map((r) => [r.id, r]),
      );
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
        };
      });
    },
  });

  const visiveis = useMemo(() => {
    const todos = itens.data ?? [];
    if (!veTudo || professor === TODOS) return todos;
    return todos.filter((i) => (professor === GERAL ? i.responsavel_id === null : i.responsavel_id === professor));
  }, [itens.data, veTudo, professor]);
  const daFase = useMemo(() => visiveis.filter((i) => i.fase === fase), [visiveis, fase]);
  const item = visiveis.find((i) => i.id === itemId) ?? null;

  if (!orgId) return null;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-foreground">Ronda Diária</h1>
          <p className="text-sm text-muted-foreground">Com quem falar hoje, e por quê.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {veTudo && (
            <Select value={professor} onValueChange={(v) => { setProfessor(v); setItemId(null); }}>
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
        </div>
      </div>
      <Tabs defaultValue="ronda">
        <TabsList>
          <TabsTrigger value="ronda">Ronda</TabsTrigger>
          <TabsTrigger value="scripts">Scripts</TabsTrigger>
        </TabsList>
        <TabsContent value="ronda">
          {itens.isLoading ? (
            <div className="flex items-center gap-2 py-10 text-sm text-muted-foreground" role="status">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Carregando a Ronda…
            </div>
          ) : itens.isError ? (
            <ErroAoCarregar oQue="a Ronda" onTentarDeNovo={() => void itens.refetch()} tentando={itens.isFetching} />
          ) : (
            <div className="grid gap-4 lg:grid-cols-[16rem_18rem_minmax(0,1fr)]">
              <div className={fase ? "hidden lg:block" : ""}>
                <ColunaFases itens={visiveis} fase={fase} aoEscolher={(f) => { setFase(f); setItemId(null); }} />
              </div>
              <div className={!fase || itemId ? "hidden lg:block" : ""}>
                {fase && (
                  <Button variant="ghost" size="sm" className="mb-2 lg:hidden" onClick={() => setFase(null)}>
                    Voltar às fases
                  </Button>
                )}
                {fase && <ColunaPessoas itens={daFase} item={itemId} aoEscolher={setItemId} />}
              </div>
              <div className={!itemId ? "hidden lg:block" : ""}>
                {item ? (
                  <>
                    <Button variant="ghost" size="sm" className="mb-2 lg:hidden" onClick={() => setItemId(null)}>
                      Voltar à lista
                    </Button>
                    {item.fase === "check_rota" ? (
                      <FichaCheckRota key={item.id} item={item} somenteLeitura={data !== hoje} organizationId={orgId} />
                    ) : (
                      <FichaRonda key={item.id} item={item} somenteLeitura={data !== hoje} organizationId={orgId} academia={organization?.nome ?? ""} />
                    )}
                  </>
                ) : (
                  <p className="p-3 text-sm text-muted-foreground">Escolha uma fase e uma pessoa.</p>
                )}
              </div>
            </div>
          )}
        </TabsContent>
        <TabsContent value="scripts">
          <ScriptsRonda organizationId={orgId} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
