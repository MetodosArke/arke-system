import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { diaBrasilia, hojeBrasilia } from "@/lib/dataBrasilia";
import { todasAsLinhas } from "@/lib/paginar";
import type { NumerosRondaAcademia } from "@/lib/rondaDiaria";

/**
 * As consultas que a Ronda e o Funil dividem (01/12/2026). As chaves começam
 * por "ronda-", para `invalidarRonda` recarregar tudo depois de um contato.
 */

/**
 * `leads.etapa_desde` nasce na migration 20261484010000. Até ela subir, a
 * leitura com a coluna falha, e a tela lê sem ela (os dias na etapa contam do
 * `updated_at`, que é de onde a migration preenche os atuais).
 * ponytail: tirar o caminho sem a coluna depois que a migration estiver no ar.
 */
export async function lerComEtapaDesde<T>(ler: (comEtapaDesde: boolean) => Promise<T>): Promise<T> {
  try {
    return await ler(true);
  } catch (e) {
    if (e instanceof Error && e.message.includes("etapa_desde")) return ler(false);
    throw e;
  }
}

/** O último contato registrado de cada interessado da academia, para a temperatura. */
export function useUltimosContatosDosLeads(organizationId: string | null) {
  return useQuery({
    queryKey: ["ronda-ultimo-contato-dos-leads", organizationId],
    enabled: !!organizationId,
    queryFn: async () => {
      const linhas = await todasAsLinhas((de, ate) =>
        supabase
          .from("ronda_contatos")
          .select("lead_id, created_at")
          .eq("organization_id", organizationId!)
          .not("lead_id", "is", null)
          .order("created_at", { ascending: false })
          .order("id")
          .range(de, ate),
      );
      const ultimo = new Map<string, string>();
      for (const l of linhas) if (l.lead_id && !ultimo.has(l.lead_id)) ultimo.set(l.lead_id, l.created_at);
      return ultimo;
    },
  });
}

/** Os números dos últimos `dias` dias, até hoje (`numeros_ronda_academia`, com o RLS de quem pede). */
export function useNumerosRonda(organizationId: string | null, dias: 7 | 30) {
  const fim = hojeBrasilia();
  const inicio = diaBrasilia(-(dias - 1));
  return {
    inicio,
    fim,
    ...useQuery({
      queryKey: ["ronda-numeros", organizationId, inicio, fim],
      enabled: !!organizationId,
      queryFn: async (): Promise<NumerosRondaAcademia> => {
        const { data, error } = await supabase.rpc("numeros_ronda_academia", { _organization_id: organizationId!, _inicio: inicio, _fim: fim });
        if (error) throw error;
        return data as unknown as NumerosRondaAcademia;
      },
    }),
  };
}
