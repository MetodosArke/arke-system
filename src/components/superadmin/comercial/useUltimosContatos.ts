import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/**
 * O último contato registrado de cada lead (`ultimos_contatos_leads()`, que
 * segue o RLS de `contatos_comerciais`), para a temperatura no Pipeline e na
 * Ronda da ArkeFit. Um gancho só para as duas telas: a mesma chave, a mesma consulta.
 */
export function useUltimosContatos(ligado = true) {
  return useQuery({
    queryKey: ["crm-ultimos-contatos"],
    enabled: ligado,
    queryFn: async (): Promise<Map<string, string>> => {
      const { data, error } = await supabase.rpc("ultimos_contatos_leads");
      if (error) throw error;
      return new Map((data ?? []).map((c) => [c.lead_id, c.ultimo]));
    },
  });
}
