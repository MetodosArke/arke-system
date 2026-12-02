import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { ConsultaDoAluno } from "@/lib/agendaMetodo";

/**
 * As consultas da jornada do próprio aluno (consultas_metodo, pelo RLS: o
 * aluno lê as dele) e as pré-consultas que ele já preparou. A home decide
 * com elas o próximo marco e a Próxima Ação do D-3.
 */
export function useConsultasDoAluno(alunoId: string | null | undefined, ligado = true) {
  return useQuery({
    queryKey: ["consultas-metodo-aluno", alunoId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("consultas_metodo")
        .select("id, tipo, status, data_prevista, marcada_para, link_chamada")
        .eq("aluno_id", alunoId!)
        .neq("status", "cancelada")
        .order("data_prevista", { ascending: false })
        .limit(30);
      if (error) throw error;
      return (data ?? []) as ConsultaDoAluno[];
    },
    enabled: !!alunoId && ligado,
  });
}

export type PreconsultaDoAluno = {
  id: string;
  consulta_id: string;
  peso_kg: number | null;
  cintura_cm: number | null;
  leitura_postural_id: string | null;
  como_esta: string | null;
  conquistas: string | null;
  dificuldades: string | null;
  energia: number | null;
  sono: number | null;
};

/** A pré-consulta de uma consulta, ou null. */
export function usePreconsultaDoAluno(consultaId: string | null | undefined) {
  return useQuery({
    queryKey: ["preconsulta-aluno", consultaId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("preconsultas_metodo")
        .select("id, consulta_id, peso_kg, cintura_cm, leitura_postural_id, como_esta, conquistas, dificuldades, energia, sono")
        .eq("consulta_id", consultaId!)
        .maybeSingle();
      if (error) throw error;
      return (data ?? null) as PreconsultaDoAluno | null;
    },
    enabled: !!consultaId,
  });
}

/** Preenchida: a pergunta do plano, a energia e o sono (a mesma regra de `preconsulta_preenchida()`). */
export function preconsultaPreenchida(p: PreconsultaDoAluno | null | undefined): boolean {
  return !!p && !!p.como_esta && p.energia != null && p.sono != null;
}
