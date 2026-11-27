import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export type Responsavel = { user_id: string; nome: string };

/**
 * Quem pode cuidar de um lead: o Sócio e quem tem o nível Comercial ativo
 * (`responsaveis_comerciais()`, só id e nome). Para o filtro e o formulário do
 * Pipeline e da Ronda da ArkeFit.
 */
export function useResponsaveis(ligado = true) {
  return useQuery({
    queryKey: ["responsaveis-comerciais"],
    enabled: ligado,
    staleTime: 5 * 60_000,
    queryFn: async (): Promise<Responsavel[]> => {
      const { data, error } = await supabase.rpc("responsaveis_comerciais");
      if (error) throw error;
      return data ?? [];
    },
  });
}
