import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Respostas } from "@/lib/mapa/calculo";
import type { Tamanho } from "@/lib/mapa/conteudo";

/**
 * As consultas do Mapa ARKE, uma chave por consulta. A ficha (`mapas`) não tem
 * resposta de saúde e a academia inteira lê; as respostas (`mapa_respostas`),
 * só quem atende a saúde e o próprio aluno: para os outros, o RLS devolve
 * vazio, e a tela nem pede (mapaSemSaude.guarda).
 */
export const COLUNAS_MAPA = "id, aluno_id, lead_id, tamanho, origem, respondido_em, caminho, primeira_conquista, primeiro_check";

export type MapaLinha = {
  id: string;
  aluno_id: string | null;
  lead_id: string | null;
  tamanho: string;
  origem: string;
  respondido_em: string;
  caminho: string | null;
  primeira_conquista: number | null;
  primeiro_check: number;
};

export function useMapasDoAluno(alunoId: string | null | undefined) {
  return useQuery({
    queryKey: ["mapas-do-aluno", alunoId],
    enabled: !!alunoId,
    queryFn: async (): Promise<MapaLinha[]> => {
      const { data, error } = await supabase
        .from("mapas")
        .select(COLUNAS_MAPA)
        .eq("aluno_id", alunoId!)
        .order("respondido_em", { ascending: false })
        .limit(10);
      if (error) throw error;
      return (data ?? []) as MapaLinha[];
    },
  });
}

/** O tamanho do Mapa que a academia escolheu (Padrão, salvo outra escolha). */
export function useTamanhoDoMapaDaAcademia(organizationId: string | null | undefined) {
  return useQuery({
    queryKey: ["mapa-tamanho-academia", organizationId],
    enabled: !!organizationId,
    queryFn: async (): Promise<Tamanho> => {
      const { data, error } = await supabase.from("organizations").select("mapa_tamanho").eq("id", organizationId!).maybeSingle();
      if (error) throw error;
      return ((data?.mapa_tamanho as Tamanho | undefined) ?? "padrao") as Tamanho;
    },
  });
}

export function useRespostasDoMapa(mapaId: string | null | undefined, ligado = true) {
  return useQuery({
    queryKey: ["mapa-respostas", mapaId],
    enabled: !!mapaId && ligado,
    queryFn: async (): Promise<Respostas | null> => {
      const { data, error } = await supabase.from("mapa_respostas").select("respostas").eq("mapa_id", mapaId!).maybeSingle();
      if (error) throw error;
      return (data?.respostas as Respostas | undefined) ?? null;
    },
  });
}

/**
 * O Mapa do lead da pessoa física (o link do Método direto), para a ficha do
 * Pipeline da Visão Master: o RLS abre só à área Comercial (20261478).
 */
export function useMapaDoLeadComercial(leadComercialId: string | null | undefined) {
  return useQuery({
    queryKey: ["mapa-do-lead-comercial", leadComercialId],
    enabled: !!leadComercialId,
    queryFn: async (): Promise<MapaLinha | null> => {
      const { data, error } = await supabase
        .from("mapas")
        .select(COLUNAS_MAPA)
        .eq("lead_comercial_id", leadComercialId!)
        .order("respondido_em", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return (data as MapaLinha | null) ?? null;
    },
  });
}
