import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { OrganizacaoPerfil } from "@/components/superadmin/OrganizacaoPerfilSheet";

export type Tenant = OrganizacaoPerfil & {
  /** Demonstração ou teste: fora dos números da plataforma. */
  ficticia?: boolean;
};

/** As academias da carteira, com o que a ficha mostra: a Visão Geral e o Financeiro leem a mesma lista. */
export function useAcademiasDaCarteira() {
  return useQuery({
    queryKey: ["superadmin-tenants"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_superadmin_tenants");
      if (error) throw error;
      return (data ?? []) as Tenant[];
    },
  });
}
