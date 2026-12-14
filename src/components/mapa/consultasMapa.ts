import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { porLotes } from "@/lib/paginar";
import { doresDoMapa, type Respostas } from "@/lib/mapa/calculo";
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
 * O Mapa que a própria pessoa fez como lead (pelo link ou no balcão), dos
 * últimos 90 dias, achado pelo e-mail confirmado da conta (20261509010000).
 * Serve só para começar o Mapa do app com as respostas que ela já deu.
 */
export function useMeuMapaDeLead(ligado: boolean) {
  return useQuery({
    queryKey: ["meu-mapa-de-lead"],
    enabled: ligado,
    queryFn: async (): Promise<Respostas | null> => {
      const { data, error } = await supabase.rpc("respostas_do_meu_mapa_de_lead");
      if (error) throw error;
      return (data?.[0]?.respostas as Respostas | undefined) ?? null;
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

/**
 * As dores e restrições do último Mapa do aluno, em texto, para o "Lesões /
 * Restrições" da prescrição de quem entrou pelo Mapa (sem anamnese de texto).
 * O RLS de `mapa_respostas` decide quem lê: quem atende a saúde na academia e,
 * no aluno do Método, só o mentor. Para os outros, vem nulo.
 */
export async function doresDoUltimoMapa(alunoId: string): Promise<string | null> {
  const { data: mapa, error } = await supabase
    .from("mapas")
    .select("id")
    .eq("aluno_id", alunoId)
    .order("respondido_em", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  if (!mapa) return null;
  const { data, error: erroRespostas } = await supabase.from("mapa_respostas").select("respostas").eq("mapa_id", mapa.id).maybeSingle();
  if (erroRespostas) throw erroRespostas;
  return data?.respostas ? doresDoMapa(data.respostas as Respostas) : null;
}

/**
 * As respostas de vários Mapas de uma vez, por id (a Carteira do professor).
 * Só para quem atende a saúde: a recepção receberia vazio pelo RLS.
 */
export async function respostasDosMapas(mapaIds: string[]): Promise<Map<string, Respostas>> {
  const linhas = await porLotes(mapaIds, (lote) => supabase.from("mapa_respostas").select("mapa_id, respostas").in("mapa_id", lote));
  return new Map(linhas.map((r) => [r.mapa_id, r.respostas as Respostas]));
}
