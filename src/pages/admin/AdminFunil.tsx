import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { exigirGravacao } from "@/lib/gravacao";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ChevronLeft, ChevronRight, Compass, Filter, MessageCircle, Plus, Trash2, X } from "lucide-react";
import { MapaDoLead, MapearVisitante, useMapasDosLeads } from "@/components/admin/MapearVisitante";
import type { MapaLinha } from "@/components/mapa/consultasMapa";
import { atendeSaude } from "@/lib/acessoPainel";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ErroAoCarregar } from "@/components/ErroAoCarregar";
import { TagTemperatura } from "@/components/superadmin/comercial/TagTemperatura";
import { lerComEtapaDesde, useNumerosRonda, useUltimosContatosDosLeads } from "@/components/admin/ronda/consultas";
import { decimal } from "@/lib/numeros";
import { todasAsLinhas } from "@/lib/paginar";
import { comMaiuscula, invalidarRonda, porcento } from "@/lib/rondaDiaria";
import { ROTULO_FAIXA, diasNaEtapa, temperaturaDoLeadAcademia, type FaixaTemperatura } from "@/lib/temperaturaLead";

const ETAPAS = [
  { id: "novo", titulo: "Novo" },
  { id: "contato", titulo: "Em contato" },
  { id: "experimental", titulo: "Aula experimental" },
  { id: "negociacao", titulo: "Negociação" },
  { id: "matriculado", titulo: "Matriculado" },
  { id: "perdido", titulo: "Perdido" },
] as const;
type Etapa = (typeof ETAPAS)[number]["id"];

type Lead = {
  id: string;
  nome: string;
  telefone: string | null;
  origem: string | null;
  etapa: Etapa;
  aula_experimental_em: string | null;
  observacao: string | null;
  motivo_perda: string | null;
  /** Desde quando está na etapa; antes da migration 20261484010000, o updated_at. */
  etapa_desde: string;
  updated_at: string;
};

const TODAS = "todas";
const FAIXAS: FaixaTemperatura[] = ["quente", "morna", "fria"];
const chaveOrigem = (o: string | null) => (o ?? "").trim().toLowerCase() || "sem origem";

function Numero({ rotulo, valor, detalhe }: { rotulo: string; valor: string | number; detalhe?: string }) {
  return (
    <div className="rounded-lg border bg-card px-3 py-2">
      <p className="text-xs text-muted-foreground">{rotulo}</p>
      <p className="text-xl font-semibold tabular-nums text-foreground">{valor}</p>
      {detalhe && <p className="text-[11px] text-muted-foreground">{detalhe}</p>}
    </div>
  );
}

const VAZIO = { nome: "", telefone: "", origem: "", observacao: "" };

/**
 * Funil de vendas em Kanban simples (o CRM da academia: temperatura, dias na
 * etapa, filtros e números em 01/12/2026): interessados antes de virarem alunos. O
 * cartão anda por botões (sem arrastar, que no celular da recepção atrapalha
 * mais do que ajuda). "Matriculado" é o fim feliz — o cadastro do aluno segue
 * pelo caminho de sempre; "Perdido" pede o motivo, que é o que ensina.
 */
export default function AdminFunil() {
  const { organization, user, organizationRole, hasRole } = useAuth();
  const veSaude = atendeSaude({
    tipoOrganizacao: organization?.tipo,
    especialidade: organization?.especialidadeProfissional,
    papel: organizationRole,
    adminArke: hasRole("admin_arke"),
  });
  const [mapeando, setMapeando] = useState(false);
  const [verMapa, setVerMapa] = useState<{ nome: string; mapa: MapaLinha } | null>(null);
  const { data: mapasDosLeads } = useMapasDosLeads(organization?.id);
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [novo, setNovo] = useState(false);
  const [form, setForm] = useState(VAZIO);
  const [perdendo, setPerdendo] = useState<Lead | null>(null);
  const [motivo, setMotivo] = useState("");
  const chave = ["leads", organization?.id];

  const [faixa, setFaixa] = useState<string>(TODAS);
  const [origem, setOrigem] = useState<string>(TODAS);

  const consulta = useQuery({
    queryKey: chave,
    queryFn: async (): Promise<Lead[]> => {
      const orgId = organization!.id;
      const linhas = await lerComEtapaDesde(
        async (comEtapaDesde): Promise<(Omit<Lead, "etapa" | "etapa_desde"> & { etapa: string; etapa_desde?: string })[]> =>
          comEtapaDesde
            ? todasAsLinhas((de, ate) =>
                supabase
                  .from("leads")
                  .select("id, nome, telefone, origem, etapa, etapa_desde, aula_experimental_em, observacao, motivo_perda, updated_at")
                  .eq("organization_id", orgId)
                  .order("updated_at", { ascending: false })
                  .order("id")
                  .range(de, ate),
              )
            : todasAsLinhas((de, ate) =>
                supabase
                  .from("leads")
                  .select("id, nome, telefone, origem, etapa, aula_experimental_em, observacao, motivo_perda, updated_at")
                  .eq("organization_id", orgId)
                  .order("updated_at", { ascending: false })
                  .order("id")
                  .range(de, ate),
              ),
      );
      return linhas.map((l) => ({ ...l, etapa: l.etapa as Etapa, etapa_desde: l.etapa_desde ?? l.updated_at }));
    },
    enabled: !!organization?.id,
  });
  const ultimos = useUltimosContatosDosLeads(organization?.id ?? null);
  const numeros30 = useNumerosRonda(organization?.id ?? null, 30);

  const comTemperatura = useMemo(() => {
    const agora = new Date();
    return (consulta.data ?? []).map((l) => ({
      ...l,
      temperatura: temperaturaDoLeadAcademia({ ...l, ultimo_contato: ultimos.data?.get(l.id) ?? null }, agora),
      dias: diasNaEtapa(l.etapa_desde, agora),
    }));
  }, [consulta.data, ultimos.data]);
  const origens = useMemo(() => {
    const m = new Map<string, string>();
    for (const l of consulta.data ?? []) if (!m.has(chaveOrigem(l.origem))) m.set(chaveOrigem(l.origem), comMaiuscula(l.origem?.trim() || "Sem origem"));
    return [...m].sort((a, b) => a[1].localeCompare(b[1], "pt-BR"));
  }, [consulta.data]);
  const leads = comTemperatura.filter((l) => (faixa === TODAS || l.temperatura?.faixa === faixa) && (origem === TODAS || chaveOrigem(l.origem) === origem));

  const recarregar = () => {
    void queryClient.invalidateQueries({ queryKey: chave });
    invalidarRonda(queryClient);
  };

  const criar = useMutation({
    mutationFn: async () => {
      if (form.nome.trim().length < 2) throw new Error("Informe o nome.");
      const { error } = await supabase.from("leads").insert({
        organization_id: organization!.id,
        nome: form.nome.trim(),
        telefone: form.telefone.replace(/\D/g, "") || null,
        origem: form.origem.trim() || null,
        observacao: form.observacao.trim() || null,
        criado_por: user?.id,
        responsavel_id: user?.id,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      setNovo(false);
      setForm(VAZIO);
      recarregar();
    },
    onError: (e: Error) => toast({ title: "Não foi possível salvar", description: e.message, variant: "destructive" }),
  });

  const mover = useMutation({
    mutationFn: async ({ lead, etapa, motivoPerda }: { lead: Lead; etapa: Etapa; motivoPerda?: string }) => {
      await exigirGravacao(supabase
        .from("leads")
        .update({ etapa, motivo_perda: etapa === "perdido" ? motivoPerda ?? null : null })
        .eq("id", lead.id).select("id"));
    },
    onSuccess: (_d, v) => {
      if (v.etapa === "matriculado") toast({ title: "Matriculado!", description: "Cadastre o aluno em Alunos & Prescrições." });
      setPerdendo(null);
      setMotivo("");
      recarregar();
    },
    onError: (e: Error) => toast({ title: "Não foi possível mover", description: e.message, variant: "destructive" }),
  });

  const excluir = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("leads").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: recarregar,
    onError: (e: Error) => toast({ title: "Não foi possível excluir", description: e.message, variant: "destructive" }),
  });

  const andar = (lead: Lead, passo: 1 | -1) => {
    const i = ETAPAS.findIndex((e) => e.id === lead.etapa);
    const destino = ETAPAS[i + passo]?.id;
    if (!destino) return;
    if (destino === "perdido") {
      setPerdendo(lead);
      return;
    }
    mover.mutate({ lead, etapa: destino });
  };

  const abertos = comTemperatura.filter((l) => l.temperatura).length;
  const quentes = comTemperatura.filter((l) => l.temperatura?.faixa === "quente").length;
  const n30 = numeros30.data;
  const conversao30 = n30 ? porcento(n30.funil.matriculados, n30.funil.novos) : null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Filter className="h-5 w-5 text-primary" />
          <h1 className="text-xl font-bold">Funil de vendas</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="outline" onClick={() => setMapeando(true)}>
            <Compass className="h-4 w-4 mr-1.5" aria-hidden="true" /> Mapear visitante
          </Button>
          <Button size="sm" onClick={() => setNovo(true)}>
            <Plus className="h-4 w-4 mr-1.5" /> Novo interessado
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Numero rotulo="Leads abertos" valor={consulta.data ? abertos : "—"} />
        <Numero rotulo="Quentes" valor={consulta.data ? quentes : "—"} detalhe={abertos ? `${porcento(quentes, abertos)}% dos abertos` : undefined} />
        {numeros30.isError ? (
          <ErroAoCarregar className="col-span-2" oQue="a conversão e o tempo até a matrícula" onTentarDeNovo={() => void numeros30.refetch()} tentando={numeros30.isFetching} />
        ) : (
          <>
            <Numero
              rotulo="Conversão em 30 dias"
              valor={n30 ? (conversao30 === null ? "—" : `${conversao30}%`) : "…"}
              detalhe={n30 ? `${n30.funil.matriculados} de ${n30.funil.novos} interessados viraram alunos` : undefined}
            />
            <Numero
              rotulo="Tempo médio até a matrícula"
              valor={n30 ? (n30.dias_ate_matricula === null ? "—" : `${decimal(n30.dias_ate_matricula)} dias`) : "…"}
              detalhe={n30 ? `${n30.matriculas} matrículas em 30 dias` : undefined}
            />
          </>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Select value={faixa} onValueChange={setFaixa}>
          <SelectTrigger className="w-48" aria-label="Filtrar por temperatura">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={TODAS}>Todas as temperaturas</SelectItem>
            {FAIXAS.map((f) => (
              <SelectItem key={f} value={f}>
                {ROTULO_FAIXA[f]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={origem} onValueChange={setOrigem}>
          <SelectTrigger className="w-48" aria-label="Filtrar por origem">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={TODAS}>Todas as origens</SelectItem>
            {origens.map(([k, rotulo]) => (
              <SelectItem key={k} value={k}>
                {rotulo}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {consulta.isError ? (
        <ErroAoCarregar oQue="os interessados" onTentarDeNovo={() => void consulta.refetch()} tentando={consulta.isFetching} />
      ) : ultimos.isError ? (
        <ErroAoCarregar oQue="os contatos dos interessados" onTentarDeNovo={() => void ultimos.refetch()} tentando={ultimos.isFetching} />
      ) : (
      <div className="flex gap-3 overflow-x-auto pb-2 snap-x">
        {ETAPAS.map((etapa, i) => {
          const daEtapa = leads.filter((l) => l.etapa === etapa.id);
          return (
            <section key={etapa.id} className="min-w-[15rem] w-60 shrink-0 snap-start space-y-2" aria-label={etapa.titulo}>
              <h2 className="text-sm font-semibold flex items-center justify-between px-1">
                {etapa.titulo} <span className="text-xs text-muted-foreground font-normal">{daEtapa.length}</span>
              </h2>
              {daEtapa.map((l) => (
                <Card key={l.id}>
                  <CardContent className="p-3 space-y-1.5">
                    <p className="text-sm font-medium">{l.nome}</p>
                    <div className="flex flex-wrap items-center gap-1">
                      <TagTemperatura temperatura={l.temperatura} />
                      <span className="text-[11px] text-muted-foreground">{l.dias <= 0 ? "Entrou na etapa hoje" : `${l.dias} ${l.dias === 1 ? "dia" : "dias"} na etapa`}</span>
                    </div>
                    {mapasDosLeads?.get(l.id) && (
                      <button
                        type="button"
                        className="inline-flex items-center gap-1 rounded-full border border-primary/40 px-2 py-0.5 text-[11px] text-primary"
                        onClick={() => setVerMapa({ nome: l.nome, mapa: mapasDosLeads.get(l.id)! })}
                      >
                        <Compass className="h-3 w-3" aria-hidden="true" /> Mapeado
                      </button>
                    )}
                    {l.origem && <p className="text-[11px] text-muted-foreground">Origem: {l.origem}</p>}
                    {l.observacao && <p className="text-xs text-muted-foreground line-clamp-2">{l.observacao}</p>}
                    {l.motivo_perda && <p className="text-xs text-destructive">Motivo: {l.motivo_perda}</p>}
                    <div className="flex items-center gap-1 pt-1">
                      <Button size="icon" variant="ghost" className="h-7 w-7" aria-label="Voltar etapa" disabled={i === 0} onClick={() => andar(l, -1)}>
                        <ChevronLeft className="h-4 w-4" />
                      </Button>
                      <Button size="icon" variant="ghost" className="h-7 w-7" aria-label="Avançar etapa" disabled={i === ETAPAS.length - 1} onClick={() => andar(l, 1)}>
                        <ChevronRight className="h-4 w-4" />
                      </Button>
                      {l.etapa !== "perdido" && l.etapa !== "matriculado" && (
                        <Button size="icon" variant="ghost" className="h-7 w-7" aria-label="Marcar como perdido" onClick={() => setPerdendo(l)}>
                          <X className="h-4 w-4" />
                        </Button>
                      )}
                      {l.telefone && (
                        <Button size="icon" variant="ghost" className="h-7 w-7" aria-label="Chamar no WhatsApp" asChild>
                          <a href={`https://wa.me/55${l.telefone}`} target="_blank" rel="noreferrer">
                            <MessageCircle className="h-4 w-4" />
                          </a>
                        </Button>
                      )}
                      <Button size="icon" variant="ghost" className="h-7 w-7 ml-auto" aria-label="Excluir" onClick={() => excluir.mutate(l.id)}>
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </section>
          );
        })}
      </div>
      )}

      {organization && (
        <MapearVisitante
          aberto={mapeando}
          onFechar={() => setMapeando(false)}
          organizationId={organization.id}
          academia={organization.nome}
          veSaude={veSaude}
          onGravado={() => {
            recarregar();
            void queryClient.invalidateQueries({ queryKey: ["mapas-dos-leads", organization.id] });
          }}
        />
      )}

      <Dialog open={!!verMapa} onOpenChange={(v) => !v && setVerMapa(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Mapa ARKE · {verMapa?.nome}</DialogTitle>
          </DialogHeader>
          {verMapa && organization && (
            <MapaDoLead mapa={verMapa.mapa} veSaude={veSaude} nome={verMapa.nome} academia={organization.nome} organizationId={organization.id} />
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={novo} onOpenChange={setNovo}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Novo interessado</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <Label htmlFor="lead-nome" className="text-xs">Nome</Label>
              <Input id="lead-nome" value={form.nome} onChange={(e) => setForm((f) => ({ ...f, nome: e.target.value }))} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label htmlFor="lead-tel" className="text-xs">Celular (WhatsApp)</Label>
                <Input id="lead-tel" inputMode="tel" value={form.telefone} onChange={(e) => setForm((f) => ({ ...f, telefone: e.target.value }))} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="lead-origem" className="text-xs">Origem</Label>
                <Input id="lead-origem" placeholder="Instagram, indicação..." value={form.origem} onChange={(e) => setForm((f) => ({ ...f, origem: e.target.value }))} />
              </div>
            </div>
            <div className="space-y-1">
              <Label htmlFor="lead-obs" className="text-xs">Observação</Label>
              <Textarea id="lead-obs" rows={3} value={form.observacao} onChange={(e) => setForm((f) => ({ ...f, observacao: e.target.value }))} />
            </div>
          </div>
          <DialogFooter>
            <Button disabled={criar.isPending} onClick={() => criar.mutate()}>
              {criar.isPending ? "Salvando..." : "Salvar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!perdendo} onOpenChange={(v) => !v && setPerdendo(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Por que não fechou?</DialogTitle>
          </DialogHeader>
          <Input aria-label="Motivo da perda" placeholder="Preço, horário, distância, foi para outra academia..." value={motivo} onChange={(e) => setMotivo(e.target.value)} />
          <DialogFooter>
            <Button disabled={!motivo.trim() || mover.isPending} onClick={() => perdendo && mover.mutate({ lead: perdendo, etapa: "perdido", motivoPerda: motivo.trim() })}>
              Marcar como perdido
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
