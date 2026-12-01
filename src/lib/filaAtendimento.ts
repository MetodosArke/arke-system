import type { Enums, Tables } from "@/integrations/supabase/types";
import { dataBrasilia, semanaBrasilia } from "@/lib/dataBrasilia";

type Tipo = Enums<"tarefa_tipo">;
type Tarefa = Pick<Tables<"tarefas">, "tipo" | "prioridade" | "status" | "responsavel_id" | "sla_prazo" | "aluno_id">;

/**
 * As categorias da Fila de Atendimento, pelo tipo da tarefa. O mapa é
 * exaustivo: tipo novo no enum quebra o tipo daqui e pede uma categoria.
 * "Saúde" segue `tarefa_de_saude()` (dor e anamnese); a recepção não recebe
 * essas tarefas pelo RLS, então a aba nem aparece para ela.
 */
export const CATEGORIAS_FILA = {
  cobranca: "Cobrança",
  inercia: "Falta e inércia",
  risco: "Risco e engajamento",
  saude: "Saúde",
  atestado: "Atestado",
  equipamento: "Equipamento",
  atendimento: "Atendimento",
  outro: "Outros",
} as const;

export type CategoriaFila = keyof typeof CATEGORIAS_FILA;

export const CATEGORIA_DO_TIPO: Record<Tipo, CategoriaFila> = {
  cobranca: "cobranca",
  inercia: "inercia",
  ciclo_travado: "inercia",
  ativacao: "inercia",
  engajamento_baixo: "risco",
  avaliacao_baixa: "risco",
  ajuste_plano: "risco",
  barreira: "risco",
  dor: "saude",
  anamnese: "saude",
  atestado: "atestado",
  equipamento: "equipamento",
  acolhimento_elite: "atendimento",
  instrucao_presencial: "atendimento",
  ajuste: "atendimento",
  outro: "outro",
};

export type FiltroPrazo = "todos" | "vencida" | "hoje" | "semana";
/** "eu", "ninguem" (sem responsável) ou o id de quem assumiu. */
export type FiltroResponsavel = "todos" | "eu" | "ninguem" | string;

export interface FiltrosFila {
  categoria: CategoriaFila | "todas";
  responsavel: FiltroResponsavel;
  prazo: FiltroPrazo;
  prioridade: Tarefa["prioridade"] | "todas";
  status: Tarefa["status"] | "todas";
  busca: string;
}

export const FILTROS_PADRAO: FiltrosFila = {
  categoria: "todas",
  responsavel: "todos",
  prazo: "todos",
  prioridade: "todas",
  status: "todas",
  busca: "",
};

const semAcento = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** O prazo da tarefa cai no filtro? Compara a data de Brasília como texto. */
export function noPrazo(slaPrazo: string, prazo: FiltroPrazo, agora: Date = new Date()): boolean {
  if (prazo === "todos") return true;
  const momento = new Date(slaPrazo);
  if (prazo === "vencida") return momento.getTime() < agora.getTime();
  const dia = dataBrasilia(momento);
  if (prazo === "hoje") return dia === dataBrasilia(agora);
  const { inicio, fim } = semanaBrasilia(agora);
  return dia >= inicio && dia <= fim;
}

/** Aplica os filtros, menos a categoria (para a contagem de cada aba). */
export function filtrarSemCategoria<T extends Tarefa>(
  tarefas: T[],
  f: FiltrosFila,
  ctx: { userId?: string; nomeDoAluno: (alunoId: string) => string | undefined; agora?: Date },
): T[] {
  const busca = semAcento(f.busca.trim());
  return tarefas.filter((t) => {
    if (f.prioridade !== "todas" && t.prioridade !== f.prioridade) return false;
    if (f.status !== "todas" && t.status !== f.status) return false;
    if (f.responsavel === "eu" && t.responsavel_id !== ctx.userId) return false;
    if (f.responsavel === "ninguem" && t.responsavel_id !== null) return false;
    if (!["todos", "eu", "ninguem"].includes(f.responsavel) && t.responsavel_id !== f.responsavel) return false;
    if (!noPrazo(t.sla_prazo, f.prazo, ctx.agora)) return false;
    if (busca) {
      const nome = t.aluno_id ? ctx.nomeDoAluno(t.aluno_id) : undefined;
      if (!nome || !semAcento(nome).includes(busca)) return false;
    }
    return true;
  });
}

/** Quantas tarefas em cada categoria. */
export function contarPorCategoria(tarefas: Pick<Tarefa, "tipo">[]): Record<CategoriaFila, number> {
  const contagem = Object.fromEntries(Object.keys(CATEGORIAS_FILA).map((c) => [c, 0])) as Record<CategoriaFila, number>;
  for (const t of tarefas) contagem[CATEGORIA_DO_TIPO[t.tipo]]++;
  return contagem;
}
