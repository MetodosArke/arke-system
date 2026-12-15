import { lerReais } from "./numeros";

/**
 * O fechamento do mês para o contador (backoffice, degrau 3; spec
 * docs/superpowers/specs/2026-12-14-backoffice-financeiro-design.md).
 *
 * A linha vem de `razao_balancete(_mes)`, em centavos, débito positivo. O CSV sai
 * no navegador pelo baixarCsv, com vírgula decimal (o Excel em português abre direto).
 */

export type LinhaBalancete = {
  conta_id: string;
  organization_id: string | null;
  organizacao: string | null;
  tipo: string;
  natureza: string;
  recurso: string;
  saldo_inicial: number;
  debitos: number;
  creditos: number;
  saldo_final: number;
};

/** O nome de cada tipo de conta do razão, para gente. */
export const ROTULO_CONTA: Record<string, string> = {
  a_receber: "A receber",
  saldo_provedor: "Saldo no Asaas",
  caixa_fora_provedor: "Recebido fora da plataforma",
  repasse_a_receber: "Repasse a receber",
  transferencias: "Transferido para o banco",
  taxas_provedor: "Taxas do Asaas",
  despesas_provedor: "Tarifas do Asaas",
  ajustes_conciliacao: "Ajustes de conciliação",
  receita_metodo: "Receita do Método ARKE",
  receita_repasse_metodo: "Repasse do Método ARKE",
};

export const rotuloConta = (tipo: string) =>
  ROTULO_CONTA[tipo] ?? (tipo.startsWith("receita_") ? `Receita (${tipo.slice(8).replace(/_/g, " ")})` : tipo);

/**
 * O saldo como a pessoa espera ler. No razão a receita é credora (negativa); fora do
 * balancete do contador ela aparece positiva, ou "receita negativa" parece prejuízo.
 */
export const saldoParaLeitura = (tipo: string, centavos: number) =>
  tipo.startsWith("receita_") && centavos !== 0 ? -centavos : centavos;

/** Centavos → "1234,56" (sem milhar, que o CSV não quer), exato, sem ponto flutuante. */
export function centavosNoCsv(c: number): string {
  const sinal = c < 0 ? "-" : "";
  const abs = Math.abs(Math.trunc(c));
  return `${sinal}${Math.floor(abs / 100)},${String(abs % 100).padStart(2, "0")}`;
}

/**
 * O balancete fecha quando, no razão inteiro, os débitos igualam os créditos e
 * a soma dos saldos é zero; e cada conta anda do saldo inicial ao final pelo mês.
 */
export function conferirBalancete(linhas: LinhaBalancete[]): string[] {
  const erros: string[] = [];
  const soma = (f: (l: LinhaBalancete) => number) => linhas.reduce((t, l) => t + f(l), 0);
  if (soma((l) => l.debitos) !== soma((l) => l.creditos)) erros.push("débitos e créditos do mês não batem");
  if (soma((l) => l.saldo_final) !== 0) erros.push("a soma dos saldos finais não é zero");
  for (const l of linhas) {
    if (l.saldo_inicial + l.debitos - l.creditos !== l.saldo_final) erros.push(`a conta ${l.conta_id} não fecha no mês`);
  }
  return erros;
}

/**
 * O livro da ArkeFit e o das academias, separados: receita de academia no CSV do contador da
 * ArkeFit viraria faturamento dela. Cada dono fecha sozinho, então cada parte também soma zero.
 */
export const separarPorDono = (linhas: LinhaBalancete[]) => ({
  arkefit: linhas.filter((l) => !l.organization_id),
  academias: linhas.filter((l) => l.organization_id),
});

/** As linhas do CSV (o baixarCsv cuida do ; das aspas e da fórmula injetada). */
export function linhasDoBalancete(mes: string, linhas: LinhaBalancete[]): string[][] {
  const cab = ["Competência", "Dono", "Conta", "Natureza", "Recurso", "Saldo inicial", "Débitos", "Créditos", "Saldo final"];
  const corpo = linhas.map((l) => [
    mes.slice(0, 7),
    l.organization_id ? l.organizacao ?? l.organization_id : "ArkeFit",
    rotuloConta(l.tipo),
    l.natureza,
    l.recurso === "cliente" ? "de cliente" : "próprio",
    centavosNoCsv(l.saldo_inicial),
    centavosNoCsv(l.debitos),
    centavosNoCsv(l.creditos),
    centavosNoCsv(l.saldo_final),
  ]);
  return [cab, ...corpo];
}

/** "-2,99" → -299; texto que não é valor → null. O lerReais não aceita sinal. */
export function centavosDoAjuste(texto: string): number | null {
  const t = texto.trim();
  const negativo = t.startsWith("-");
  const v = lerReais(negativo ? t.slice(1) : t);
  if (!Number.isFinite(v) || v === 0) return null;
  return Math.round(v * 100) * (negativo ? -1 : 1);
}
