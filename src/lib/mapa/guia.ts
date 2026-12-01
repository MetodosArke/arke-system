import { PERGUNTAS, PILARES, VERSAO_MAPA, type Pilar } from "./conteudo";
import type { Respostas, ResultadoMapa } from "./calculo";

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

/**
 * A escala que o público e a equipe veem (decisão de 01/12/2026): tudo em
 * "equilíbrio", de 0 a 100, mais alto é mais em dia, como o Índice. A regra
 * interna (`calcularPilares`) continua medindo atenção; aqui ela se inverte só
 * na apresentação, e a faixa mantém o rótulo (Em dia no alto, Cuidado especial
 * embaixo). Pilar sem resposta fica nulo, e nunca zero.
 */
export const equilibrioDoPilar = (valor: number | null): number | null => (valor == null ? null : 100 - valor);

export const SEM_RESPOSTA = "sem resposta";

export const LEGENDA_EQUILIBRIO = "Equilíbrio de 0 a 100: quanto mais alto, mais em dia está o pilar.";

/** As faixas na escala do equilíbrio, conferidas contra `faixaDoValor` pelo teste. */
export const FAIXAS_DO_EQUILIBRIO = "Em dia acima de 75 · Atenção de 51 a 75 · Prioridade de 26 a 50 · Cuidado especial até 25.";

/** A linha que explica o Índice, na tela e no relatório. */
export const LINHA_DO_INDICE = `Média dos 8 pilares da sua rotina (hábitos, não um exame de saúde), calculada a partir das suas respostas. Pilares sem resposta não entram na média. Versão ${VERSAO_MAPA} do cálculo.`;

/** O que a Roda desenha: o equilíbrio de cada pilar, ou nulo (sem resposta, fora da área preenchida). */
export function dadosDaRoda(m: ResultadoMapa): { pilar: string; equilibrio: number | null }[] {
  return PILARES.map((p) => ({ pilar: ROTULO_CURTO_PILAR[p], equilibrio: equilibrioDoPilar(m.pilares[p].valor) }));
}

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
