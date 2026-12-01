import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

/**
 * As leituras do painel da academia parceira (Módulo Parceiro, 01/12/2026).
 * Tudo sai das funções `security definer` que conferem o vínculo da gestão
 * com a parceira e devolvem só nome, datas, etapa e valores: a parceira não
 * lê `leads_comerciais`, `mapas` nem `leituras_posturais`
 * (`parceiraSemSaude.guarda.test.ts`). A organização vai fixa no pedido.
 */
export function useIndicadosDaParceira() {
  const { organization } = useAuth();
  return useQuery({
    queryKey: ["parceira-indicados", organization?.id],
    enabled: !!organization?.id,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("indicados_da_parceira", { _organization_id: organization!.id });
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useDiasDaParceira() {
  const { organization } = useAuth();
  return useQuery({
    queryKey: ["parceira-dias", organization?.id],
    enabled: !!organization?.id,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("dias_da_parceira", { _organization_id: organization!.id });
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useGanhosDaParceira() {
  const { organization } = useAuth();
  return useQuery({
    queryKey: ["parceira-ganhos", organization?.id],
    enabled: !!organization?.id,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("ganhos_da_parceira", { _organization_id: organization!.id });
      if (error) throw error;
      return data ?? [];
    },
  });
}
