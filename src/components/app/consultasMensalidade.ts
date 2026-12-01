import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { hojeBrasilia } from "@/lib/dataBrasilia";
import { PERIODICIDADES, type MensalidadeConfirmada, type Periodicidade } from "@/lib/cicloPago";

/**
 * As consultas da mensalidade da academia no app do aluno, uma chave por
 * consulta (chavesDeCache.guarda). A home e o portão do acolhimento leem a
 * mesma mensalidade em aberto: é ela que vem antes de qualquer questionário
 * (decisão de 01/12/2026).
 */

/**
 * A mensalidade vencida e em aberto, a mais antiga, ou null. Mesma dívida do
 * bloqueio: só pendente ou atrasado, vencida antes de hoje.
 */
export function useMensalidadeEmAberto(alunoId: string | null | undefined) {
  return useQuery({
    queryKey: ["aluno-mensalidade-em-aberto", alunoId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("mensalidades")
        .select("vencimento, invoice_url")
        .eq("aluno_id", alunoId!)
        .in("status", ["pendente", "atrasado"])
        .lt("vencimento", hojeBrasilia())
        .order("vencimento", { ascending: true })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data ? { vencimento: data.vencimento, faturaUrl: data.invoice_url } : null;
    },
    enabled: !!alunoId,
  });
}

/**
 * As mensalidades confirmadas, com o período do plano de cada uma, para o fim
 * do último ciclo pago (src/lib/cicloPago.ts). As 240 mais recentes bastam:
 * vinte anos de mensal, e a volta que importa é a mais recente.
 */
export function useMensalidadesConfirmadas(alunoId: string | null | undefined) {
  return useQuery({
    queryKey: ["aluno-mensalidades-confirmadas", alunoId],
    queryFn: async (): Promise<MensalidadeConfirmada[]> => {
      const { data, error } = await supabase
        .from("mensalidades")
        .select("vencimento, aluno_matriculas_academia(planos_academia(periodicidade))")
        .eq("aluno_id", alunoId!)
        .eq("status", "confirmado")
        .order("vencimento", { ascending: false })
        .limit(240);
      if (error) throw error;
      return (data ?? []).map((m) => {
        const p = (m.aluno_matriculas_academia as { planos_academia: { periodicidade: string } | null } | null)?.planos_academia
          ?.periodicidade;
        return {
          vencimento: m.vencimento,
          periodicidade: (PERIODICIDADES as readonly string[]).includes(p ?? "") ? (p as Periodicidade) : null,
        };
      });
    },
    enabled: !!alunoId,
  });
}
