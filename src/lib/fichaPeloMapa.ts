import type { ItemSugerido } from "../../supabase/functions/publicar-treino-boas-vindas/fluxo";
import type { ItemDoZero } from "./treinoDoZero";

/**
 * A ficha do banco (por fase e perfil do Mapa) vira a lista do treino do zero,
 * que o professor ajusta e publica como sempre, com o registro dele. O nome de
 * cada exercício é achado no acervo; o que não estiver lá volta em `faltando`.
 */
export function fichaParaOEditor(
  itens: ItemSugerido[],
  acervo: { id: string; nome: string }[],
): { itens: ItemDoZero[]; faltando: string[] } {
  const porNome = new Map(acervo.map((e) => [e.nome.trim().toLowerCase(), e]));
  const saida: ItemDoZero[] = [];
  const faltando: string[] = [];
  for (const i of itens) {
    const e = porNome.get(i.nome.trim().toLowerCase());
    if (!e) {
      if (!faltando.includes(i.nome)) faltando.push(i.nome);
      continue;
    }
    saida.push({
      chave: saida.length + 1,
      exercicio_id: e.id,
      nome_exercicio: e.nome,
      divisao: i.divisao,
      series_lista: Array.from({ length: Math.max(1, i.series) }, () => ({ reps: i.repeticoes, descanso_seg: i.descanso_seg })),
      descricao_execucao: "",
      observacoes: i.observacoes ?? "",
    });
  }
  return { itens: saida, faltando };
}

/** Semanas desde o primeiro treino publicado (sem treino: zero). */
export function semanasDeTreino(primeiroTreinoEm: string | null | undefined, agora: Date = new Date()): number {
  if (!primeiroTreinoEm) return 0;
  const dias = (agora.getTime() - new Date(primeiroTreinoEm).getTime()) / 86_400_000;
  return Math.max(0, Math.floor(dias / 7));
}
