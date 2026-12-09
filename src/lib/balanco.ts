/**
 * O balanço da academia, em linguagem de gente (09/12/2026). A gestão informa
 * o que tem e o que deve; aqui sai o patrimônio, a liquidez e a leitura de cada
 * número. Regra fixa, sem IA: o texto explica, não opina sobre o negócio.
 */
export type Balanco = {
  caixa_bancos: number;
  contas_a_receber: number;
  equipamentos: number;
  outros_ativos: number;
  contas_a_pagar: number;
  emprestimos_curto: number;
  emprestimos_longo: number;
  outras_dividas: number;
};

export function resumoDoBalanco(b: Balanco) {
  const ativoCirculante = b.caixa_bancos + b.contas_a_receber;
  const ativo = ativoCirculante + b.equipamentos + b.outros_ativos;
  const passivoCirculante = b.contas_a_pagar + b.emprestimos_curto;
  const passivo = passivoCirculante + b.emprestimos_longo + b.outras_dividas;
  const patrimonio = ativo - passivo;
  // Sem dívida de curto prazo, a liquidez não tem divisor: fica nula, e a leitura diz por quê.
  const liquidez = passivoCirculante > 0 ? ativoCirculante / passivoCirculante : null;

  const leitura: string[] = [];
  if (ativo === 0 && passivo === 0) return { ativo, passivo, patrimonio, liquidez, leitura };
  leitura.push(
    patrimonio >= 0
      ? "Patrimônio positivo: o que a academia tem passa do que ela deve."
      : "Patrimônio negativo: a academia deve mais do que tem. Vale olhar as dívidas antes de investir.",
  );
  if (liquidez === null) leitura.push("Sem contas a vencer nos próximos 12 meses informadas.");
  else if (liquidez >= 1)
    leitura.push("O dinheiro em caixa e a receber cobre as contas dos próximos 12 meses.");
  else leitura.push("O caixa e o que há a receber não cobrem as contas dos próximos 12 meses: atenção ao fluxo de caixa.");
  return { ativo, passivo, patrimonio, liquidez, leitura };
}
