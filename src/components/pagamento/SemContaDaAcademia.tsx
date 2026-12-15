/**
 * A mensalidade e a avulsa só saem da conta Asaas da academia (15/12/2026).
 * Sem a conta conectada, a tela diz o caminho antes de o servidor recusar.
 */
export function SemContaDaAcademia() {
  return (
    <p className="text-xs text-warning">
      Para cobrar, a gestão conecta a conta Asaas da academia (a carteira e a chave) em Configuração da academia → Recebimentos. A
      cobrança sai da conta dela, pelo valor inteiro.
    </p>
  );
}
