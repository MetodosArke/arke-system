import { PERGUNTAS, ROTULO_PILAR, type Pilar } from "./conteudo";

/**
 * O Check de Rota (especificação de 25/11/2026): as conversas de 30, 60 e 90
 * dias depois do Mapa (21 em vez de 30 quando a pessoa parou várias vezes sem
 * ver resultado). O roteiro é texto puro, sem IA; o desfecho sai da média.
 * A geração do item mora no banco (`gerar_ronda_do_dia`); aqui, o que a ficha
 * mostra e confere.
 */

export const MARCOS_DEPOIS_DO_PRIMEIRO = [60, 90] as const;

export function marcosDoMapa(primeiroCheck: 21 | 30): number[] {
  return [primeiroCheck, ...MARCOS_DEPOIS_DO_PRIMEIRO];
}

const ABERTURA: Record<number, string> = {
  21: "Já faz três semanas que você começou",
  30: "Já faz um mês que você começou",
  60: "Já são nove semanas desde o seu Mapa",
  90: "Fechamos 90 dias",
};

export const OPCOES_DA_37 = PERGUNTAS.find((p) => p.n === 37)!.opcoes;
export const OPCOES_DA_6 = PERGUNTAS.find((p) => p.n === 6)!.opcoes;

export type DadosRoteiro = {
  nome: string;
  marco: number;
  /** Índice da opção da 37 ("o que te move"), se respondida. */
  move: number | null;
  /** Índice da opção da 6 (dada ou deduzida). */
  conquista: number | null;
  prioridades: Pilar[];
  /** A média da conversa anterior, nas de 60 e 90. */
  notaAnterior: number | null;
};

/** O roteiro da conversa, em frases: a abertura do marco, o que move, a conquista, as prioridades e a nota anterior. */
export function roteiroCheckRota(d: DadosRoteiro): string[] {
  const primeiro = d.nome.trim().split(/\s+/)[0] ?? "";
  const linhas = [`${ABERTURA[d.marco] ?? `Já são ${d.marco} dias desde o seu Mapa`}, ${primeiro}. Como está sendo seguir o seu plano?`];
  if (d.move != null && OPCOES_DA_37[d.move]) linhas.push(`Você disse que o que te move é ${OPCOES_DA_37[d.move].toLowerCase()}. Isso continua igual?`);
  if (d.conquista != null && OPCOES_DA_6[d.conquista]) {
    linhas.push(`O sinal que você queria notar primeiro: ${OPCOES_DA_6[d.conquista].toLowerCase()}. De 0 a 10, quanto você já nota?`);
  }
  for (const p of d.prioridades) linhas.push(`${ROTULO_PILAR[p]}: de 0 a 10, como está hoje?`);
  if (d.marco >= 60 && d.notaAnterior != null) {
    linhas.push(`Na conversa anterior, a média foi ${String(d.notaAnterior).replace(".", ",")}. Vamos ver o que mudou.`);
  }
  if (d.marco === 90) linhas.push("Fechando os 90 dias, vale refazer o Mapa para comparar com o primeiro.");
  return linhas;
}

/** O que a ficha pede nota: a Primeira Conquista e as 3 prioridades (até 4). */
export function itensDaNota(conquista: number | null, prioridades: Pilar[]): { chave: string; rotulo: string }[] {
  const itens: { chave: string; rotulo: string }[] = [];
  if (conquista != null && OPCOES_DA_6[conquista]) itens.push({ chave: "conquista", rotulo: OPCOES_DA_6[conquista] });
  for (const p of prioridades.slice(0, 3)) itens.push({ chave: p, rotulo: ROTULO_PILAR[p] });
  return itens;
}

export function mediaDasNotas(notas: Record<string, number>): number | null {
  const v = Object.values(notas);
  return v.length ? Math.round((v.reduce((s, n) => s + n, 0) / v.length) * 10) / 10 : null;
}

export type Desfecho = "ajuste" | "segue" | "indicacao";

/** 0 a 6: ajuste do plano; 7 a 8: segue; 9 a 10: convite à indicação. A mesma conta de `registrar_check_rota`. */
export function desfechoDaMedia(media: number): Desfecho {
  if (media < 7) return "ajuste";
  if (media < 9) return "segue";
  return "indicacao";
}

export const ROTEIRO_INDICACAO =
  "Que bom ouvir isso! Tem alguém perto de você (da família, do trabalho, um amigo) que também ia gostar de começar? Posso fazer o convite em seu nome.";

export const RELACOES = ["familia", "trabalho", "amigo", "outro"] as const;
export type Relacao = (typeof RELACOES)[number];
export const ROTULO_RELACAO: Record<Relacao, string> = { familia: "Família", trabalho: "Trabalho", amigo: "Amigo", outro: "Outro" };

export type PendenciaMapa = "fazer" | "refazer" | "voltar";

/**
 * O que a home do aluno pede sobre o Mapa: sem nenhum, "fazer"; com o último
 * de 90 dias ou mais, "refazer" (o Check de Rota de 90 dias convida a
 * comparar); "voltar" quando o aluno voltou a pagar depois de 3 meses ou mais
 * sem ciclo pago e o Mapa é de antes da volta (`voltaPedeMapaNovo`,
 * src/lib/cicloPago.ts; decisão de 01/12/2026); senão, nada. `respondidoEm`
 * é a data de Brasília do último Mapa.
 */
export function mapaPendente(
  respondidoEm: string | null,
  hoje: string,
  opcoes: { voltaPedeMapaNovo?: boolean } = {},
): PendenciaMapa | null {
  if (!respondidoEm) return "fazer";
  if (opcoes.voltaPedeMapaNovo) return "voltar";
  const [a, m, d] = respondidoEm.split("-").map(Number);
  const [ha, hm, hd] = hoje.split("-").map(Number);
  const dias = Math.round((Date.UTC(ha, hm - 1, hd) - Date.UTC(a, m - 1, d)) / 86_400_000);
  return dias >= 90 ? "refazer" : null;
}
