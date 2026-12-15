/**
 * O vocabulário de pagamento da ArkeFit (degrau 2 do motor próprio; spec
 * docs/superpowers/specs/2026-12-09-interface-provedor-design.md). As funções
 * falam isto; cada provedor traduz para a própria API.
 * Valores em centavos; datas AAAA-MM-DD (Brasília).
 */

export type Situacao = "pendente" | "confirmado" | "atrasado" | "estornado" | "cancelado";

export type Cobranca = {
  idNoProvedor: string;
  /** Nula quando o status do provedor é transitório (análise de risco, reembolso em andamento). */
  situacao: Situacao | null;
  centavos: number;
  vencimento: string;
  referencia: string | null;
  linkPagamento: string | null;
  removida: boolean;
};

export type MovimentoExtrato = {
  id?: string;
  paymentId: string | null;
  tipo: string;
  centavos: number;
};
