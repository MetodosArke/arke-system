/**
 * Quando a estimativa da composição corporal por foto pode ser ligada para a
 * pessoa (especificação 2026-12-02, seção 5): pelo menos 50 conferências com a
 * cintura, erro médio de até 3 cm na cintura e, havendo bioimpedância, de até
 * 3,5 pontos no % de gordura. Quem liga é o responsável, em plataforma_config
 * (`estimativa_corporal_visivel`).
 */
export const MIN_CONFERENCIAS_CINTURA = 50;
export const MAX_ERRO_CINTURA_CM = 3;
export const MAX_ERRO_GORDURA_PCT = 3.5;

/** Uma linha de `calibracao_composicao_corporal()`. */
export type LinhaCalibracao = {
  com_cintura: number;
  erro_cintura_cm: number | null;
  com_bio: number;
  erro_gordura_pct: number | null;
};

export function prontoParaLigar(l: LinhaCalibracao): { pronto: boolean; faltam: string[] } {
  const faltam: string[] = [];
  if (l.com_cintura < MIN_CONFERENCIAS_CINTURA) {
    faltam.push(`faltam ${MIN_CONFERENCIAS_CINTURA - l.com_cintura} conferências com a cintura (mínimo ${MIN_CONFERENCIAS_CINTURA})`);
  }
  if (l.com_cintura > 0 && (l.erro_cintura_cm ?? Infinity) > MAX_ERRO_CINTURA_CM) {
    faltam.push(`o erro da cintura passa de ${MAX_ERRO_CINTURA_CM} cm`);
  }
  if (l.com_bio > 0 && (l.erro_gordura_pct ?? Infinity) > MAX_ERRO_GORDURA_PCT) {
    faltam.push(`o erro do % de gordura contra a bioimpedância passa de ${MAX_ERRO_GORDURA_PCT} pontos`);
  }
  return { pronto: faltam.length === 0, faltam };
}
