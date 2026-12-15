/**
 * O pedido do link público do Mapa ARKE, conferido antes de ir ao banco. Sem
 * Deno e sem Supabase, para o teste do app exercitar este código e não uma
 * cópia. O caminho e a Primeira Conquista saem daqui (da pergunta 4), e não
 * do navegador.
 */
import { CAMINHO_DA_BUSCA, CONQUISTA_DA_BUSCA, perguntasDoTamanho } from "./conteudo.ts";

export type PedidoMapaPublico = {
  slug: string;
  nome: string;
  telefone: string;
  origem: string | null;
  /** O código do dia de avaliações numa academia parceira (`?dia=`), ou nulo. */
  dia: string | null;
  respostas: Record<string, number[]>;
  faixa: number;
  caminho: string | null;
  conquista: number | null;
};

export const MENOR_RESPONDE_NA_ACADEMIA = "Responda junto com a equipe, com o seu responsável.";

const texto = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");

export function validarMapaPublico(
  corpo: Record<string, unknown>,
): { ok: true; pedido: PedidoMapaPublico } | { ok: false; erro: string; menor?: true } {
  const slug = texto(corpo.slug, 60);
  const nome = texto(corpo.nome, 120);
  const telefone = String(corpo.telefone ?? "").replace(/\D/g, "");
  const origem = texto(corpo.origem, 60) || null;
  const dia = texto(corpo.dia, 16).toLowerCase() || null;
  if (dia && !/^[a-z0-9]{6,16}$/.test(dia)) return { ok: false, erro: "Link do dia de avaliações inválido." };
  if (!/^[a-z0-9-]{2,60}$/.test(slug)) return { ok: false, erro: "Link inválido." };
  if (nome.length < 2) return { ok: false, erro: "Informe o seu nome." };
  if (telefone.length < 10 || telefone.length > 13) return { ok: false, erro: "Informe o telefone com DDD." };

  const bruto = corpo.respostas;
  if (!bruto || typeof bruto !== "object" || Array.isArray(bruto)) return { ok: false, erro: "Responda as perguntas." };
  const perguntas = perguntasDoTamanho("essencial");
  const respostas: Record<string, number[]> = {};
  for (const [chave, valor] of Object.entries(bruto as Record<string, unknown>)) {
    const p = perguntas.find((q) => String(q.n) === chave);
    if (!p || !Array.isArray(valor)) return { ok: false, erro: "As respostas não estão no formato do Mapa." };
    const ops = valor as unknown[];
    const validas =
      ops.length > 0 &&
      ops.every((o) => Number.isInteger(o) && (o as number) >= 0 && (o as number) < p.opcoes.length) &&
      new Set(ops).size === ops.length &&
      ops.length <= (p.multipla ? (p.maximo ?? p.opcoes.length) : 1);
    if (!validas) return { ok: false, erro: "As respostas não estão no formato do Mapa." };
    respostas[chave] = ops as number[];
  }
  if (perguntas.some((p) => !respostas[String(p.n)])) return { ok: false, erro: "Responda todas as perguntas." };
  const faixa = respostas["1"][0];
  if (faixa === 0) return { ok: false, erro: MENOR_RESPONDE_NA_ACADEMIA, menor: true };
  const busca = respostas["4"][0];
  return {
    ok: true,
    pedido: {
      slug,
      nome,
      telefone,
      origem,
      dia,
      respostas,
      faixa,
      caminho: CAMINHO_DA_BUSCA[busca] ?? null,
      conquista: CONQUISTA_DA_BUSCA[busca] ?? null,
    },
  };
}
