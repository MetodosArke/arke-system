import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { invalidarRonda } from "@/lib/rondaDiaria";
import { ErroAoCarregar } from "@/components/ErroAoCarregar";
import { respostasDosMapas } from "@/components/mapa/consultasMapa";
import { hojeBrasilia } from "@/lib/dataBrasilia";
import { porLotes, todasAsLinhas } from "@/lib/paginar";
import { perfisDosUsuarios } from "@/lib/perfis";
import { ROTULO_FAIXA, type Faixa } from "@/lib/mapa/calculo";
import { ROTULO_PILAR, TEXTO_PERFIL } from "@/lib/mapa/conteudo";
import { baseDoMapa, DIAS_NOVO_MAPA, type BaseDoMapa, type MapaDoAluno } from "@/lib/mapa/baseDoMapa";

const FAIXAS: Faixa[] = ["em_dia", "atencao", "prioridade", "cuidado"];
const COR_FAIXA: Record<Faixa, string> = { em_dia: "bg-success", atencao: "bg-primary/40", prioridade: "bg-warning", cuidado: "bg-destructive" };

type Dados = { base: BaseDoMapa; ativos: number };

/**
 * A base pelo Mapa (BI por perfil, 08/12/2026): os perfis, os pilares por
 * faixa, as dores por região e as listas para agir. Só a gestão, porque junta
 * respostas de saúde (em número, sem a resposta de ninguém). O aluno do Método
 * entra só se o RLS deixar a academia ver o Mapa dele.
 */
export default function AdminBaseMapa() {
  const { organization } = useAuth();
  const consulta = useQuery({
    queryKey: ["base-do-mapa", organization?.id],
    enabled: !!organization?.id,
    queryFn: async (): Promise<Dados> => {
      const alunos = await todasAsLinhas((de, ate) =>
        supabase.from("alunos").select("id, user_id").eq("organization_id", organization!.id).is("anonimizado_em", null).order("id").range(de, ate),
      );
      const ids = alunos.map((a) => a.id);
      if (!ids.length) return { base: baseDoMapa([], hojeBrasilia()), ativos: 0 };
      const mapas = await porLotes(ids, (lote) => supabase.from("mapas").select("id, aluno_id, respondido_em").in("aluno_id", lote));
      const ultimo = new Map<string, { id: string; em: string }>();
      for (const m of mapas) {
        if (!m.aluno_id) continue;
        const atual = ultimo.get(m.aluno_id);
        if (!atual || m.respondido_em > atual.em) ultimo.set(m.aluno_id, { id: m.id, em: m.respondido_em });
      }
      const mapaIds = [...ultimo.values()].map((m) => m.id);
      const [respostas, checks, nomes] = await Promise.all([
        respostasDosMapas(mapaIds),
        porLotes(mapaIds, (lote) => supabase.from("mapa_check_rota").select("mapa_id, desfecho, created_at").in("mapa_id", lote)),
        perfisDosUsuarios(alunos.filter((a) => ultimo.has(a.id)).map((a) => a.user_id)),
      ]);
      const desfecho = new Map<string, { d: string; em: string }>();
      for (const c of checks) {
        const atual = desfecho.get(c.mapa_id);
        if (!atual || c.created_at > atual.em) desfecho.set(c.mapa_id, { d: c.desfecho, em: c.created_at });
      }
      const lista: MapaDoAluno[] = [];
      for (const a of alunos) {
        const m = ultimo.get(a.id);
        const r = m ? respostas.get(m.id) : undefined;
        if (!m || !r) continue;
        const d = desfecho.get(m.id)?.d;
        lista.push({
          alunoId: a.id,
          nome: nomes.get(a.user_id)?.full_name ?? "Aluno",
          respondidoEm: m.em.slice(0, 10),
          respostas: r,
          ultimoDesfecho: d === "ajuste" || d === "segue" || d === "indicacao" ? d : null,
        });
      }
      return { base: baseDoMapa(lista, hojeBrasilia()), ativos: alunos.length };
    },
  });

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold">Base pelo Mapa</h1>
        <p className="text-sm text-muted-foreground">Os perfis, os pilares e as dores de quem respondeu o Mapa ARKE, e as listas para agir.</p>
      </header>
      {consulta.error ? (
        <ErroAoCarregar oQue="a base pelo Mapa" onTentarDeNovo={() => void consulta.refetch()} tentando={consulta.isFetching} />
      ) : consulta.isLoading || !consulta.data ? (
        <div role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Carregando…
        </div>
      ) : consulta.data.base.mapeados === 0 ? (
        <p className="text-sm text-muted-foreground">
          Nenhum aluno com Mapa ainda. O Mapa chega pelo link público, pelo app do aluno ou pelo dia de avaliação.
        </p>
      ) : (
        <Conteudo {...consulta.data} />
      )}
    </div>
  );
}

function Barra({ rotulo, total, de }: { rotulo: string; total: number; de: number }) {
  const pct = de ? Math.round((total / de) * 100) : 0;
  return (
    <li className="space-y-1">
      <div className="flex justify-between text-sm">
        <span>{rotulo}</span>
        <span className="tabular-nums text-muted-foreground">
          {total} · {pct}%
        </span>
      </div>
      <div className="h-2 rounded-full bg-muted">
        <div className="h-2 rounded-full bg-primary" style={{ width: `${pct}%` }} />
      </div>
    </li>
  );
}

type ChaveLista = "indicam" | "ajuste" | "novo_mapa";

function Lista({
  titulo,
  vazio,
  itens,
  lista,
}: {
  titulo: string;
  vazio: string;
  itens: { alunoId: string; nome: string; extra?: string }[];
  lista: ChaveLista;
}) {
  const { organization } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  // A lista vira itens da Ronda de hoje; quem já está nela hoje, na mesma fase, não repete.
  const levar = useMutation({
    mutationFn: async (ids: string[]) => {
      const { data, error } = await supabase.rpc("levar_base_mapa_a_ronda", {
        _organization_id: organization!.id,
        _lista: lista,
        _alunos: ids,
      });
      if (error) throw error;
      return data ?? 0;
    },
    onSuccess: (n) => {
      invalidarRonda(queryClient);
      toast({ title: n ? `${n} ${n === 1 ? "aluno entrou" : "alunos entraram"} na Ronda de hoje` : "Todos já estavam na Ronda de hoje" });
    },
    onError: (e: Error) => toast({ title: "Não foi possível levar à Ronda", description: e.message, variant: "destructive" }),
  });
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
        <CardTitle className="text-base">
          {titulo} <span className="text-sm font-normal text-muted-foreground">({itens.length})</span>
        </CardTitle>
        {itens.length > 0 && (
          <Button size="sm" variant="outline" disabled={levar.isPending} onClick={() => levar.mutate(itens.slice(0, 500).map((i) => i.alunoId))}>
            {levar.isPending ? "Levando…" : "Levar à Ronda"}
          </Button>
        )}
      </CardHeader>
      <CardContent>
        {itens.length === 0 ? (
          <p className="text-sm text-muted-foreground">{vazio}</p>
        ) : (
          <ul className="space-y-1 text-sm">
            {itens.map((i) => (
              <li key={i.alunoId} className="flex justify-between gap-2">
                <Link to={`/admin/alunos/${i.alunoId}`} className="hover:underline">
                  {i.nome}
                </Link>
                {i.extra && <span className="text-xs text-muted-foreground">{i.extra}</span>}
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

function Conteudo({ base, ativos }: Dados) {
  return (
    <>
      <p className="text-sm">
        <span className="font-semibold">{base.mapeados}</span> de {ativos} alunos com Mapa ({ativos ? Math.round((base.mapeados / ativos) * 100) : 0}%).
      </p>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Perfil principal</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-3">
              {base.perfis.map((p) => (
                <Barra key={p.perfil} rotulo={TEXTO_PERFIL[p.perfil].nome} total={p.total} de={base.mapeados} />
              ))}
            </ul>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Dores por região</CardTitle>
          </CardHeader>
          <CardContent>
            {base.dores.length === 0 ? (
              <p className="text-sm text-muted-foreground">Ninguém relatou dor no Mapa.</p>
            ) : (
              <ul className="space-y-3">
                {base.dores.map((d) => (
                  <Barra key={d.regiao} rotulo={d.regiao} total={d.total} de={base.mapeados} />
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Os 8 pilares por faixa</CardTitle>
          <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
            {FAIXAS.map((f) => (
              <span key={f} className="flex items-center gap-1">
                <span className={`inline-block h-2.5 w-2.5 rounded-sm ${COR_FAIXA[f]}`} aria-hidden /> {ROTULO_FAIXA[f]}
              </span>
            ))}
          </div>
        </CardHeader>
        <CardContent>
          <ul className="space-y-3">
            {base.pilares.map((p) => {
              const soma = FAIXAS.reduce((s, f) => s + p.faixas[f], 0);
              const resumo = FAIXAS.map((f) => `${ROTULO_FAIXA[f]}: ${p.faixas[f]}`).join(", ");
              return (
                <li key={p.pilar} className="space-y-1">
                  <div className="flex justify-between text-sm">
                    <span>{ROTULO_PILAR[p.pilar]}</span>
                    <span className="text-xs text-muted-foreground">{soma} com dado</span>
                  </div>
                  <div className="flex h-3 overflow-hidden rounded-full bg-muted" role="img" aria-label={`${ROTULO_PILAR[p.pilar]}: ${resumo}`}>
                    {FAIXAS.map((f) =>
                      p.faixas[f] ? <div key={f} className={COR_FAIXA[f]} style={{ width: `${(p.faixas[f] / soma) * 100}%` }} title={`${ROTULO_FAIXA[f]}: ${p.faixas[f]}`} /> : null,
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </CardContent>
      </Card>
      <div className="grid gap-4 lg:grid-cols-3">
        <Lista titulo="Tendem a indicar" vazio="Ninguém com indicação no último Check de Rota." itens={base.listas.indicam} lista="indicam" />
        <Lista titulo="Pedem ajuste" vazio="Ninguém com plano de ajuste no último Check de Rota." itens={base.listas.pedemAjuste} lista="ajuste" />
        <Lista
          titulo={`Mapa com mais de ${DIAS_NOVO_MAPA} dias`}
          vazio="Todos os Mapas estão em dia."
          itens={base.listas.refazerMapa.map((r) => ({ ...r, extra: `${r.dias} dias` }))}
          lista="novo_mapa"
        />
      </div>
    </>
  );
}
