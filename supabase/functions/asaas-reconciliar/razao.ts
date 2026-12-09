/**
 * Conciliação do razão de pagamentos com o extrato do Asaas (degrau 1 do motor
 * próprio; spec docs/superpowers/specs/2026-12-09-razao-pagamentos-design.md).
 * Sem Deno e sem Supabase, para o teste exercitar este código.
 *
 * A comparação é por cobrança, não por dia: o cartão cai no extrato dias depois
 * do pagamento, então o mesmo dia nos dois lados daria diferença falsa. Para
 * cada cobrança que mexeu no extrato do dia, o saldo dela no razão (conta
 * saldo_provedor daquela conta Asaas) tem de bater com o total dela no extrato
 * até aquele dia.
 *
 * ponytail: só confere do extrato para o razão. Cobrança confirmada no razão que
 * nunca apareceu no extrato não é detectada aqui; entra com o backoffice (degrau 3),
 * com uma janela de crédito por forma de pagamento.
 */

export type MovimentoExtrato = {
  /** Cobrança do Asaas a que o movimento pertence; nulo em transferência, saque, tarifa avulsa. */
  paymentId: string | null;
  tipo: string;
  centavos: number;
};

export type Diferenca = {
  paymentId: string | null;
  motivo: "falta_no_razao" | "valor_diverge" | "fora_do_escopo";
  provedor: number;
  razao: number;
};

/** Valor do Asaas (reais, com sinal) → centavos. */
export const centavosAsaas = (valor: number) => Math.round(valor * 100);

/**
 * @param doDia movimentos do extrato no dia conciliado
 * @param totalNoExtrato total por paymentId no extrato até o dia (inclusive), para as cobranças do dia
 * @param saldoNoRazao saldo de saldo_provedor por paymentId no razão, para as mesmas cobranças
 */
export function compararExtrato(
  doDia: MovimentoExtrato[],
  totalNoExtrato: Map<string, number>,
  saldoNoRazao: Map<string, number>,
): { ok: boolean; diferencas: Diferenca[] } {
  const diferencas: Diferenca[] = [];
  const vistos = new Set<string>();
  for (const m of doDia) {
    if (!m.paymentId) {
      diferencas.push({ paymentId: null, motivo: "fora_do_escopo", provedor: m.centavos, razao: 0 });
      continue;
    }
    if (vistos.has(m.paymentId)) continue;
    vistos.add(m.paymentId);
    const provedor = totalNoExtrato.get(m.paymentId) ?? m.centavos;
    const razao = saldoNoRazao.get(m.paymentId);
    if (razao === undefined) diferencas.push({ paymentId: m.paymentId, motivo: "falta_no_razao", provedor, razao: 0 });
    else if (razao !== provedor) diferencas.push({ paymentId: m.paymentId, motivo: "valor_diverge", provedor, razao });
  }
  return { ok: diferencas.every((d) => d.motivo === "fora_do_escopo"), diferencas };
}
