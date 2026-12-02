import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/**
 * O interruptor da estimativa da composição corporal por foto
 * (`plataforma_config.estimativa_corporal_visivel`): ligado, a pessoa vê a
 * estimativa; desligado, só a equipe da ArkeFit, para calibrar. Erro na
 * leitura conta como desligado: na dúvida, a pessoa não vê.
 */
export function useEstimativaVisivel() {
  return useQuery({
    queryKey: ["estimativa-corporal-visivel"],
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("estimativa_corporal_visivel");
      return !error && data === true;
    },
  });
}
