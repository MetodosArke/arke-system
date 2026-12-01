import { PERGUNTAS, type Pilar } from "./conteudo";
import type { Respostas } from "./calculo";

/**
 * O nome do gráfico de círculo dos 8 Pilares, num lugar só: a tela, o guia
 * impresso e os artigos da Central (`painel-mapa-arke.md` e `vm-comercial.md`,
 * conferidos pelo teste). Provisório até o responsável escolher; nunca "roda da vida", que é
 * o nome do concorrente.
 */
export const NOME_GRAFICO_MAPA = "Roda do Equilíbrio";

/** O rótulo curto de cada pilar, para caber em volta do gráfico. */
export const ROTULO_CURTO_PILAR: Record<Pilar, string> = {
  sono: "Sono",
  energia: "Energia",
  dor: "Corpo sem dor",
  mente: "Mente",
  alimentacao: "Alimentação",
  movimento: "Movimento",
  trabalho: "Trabalho",
  vinculos: "Vínculos",
};

export type BlocoDoGuia = { bloco: string; itens: { n: number; texto: string; resposta: string; saude: boolean }[] };

/**
 * As respostas organizadas pelo bloco do questionário, na ordem das
 * perguntas, com o texto das opções marcadas. Pergunta sem resposta fica de
 * fora; bloco sem nenhuma resposta também.
 */
export function respostasPorBloco(r: Respostas): BlocoDoGuia[] {
  const blocos: BlocoDoGuia[] = [];
  for (const p of PERGUNTAS) {
    const v = r[String(p.n)];
    const resposta =
      typeof v === "string" ? v.trim() : Array.isArray(v) ? v.map((i) => p.opcoes[i]).filter(Boolean).join(", ") : "";
    if (!resposta) continue;
    let bloco = blocos[blocos.length - 1];
    if (!bloco || bloco.bloco !== p.bloco) blocos.push((bloco = { bloco: p.bloco, itens: [] }));
    bloco.itens.push({ n: p.n, texto: p.texto, resposta, saude: p.saude });
  }
  return blocos;
}
