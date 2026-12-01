import {
  CAMINHO_DA_BUSCA,
  CONQUISTA_DA_BUSCA,
  PERGUNTAS,
  PILARES,
  TEXTO_PONTO,
  type Perfil,
  type Pilar,
} from "./conteudo";

/**
 * O cálculo do Mapa ARKE (especificação de 25/11/2026, pesos da versão "1").
 * Regra pura, sem IA: o banco guarda só as respostas, e o resultado é
 * calculado na leitura, então mudar um peso recalcula tudo sem migração.
 */

/** Número da pergunta → índices das opções marcadas (na ordem do clique), ou o texto da 32. */
export type Respostas = Record<string, number[] | string>;

export type Faixa = "em_dia" | "atencao" | "prioridade" | "cuidado";

export const ROTULO_FAIXA: Record<Faixa, string> = {
  em_dia: "Em dia",
  atencao: "Atenção",
  prioridade: "Prioridade",
  cuidado: "Cuidado especial",
};

export type ResultadoMapa = {
  pilares: Record<Pilar, { valor: number | null; faixa: Faixa | null }>;
  /** 100 menos a média dos pilares com dado; nulo sem nenhum pilar. */
  indice: number | null;
  /** Até 3 pilares com mais atenção, entre os que têm pelo menos 25. */
  prioridades: Pilar[];
  /** Os textos dos pontos para conversar que apareceram. */
  pontos: string[];
  /** Até 2, na ordem de prioridade. */
  perfis: Perfil[];
  caminho: string | null;
  /** O índice da opção da pergunta 6 (dada ou deduzida da 4). */
  conquista: number | null;
  /** A primeira conversa: 21 dias quando parou várias vezes sem ver resultado; senão 30. */
  primeiroCheck: 21 | 30;
};

const marcadas = (r: Respostas, n: number): number[] => {
  const v = r[String(n)];
  return Array.isArray(v) ? v : [];
};
const respondida = (r: Respostas, n: number) => marcadas(r, n).length > 0;
const unica = (r: Respostas, n: number): number | null => marcadas(r, n)[0] ?? null;
const tem = (r: Respostas, n: number, ...opcoes: number[]) => marcadas(r, n).some((o) => opcoes.includes(o));

export function faixaDoValor(v: number): Faixa {
  if (v < 25) return "em_dia";
  if (v < 50) return "atencao";
  if (v < 75) return "prioridade";
  return "cuidado";
}

/** Os pilares de 0 a 100: os pontos sobre o máximo das perguntas respondidas que pesam em cada um. */
export function calcularPilares(r: Respostas): Record<Pilar, number | null> {
  const soma = Object.fromEntries(PILARES.map((p) => [p, 0])) as Record<Pilar, number>;
  const maximo = Object.fromEntries(PILARES.map((p) => [p, 0])) as Record<Pilar, number>;
  for (const q of PERGUNTAS) {
    if (!respondida(r, q.n)) continue;
    const m = marcadas(r, q.n);
    for (const peso of q.pesos) {
      switch (peso.tipo) {
        case "opcao":
          for (const pilar of peso.pilares) {
            soma[pilar] += peso.pontos[m[0]] ?? 0;
            maximo[pilar] += Math.max(...peso.pontos);
          }
          break;
        case "marca":
          soma[peso.pilar] += Math.min(peso.maximo, m.filter((o) => !(peso.ignora ?? []).includes(o)).length * peso.cada);
          maximo[peso.pilar] += peso.maximo;
          break;
        case "alguma":
          soma[peso.pilar] += m.some((o) => peso.opcoes.includes(o)) ? peso.pontos : 0;
          maximo[peso.pilar] += peso.pontos;
          break;
        case "contagem":
          soma[peso.pilar] += peso.pontos[Math.min(m.filter((o) => !peso.ignora?.includes(o)).length, peso.pontos.length - 1)];
          maximo[peso.pilar] += Math.max(...peso.pontos);
          break;
      }
    }
  }
  // Pilar sem pergunta respondida (ou só com pergunta que não pesa, como a 37) fica "sem dado", e não zero.
  return Object.fromEntries(PILARES.map((p) => [p, maximo[p] > 0 ? Math.round((soma[p] / maximo[p]) * 100) : null])) as Record<
    Pilar,
    number | null
  >;
}

export function pontosParaConversar(r: Respostas): number[] {
  const pontos: number[] = [];
  const marcasReais29 = marcadas(r, 29).filter((o) => o !== 7).length;
  const condicoes = [
    unica(r, 15) === 0 && unica(r, 16) === 3,
    unica(r, 23) === 0 && unica(r, 11) === 2,
    tem(r, 4, 0) && unica(r, 5) === 2 && unica(r, 12) === 0 && unica(r, 13) === 0,
    unica(r, 20) === 0 && unica(r, 22) === 3,
    unica(r, 28) === 0 && marcasReais29 >= 3,
    unica(r, 7) === 2 && tem(r, 8, 1),
    unica(r, 18) === 0 && unica(r, 15) === 3,
  ];
  condicoes.forEach((c, i) => c && pontos.push(i));
  return pontos;
}

export function perfisDoMapa(r: Respostas, pilarMente: number | null): Perfil[] {
  const perfis: Perfil[] = [];
  if (tem(r, 25, 0, 1, 2, 3, 4, 5, 6) || (respondida(r, 26) && unica(r, 26) !== 0) || unica(r, 23) === 3) perfis.push("cuidado_especial");
  if (tem(r, 7, 0, 2) || tem(r, 8, 1, 3)) perfis.push("recomeco");
  if (tem(r, 9, 3, 4) || ((unica(r, 3) ?? 0) >= 2 && unica(r, 12) === 0)) perfis.push("rotina_intensa");
  if ((pilarMente ?? 0) >= 50 || tem(r, 21, 0, 1, 2, 3, 4)) perfis.push("equilibrio");
  if (tem(r, 1, 4, 5) && tem(r, 4, 6, 7)) perfis.push("vitalidade");
  if (tem(r, 4, 1, 5) || tem(r, 34, 0, 1, 2, 3, 4, 5, 6)) perfis.push("alta_performance");
  return perfis.slice(0, 2);
}

/** O caminho e a Primeira Conquista, só com respostas que não são de saúde (vão para `mapas`). */
export function caminhoEConquista(r: Respostas): { caminho: string | null; conquista: number | null } {
  const busca = unica(r, 4);
  const caminho = busca == null ? null : (CAMINHO_DA_BUSCA[busca] ?? null);
  const dada = unica(r, 6);
  const conquista = dada ?? (busca == null ? null : (CONQUISTA_DA_BUSCA[busca] ?? null));
  return { caminho, conquista };
}

export function primeiroCheckDoMapa(r: Respostas): 21 | 30 {
  return unica(r, 7) === 2 && tem(r, 8, 1) ? 21 : 30;
}

export function calcularMapa(r: Respostas): ResultadoMapa {
  const valores = calcularPilares(r);
  const pilares = Object.fromEntries(
    PILARES.map((p) => [p, { valor: valores[p], faixa: valores[p] == null ? null : faixaDoValor(valores[p]!) }]),
  ) as ResultadoMapa["pilares"];
  const comDado = PILARES.filter((p) => valores[p] != null);
  const indice = comDado.length ? Math.round(100 - comDado.reduce((s, p) => s + valores[p]!, 0) / comDado.length) : null;
  const prioridades = comDado
    .filter((p) => valores[p]! >= 25)
    .sort((a, b) => valores[b]! - valores[a]! || PILARES.indexOf(a) - PILARES.indexOf(b))
    .slice(0, 3);
  return {
    pilares,
    indice,
    prioridades,
    pontos: pontosParaConversar(r).map((i) => TEXTO_PONTO[i]),
    perfis: perfisDoMapa(r, valores.mente),
    ...caminhoEConquista(r),
    primeiroCheck: primeiroCheckDoMapa(r),
  };
}

/** Pilares fortes e para fortalecer, sem número de gravidade: o que o aluno vê em "Seu Mapa". */
export function mapaParaOAluno(resultado: ResultadoMapa): { fortes: Pilar[]; fortalecer: Pilar[] } {
  const fortes = PILARES.filter((p) => resultado.pilares[p].faixa === "em_dia");
  return { fortes, fortalecer: resultado.prioridades };
}

/**
 * As dores e restrições do Mapa (perguntas 23, 24, 25 e 27), em texto, para o
 * "Lesões / Restrições" da prescrição de quem entrou pelo Mapa, sem anamnese de
 * texto. A resposta "nenhuma" de cada pergunta não entra; nada marcado, nulo.
 */
const DORES_DO_MAPA: { n: number; rotulo: string; nenhuma: number | null }[] = [
  { n: 23, rotulo: "Dor no dia a dia", nenhuma: 0 },
  { n: 24, rotulo: "Onde", nenhuma: null },
  { n: 25, rotulo: "Condição que pede cuidado no treino", nenhuma: 7 },
  { n: 27, rotulo: "Movimento que não consegue ou evita", nenhuma: 0 },
];

export function doresDoMapa(r: Respostas): string | null {
  const linhas = DORES_DO_MAPA.flatMap(({ n, rotulo, nenhuma }) => {
    const opcoes = PERGUNTAS.find((p) => p.n === n)!.opcoes;
    const textos = marcadas(r, n).filter((o) => o !== nenhuma).map((o) => opcoes[o]).filter(Boolean);
    return textos.length ? [`${rotulo}: ${textos.join(", ")}`] : [];
  });
  return linhas.length ? linhas.join("\n") : null;
}
