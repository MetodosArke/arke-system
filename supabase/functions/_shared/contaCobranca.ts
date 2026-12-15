/**
 * Em qual conta Asaas cada cobrança do aluno mora: a da ArkeFit ou a da
 * própria academia (`organizations.cobranca_conta_academia`, 06/10/2026).
 *
 * As regras, num lugar só:
 *   * o Método (`metodo:`) é serviço da ArkeFit e sai sempre da conta dela,
 *     com split de valor fixo para a academia;
 *   * a mensalidade (`plano:`) e a avulsa (`avulsa:`) são da academia e saem
 *     sempre da conta dela, com a chave dela (a do cofre, a mesma da nota
 *     fiscal), pelo valor inteiro, sem split e sem taxa da ArkeFit: a tarifa
 *     do Asaas é cobrada direto da academia. Vale para a conta própria e para
 *     a subconta, que também é da academia. Sem a conta conectada
 *     (`cobranca_conta_academia`), não há cobrança (15/12/2026: o contrato
 *     BaaS proíbe a ArkeFit de cobrar do cliente final pelo serviço
 *     financeiro, e o caminho pela conta dela dependia da taxa);
 *   * a cobrança que já existe fica onde nasceu (`conta_asaas` da matrícula e
 *     da avulsa), e é essa coluna que decide onde cancelar, pausar, trocar o
 *     cartão e conferir.
 *
 * Aqui só as decisões, em funções puras, testadas pelo app. Abrir a conta
 * (ler a chave do cofre, conferir a carteira) mora em `contaDaAcademia.ts`.
 */

export type NomeConta = "arkefit" | "academia";

/** Por que a mensalidade e a avulsa não saem, quando a conta da academia não está conectada. */
export const SEM_CONTA_DA_ACADEMIA =
  "Conecte a conta Asaas da academia para cobrar: a carteira e a chave, em Configuração da academia → Recebimentos. A mensalidade e a cobrança avulsa saem da conta dela, pelo valor inteiro.";

/** A conta gravada numa linha (`conta_asaas`); o que não for "academia" é a da ArkeFit, como sempre foi. */
export function contaDaLinha(conta: string | null | undefined): NomeConta {
  return conta === "academia" ? "academia" : "arkefit";
}
