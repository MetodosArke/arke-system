import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { todasAsLinhas } from "@/lib/paginar";
import { dataBrasilia, hojeBrasilia } from "@/lib/dataBrasilia";
import { academiasDoFinanceiro, type Repasse } from "@/lib/financeiroArkefit";

/**
 * As consultas que mais de uma parte do Financeiro lê (a situação do dia e a
 * seção de cada assunto). Quem decide o que volta é o RLS e as RPCs.
 */

/** A raiz das chaves: mudou uma cobrança ou um repasse, relê tudo daqui. */
export const CHAVE_FINANCEIRO = "financeiro-arkefit";

export function usePendencias(fechadas: boolean, ligada = true) {
  return useQuery({
    queryKey: ["financeiro-razao-pendencias", fechadas],
    enabled: ligada,
    queryFn: () =>
      todasAsLinhas((de, ate) => {
        const q = supabase
          .from("razao_pendencias")
          .select("id, tipo, referencia, centavos, motivo, prazo, acao, responsavel, desfecho, desfecho_texto, fechada_em, organization_id")
          .order("prazo", { ascending: !fechadas })
          .order("id")
          .range(de, ate);
        return fechadas ? q.not("fechada_em", "is", null) : q.is("fechada_em", null);
      }),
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

/** Só o Sócio: para os outros, a consulta nem sai. */
export function useRepassesDasParceiras(socio: boolean) {
  return useQuery({
    queryKey: ["vm-repasses-parceira"],
    enabled: socio,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("repasses_para_conferencia");
      if (error) throw error;
      return (data ?? []) as unknown as Repasse[];
    },
  });
}

/** Os avisos de pagamento do Asaas que falharam nos últimos 7 dias. */
export function useAvisosComErro() {
  return useQuery({
    queryKey: [CHAVE_FINANCEIRO, "avisos-com-erro"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_superadmin_webhooks_asaas", { _limite: 200 });
      if (error) throw error;
      const desde = Date.now() - 7 * 86_400_000;
      return (data ?? []).filter((e) => e.situacao === "erro" && Date.parse(e.created_at) >= desde).length;
    },
  });
}

export function useUltimaConciliacao() {
  return useQuery({
    queryKey: [CHAVE_FINANCEIRO, "conciliacao"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("razao_conciliacoes")
        .select("executada_em, situacao")
        .order("executada_em", { ascending: false })
        .limit(1);
      if (error) throw error;
      return data[0] ?? null;
    },
  });
}
