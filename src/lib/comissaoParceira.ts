/**
 * A comissão da academia parceira (Módulo Parceiro, 01/12/2026): uma
 * porcentagem de cada mensalidade do Método do indicado, enquanto ele continuar.
 *
 * A conta mora em três lugares, que mudam juntos: aqui (a tela), em
 * `public.comissao_parceira()` (o gatilho que grava cada comissão) e em
 * `supabase/functions/asaas-create-subscription/fluxo.ts` (o split da
 * assinatura). `comissaoParceira.test.ts` confere os três com os mesmos casos.
 *
 * Os centavos são inteiros antes da porcentagem, para o arredondamento bater
 * com o `round(..., 2)` do banco (meio centavo sobe).
 */
export function comissaoParceira(valor: number, percentual: number | null | undefined, ativa: boolean): number | null {
  if (!ativa || !(Number(percentual) > 0) || !(valor > 0)) return null;
  return Math.round((Math.round(valor * 100) * Number(percentual)) / 100) / 100;
}

export type FormaRecebimentoParceira = "split" | "repasse";

/** O que falta para a parceira receber, para o aviso da Visão Master; nulo quando está tudo certo. */
export function pendenciaDaParceira(p: {
  status: string;
  forma: string | null;
  temCarteira: boolean;
  temChavePix: boolean;
  comissaoDefinida: boolean;
}): string | null {
  if (p.status !== "ativo" && p.status !== "trial") return "Parceria parada: as comissões novas não saem.";
  if (!p.comissaoDefinida) return "Sem comissão definida: não recebe (o Sócio define).";
  if (!p.forma) return "Sem forma de recebimento: escolha split ou repasse.";
  if (p.forma === "split" && !p.temCarteira) return "Split sem carteira Asaas: a assinatura sai sem a comissão.";
  if (p.forma === "repasse" && !p.temChavePix) return "Repasse sem chave PIX: a comissão acumula, e a transferência não sai.";
  return null;
}
