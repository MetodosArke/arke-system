import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { todasAsLinhas } from "@/lib/paginar";
import { dataBrasilia, hojeBrasilia } from "@/lib/dataBrasilia";
import { academiasDoFinanceiro, type Repasse, type SituacaoFinanceira } from "@/lib/financeiroArkefit";

/**
 * As consultas que mais de uma parte do Financeiro lê (a situação do dia e a
 * seção de cada assunto). Quem decide o que volta é o RLS e as RPCs.
 */

/** A raiz das chaves: mudou uma cobrança ou um repasse, relê tudo daqui. */
export const CHAVE_FINANCEIRO = "financeiro-arkefit";

/** As pendências da conciliação já fechadas. As abertas vêm em `situacao_financeira()`. */
export function usePendenciasResolvidas(ligada: boolean) {
  return useQuery({
    queryKey: ["financeiro-razao-pendencias"],
    enabled: ligada,
    queryFn: () =>
      todasAsLinhas((de, ate) =>
        supabase
          .from("razao_pendencias")
          .select("id, tipo, referencia, centavos, motivo, prazo, acao, responsavel, desfecho, desfecho_texto, fechada_em, organization_id")
          .not("fechada_em", "is", null)
          .order("prazo", { ascending: false })
          .order("id")
          .range(de, ate),
      ),
  });
}

export function useAcademiasDoFinanceiro() {
  return useQuery({
    queryKey: [CHAVE_FINANCEIRO, "academias"],
    queryFn: async () => {
      const [organizacoes, cobrancas, precos] = await Promise.all([
        todasAsLinhas((de, ate) =>
          supabase
            .from("organizations")
            .select(
              "id, nome, ficticia, status, plano_b2b, parceira, metodo_direto, valor_mensal_b2b, repasse_tipo, repasse_valor, cobranca_conta_academia",
            )
            .order("id")
            .range(de, ate),
        ),
        todasAsLinhas((de, ate) =>
          supabase
            .from("cobrancas_b2b")
            .select("id, organization_id, valor, descricao, status, vencimento, created_at")
            .in("status", ["pendente", "atrasado", "confirmado"])
            .order("id")
            .range(de, ate),
        ),
        supabase.from("planos_b2b_precos").select("plano, valor_mensal"),
      ]);
      if (precos.error) throw precos.error;
      return academiasDoFinanceiro(
        organizacoes,
        Object.fromEntries((precos.data ?? []).map((p) => [p.plano, p.valor_mensal])),
        // Sem vencimento, vale o dia em que nasceu, como no bloqueio do banco.
        cobrancas.map((c) => ({ ...c, vencimento: c.vencimento ?? dataBrasilia(new Date(c.created_at)) })),
        hojeBrasilia(),
      );
    },
  });
}

/** Só o Sócio: a seção nem aparece para os outros, e a RPC recusa. */
export function useRepassesDasParceiras() {
  return useQuery({
    queryKey: ["vm-repasses-parceira"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("repasses_para_conferencia");
      if (error) throw error;
      return (data ?? []) as unknown as Repasse[];
    },
  });
}

/** O que pede ação hoje, com a explicação, a última conciliação e o agente: a mesma conta do e-mail. */
export function useSituacaoFinanceira() {
  return useQuery({
    queryKey: [CHAVE_FINANCEIRO, "situacao"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("situacao_financeira");
      if (error) throw error;
      return data as unknown as SituacaoFinanceira;
    },
  });
}
