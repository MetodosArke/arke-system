import { PERGUNTAS, PILARES, type Pilar } from "./conteudo";
import { calcularMapa, type Respostas } from "./calculo";
import { equilibrioDoPilar } from "./guia";

export type PilarNaEvolucao = { pilar: Pilar; antes: number; agora: number; diferenca: number };
export type Ganho = PilarNaEvolucao & { pergunta: string | null; respostaAntes: string | null; respostaAgora: string | null };

export type EvolucaoEntreMapas = {
  indiceAntes: number | null;
  indiceAgora: number | null;
  /** Os pilares com dado nos dois Mapas, na ordem da Roda. */
  pilares: PilarNaEvolucao[];
  /** Até 3 pilares que mais subiram, cada um com uma resposta que mudou. */
  ganhos: Ganho[];
  /** O que não subiu ou segue como prioridade no Mapa de agora. */
  paraCuidar: Pilar[];
};

const respostaUnica = (r: Respostas, n: number): number | null => {
  const v = r[String(n)];
  return Array.isArray(v) && v.length === 1 ? v[0] : null;
};

/** A primeira pergunta de opção única que pesa no pilar e cuja resposta mudou entre os dois Mapas. */
function respostaQueMudou(pilar: Pilar, antes: Respostas, agora: Respostas) {
  for (const p of PERGUNTAS) {
    if (p.multipla || p.livre || !p.pesos.some((w) => w.tipo === "opcao" && w.pilares.includes(pilar))) continue;
    const a = respostaUnica(antes, p.n);
    const d = respostaUnica(agora, p.n);
    if (a != null && d != null && a !== d && p.opcoes[a] && p.opcoes[d]) return { pergunta: p.texto, respostaAntes: p.opcoes[a], respostaAgora: p.opcoes[d] };
  }
  return { pergunta: null, respostaAntes: null, respostaAgora: null };
}

/**
 * A página "Sua evolução" do Relatório do Mapa (aprovada pelo Jean em
 * 11/12/2026): o Índice antes e agora, o equilíbrio de cada pilar nos dois
 * Mapas, os 3 maiores ganhos com a resposta antes e depois, e o que ainda pede
 * cuidado. Compara só o que a pessoa respondeu: é percepção da rotina.
 */
export function compararMapas(antes: Respostas, agora: Respostas): EvolucaoEntreMapas {
  const ma = calcularMapa(antes);
  const md = calcularMapa(agora);
  const pilares: PilarNaEvolucao[] = [];
  for (const pilar of PILARES) {
    const a = equilibrioDoPilar(ma.pilares[pilar].valor);
    const d = equilibrioDoPilar(md.pilares[pilar].valor);
    if (a != null && d != null) pilares.push({ pilar, antes: a, agora: d, diferenca: d - a });
  }
  const ganhos = pilares
    .filter((p) => p.diferenca > 0)
    .sort((x, y) => y.diferenca - x.diferenca)
    .slice(0, 3)
    .map((p) => ({ ...p, ...respostaQueMudou(p.pilar, antes, agora) }));
  const paraCuidar = pilares.filter((p) => p.diferenca <= 0 || md.prioridades.includes(p.pilar)).map((p) => p.pilar);
  return { indiceAntes: ma.indice, indiceAgora: md.indice, pilares, ganhos, paraCuidar };
}
export type MapaAnterior = { respostas: Respostas; respondidoEm: string; tamanho?: string };
