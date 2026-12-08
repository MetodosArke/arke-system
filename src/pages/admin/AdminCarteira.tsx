import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ErroAoCarregar } from "@/components/ErroAoCarregar";
import { useProfessoresDaAcademia } from "@/components/admin/ProfessorReferencia";
import { ehGestao } from "@/lib/acessoPainel";
import { dataBrasilia } from "@/lib/dataBrasilia";
import { porLotes, todasAsLinhas } from "@/lib/paginar";
import { perfisDosUsuarios } from "@/lib/perfis";
import { ordenarCarteira, type AlunoDaCarteira, type ChaveSinal } from "@/lib/carteiraProfessor";
import { calcularMapa } from "@/lib/mapa/calculo";
import { respostasDosMapas } from "@/components/mapa/consultasMapa";
import { TEXTO_PERFIL, type Perfil } from "@/lib/mapa/conteudo";

const TOM: Record<ChaveSinal, "destructive" | "secondary" | "outline"> = {
  dor: "destructive",
  sem_treino: "destructive",
  ficha_vencida: "destructive",
  ficha_antiga: "secondary",
  sem_treinar: "secondary",
  check_rota: "secondary",
  atrasada: "outline",
};

type Dados = { alunos: AlunoDaCarteira[]; perfis: Map<string, Perfil[]> };

/**
 * A Carteira do professor: os alunos de referência dele, quem mais pede
 * atenção primeiro, com o perfil do Mapa e o jeito de atender. O professor vê
 * a dele; a gestão escolhe o professor. O aluno do Método fica de fora: o
 * treino dele é do mentor. Tudo pelo RLS de quem pede, sem função nova.
 */
export default function AdminCarteira() {
  const { organization, user, organizationRole, hasRole } = useAuth();
  const gestao = ehGestao({
    papel: organizationRole,
    adminArke: hasRole("admin_arke"),
    tipoOrganizacao: organization?.tipo,
    especialidade: organization?.especialidadeProfissional,
  });
  const professores = useProfessoresDaAcademia(gestao ? (organization?.id ?? null) : null);
  const [escolhido, setEscolhido] = useState<string | null>(null);
  const professorId = gestao ? (escolhido ?? professores.data?.[0]?.id ?? null) : (user?.id ?? null);

  const consulta = useQuery({
    queryKey: ["carteira-professor", organization?.id, professorId],
    enabled: !!organization?.id && !!professorId,
    queryFn: async (): Promise<Dados> => {
      const alunos = await todasAsLinhas((de, ate) =>
        supabase
          .from("alunos")
          .select("id, user_id")
          .eq("organization_id", organization!.id)
          .eq("professor_referencia_id", professorId!)
          .is("anonimizado_em", null)
          .or("metodo_arke_status.is.null,metodo_arke_status.neq.ativo")
          .order("id")
          .range(de, ate),
      );
      const ids = alunos.map((a) => a.id);
      if (ids.length === 0) return { alunos: [], perfis: new Map() };
      const desde = dataBrasilia(new Date(Date.now() - 60 * 86_400_000));
      const [nomes, treinos, registros, tarefas, mapas] = await Promise.all([
        perfisDosUsuarios(alunos.map((a) => a.user_id)),
        porLotes(ids, (lote) =>
          supabase.from("treinos").select("aluno_id, validade_inicio, validade_fim, created_at").eq("status", "ativo").in("aluno_id", lote),
        ),
        porLotes(ids, (lote) =>
          supabase.from("registro_treino").select("aluno_id, data").eq("concluido", true).gte("data", desde).in("aluno_id", lote),
        ),
        porLotes(ids, (lote) =>
          supabase.from("tarefas").select("aluno_id, tipo, sla_prazo").in("status", ["aberta", "em_andamento"]).in("aluno_id", lote),
        ),
        porLotes(ids, (lote) => supabase.from("mapas").select("id, aluno_id, respondido_em").in("aluno_id", lote)),
      ]);
      // O Mapa mais recente de cada aluno, e as respostas dele para o perfil.
      const ultimoMapa = new Map<string, { id: string; em: string }>();
      for (const m of mapas) {
        if (!m.aluno_id) continue;
        const atual = ultimoMapa.get(m.aluno_id);
        if (!atual || m.respondido_em > atual.em) ultimoMapa.set(m.aluno_id, { id: m.id, em: m.respondido_em });
      }
      const porMapa = await respostasDosMapas([...ultimoMapa.values()].map((m) => m.id));
      const perfis = new Map<string, Perfil[]>();
      for (const [alunoId, m] of ultimoMapa) {
        const r = porMapa.get(m.id);
        if (r) perfis.set(alunoId, calcularMapa(r).perfis);
      }
      return {
        perfis,
        alunos: alunos.map((a) => {
          const t = treinos.find((x) => x.aluno_id === a.id);
          const ultimo = registros.filter((x) => x.aluno_id === a.id).reduce<string | null>((max, x) => (!max || x.data > max ? x.data : max), null);
          return {
            id: a.id,
            nome: nomes.get(a.user_id)?.full_name ?? "Aluno",
            treino: t ? { desde: (t.validade_inicio ?? t.created_at).slice(0, 10), ate: t.validade_fim?.slice(0, 10) ?? null } : null,
            ultimoTreino: ultimo,
            tarefas: tarefas.filter((x) => x.aluno_id === a.id).map((x) => ({ tipo: x.tipo, sla_prazo: x.sla_prazo })),
          };
        }),
      };
    },
  });

  const linhas = useMemo(() => (consulta.data ? ordenarCarteira(consulta.data.alunos) : []), [consulta.data]);
  const pedemAtencao = linhas.filter((l) => l.peso > 0).length;

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold">Minha Carteira</h1>
          <p className="text-sm text-muted-foreground">
            Os alunos de referência, quem mais precisa de atenção primeiro, com o perfil do Mapa e o jeito de atender.
          </p>
        </div>
        {gestao && (
          <Select value={professorId ?? undefined} onValueChange={setEscolhido}>
            <SelectTrigger className="sm:w-64" aria-label="Professor">
              <SelectValue placeholder="Escolha o professor" />
            </SelectTrigger>
            <SelectContent>
              {(professores.data ?? []).map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  {p.nome}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </header>

      {gestao && professores.error ? (
        <ErroAoCarregar oQue="os professores" onTentarDeNovo={() => void professores.refetch()} />
      ) : gestao && professores.data?.length === 0 ? (
        <p className="text-sm text-muted-foreground">A academia ainda não tem professor ativo na equipe.</p>
      ) : consulta.error ? (
        <ErroAoCarregar oQue="a carteira" onTentarDeNovo={() => void consulta.refetch()} tentando={consulta.isFetching} />
      ) : consulta.isLoading || (gestao && professores.isLoading) ? (
        <div role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Carregando a carteira…
        </div>
      ) : linhas.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Nenhum aluno de referência ainda. A gestão e a recepção definem o professor de referência na ficha do aluno.
        </p>
      ) : (
        <>
          <p className="text-sm">
            <span className="font-semibold">{pedemAtencao}</span> de {linhas.length} {linhas.length === 1 ? "aluno pede" : "alunos pedem"} atenção.
          </p>
          <ul className="space-y-2">
            {linhas.map((l) => {
              const perfis = consulta.data?.perfis.get(l.id);
              const principal = perfis?.[0];
              return (
                <li key={l.id}>
                  <Card>
                    <CardContent className="space-y-2 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <Link to={`/admin/alunos/${l.id}`} className="font-semibold hover:underline">
                          {l.nome}
                        </Link>
                        <span className="text-xs text-muted-foreground">
                          {perfis ? perfis.map((p) => TEXTO_PERFIL[p].nome).join(" · ") || "Mapa sem perfil" : "Sem Mapa"}
                        </span>
                      </div>
                      {l.sinais.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5">
                          {l.sinais.map((s) => (
                            <Badge key={s.chave} variant={TOM[s.chave]}>
                              {s.rotulo}
                            </Badge>
                          ))}
                        </div>
                      ) : (
                        <p className="text-xs text-success">Em dia</p>
                      )}
                      {principal && l.peso > 0 && (
                        <p className="text-xs text-muted-foreground">
                          <span className="font-medium text-foreground">Como atender:</span> {TEXTO_PERFIL[principal].acolher}
                        </p>
                      )}
                    </CardContent>
                  </Card>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}
