// O texto que o Sentinela lê quando o aluno entrou pelo Mapa ARKE, e não pela
// anamnese de texto (desde 01/12/2026, o acolhimento do Método é o Mapa
// Completo). Sem Deno nem Supabase, para o teste exercitar este código.
//
// Só as perguntas que servem ao resumo (o histórico que exige cuidado no
// treino): o objetivo, a experiência, a dor, a condição de saúde, o remédio e
// o movimento evitado. Humor, estresse e o resto do Mapa ficam de fora: cada
// chamada é um envio de dado de saúde, e o propósito autorizado é este.

import { PERGUNTAS } from "../mapa-publico/conteudo.ts";

export const PERGUNTAS_DO_SENTINELA: readonly number[] = [4, 7, 11, 23, 24, 25, 26, 27];

export function textoDoMapa(respostas: Record<string, unknown> | null | undefined): string {
  if (!respostas) return "";
  const linhas: string[] = [];
  for (const n of PERGUNTAS_DO_SENTINELA) {
    const p = PERGUNTAS.find((q) => q.n === n);
    const r = respostas[String(n)];
    if (!p || !Array.isArray(r)) continue;
    const escolhas = r
      .filter((i): i is number => Number.isInteger(i) && i >= 0 && i < p.opcoes.length)
      .map((i) => p.opcoes[i]);
    if (escolhas.length) linhas.push(`${p.texto} ${escolhas.join("; ")}`);
  }
  return linhas.join("\n");
}
