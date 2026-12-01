import { formatarDataBR } from "@/lib/dataBrasilia";

/**
 * O que a tela da academia parceira diz (Módulo Parceiro, 01/12/2026): a etapa
 * do indicado, a situação de cada ganho e os ganhos por mês. Só o comercial:
 * nome, datas, etapa e valores.
 */
export const ETAPAS_INDICADO = [
  { id: "avaliado", rotulo: "Avaliado" },
  { id: "em_conversa", rotulo: "Em conversa" },
  { id: "aderiu", rotulo: "Aderiu ao Método" },
  { id: "nao_seguiu", rotulo: "Não seguiu" },
] as const;

export const rotuloEtapa = (etapa: string) => ETAPAS_INDICADO.find((e) => e.id === etapa)?.rotulo ?? etapa;

export type Ganho = {
  id: string;
  indicado: string;
  data_pagamento: string;
  valor_mensalidade: number | null;
  percentual: number | null;
  valor: number;
  status: string;
  forma: string;
  situacao: string;
  previsto_em: string | null;
  pago_em: string | null;
  motivo: string | null;
};

/** A situação de um ganho, em uma frase. */
export function situacaoDoGanho(g: Pick<Ganho, "situacao" | "previsto_em" | "pago_em" | "motivo">): string {
  switch (g.situacao) {
    case "a_receber":
      return g.previsto_em ? `A receber em ${formatarDataBR(g.previsto_em)}` : "A receber no próximo repasse";
    case "em_conferencia":
      return "Em conferência";
    case "pago":
      return g.pago_em ? `Pago em ${formatarDataBR(g.pago_em)}` : "Pago";
    case "segurado":
      return `Segurado: ${g.motivo ?? "fale com a ArkeFit"}`;
    case "pago_no_split":
      return "Recebido no split do Asaas";
    case "estornada":
      return "Estornada";
    case "saldo_devedor":
      return "Saldo a compensar no próximo repasse";
    case "compensado":
      return "Compensado";
    default:
      return g.situacao;
  }
}

/** Conta no total: a comissão confirmada e o saldo a compensar (negativo); a estornada, não. */
export const contaNoTotal = (g: Pick<Ganho, "status" | "situacao">) =>
  g.status === "confirmada" || (g.status === "saldo_devedor" && g.situacao === "saldo_devedor");

/** Os ganhos por mês (`AAAA-MM`), do mais novo ao mais velho, com o total de cada um. */
export function ganhosPorMes(ganhos: Ganho[]): { mes: string; itens: Ganho[]; total: number }[] {
  const meses = new Map<string, Ganho[]>();
  for (const g of ganhos) {
    const mes = g.data_pagamento.slice(0, 7);
    meses.set(mes, [...(meses.get(mes) ?? []), g]);
  }
  return [...meses.entries()]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([mes, itens]) => ({
      mes,
      itens,
      total: Math.round(itens.filter(contaNoTotal).reduce((s, g) => s + Number(g.valor) * 100, 0)) / 100,
    }));
}

/** "Dezembro de 2026". */
export function nomeDoMes(mes: string): string {
  const nome = formatarDataBR(`${mes}-01`, { month: "long", year: "numeric", day: undefined });
  return nome.charAt(0).toUpperCase() + nome.slice(1);
}
