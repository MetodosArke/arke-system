/**
 * O semáforo da fila do mentor (especificação de 01/12/2026).
 *
 * A ordem da fila não muda (vencidos, prioridade, prazo, de
 * `get_fila_mentor`); o semáforo é a cor e o filtro.
 *
 * - Vermelho (risco de evasão): os chamados de sem sinal que já existem
 *   (inércia e engajamento baixo) e o score em queda de 15 pontos ou mais em
 *   2 semanas (`score_queda:`).
 * - Amarelo (ponto de atenção): dor relatada, check-in com alerta, check-in
 *   faltando 2 semanas e pré-consulta pendente no D-1.
 * - Verde não é chamado: é a lista "Reconheça" no topo da fila.
 * - O resto (marcar a consulta, chat, revisão do plano, acolhimento) fica sem
 *   cor: é trabalho com prazo, não sinal.
 *
 * Os chamados novos se reconhecem pela origem, que a migration
 * 20261491010000 grava (os tipos são os que já existiam).
 */

export type CorSemaforo = "vermelho" | "amarelo" | "neutro";

export const ROTULO_COR: Record<CorSemaforo, string> = {
  vermelho: "Risco de evasão",
  amarelo: "Ponto de atenção",
  neutro: "Sem sinal",
};

const ORIGEM_VERMELHA = ["score_queda:"];
const ORIGEM_AMARELA = ["checkin_alerta:", "checkin_falta:", "preconsulta:"];
const TIPO_VERMELHO = ["inercia", "engajamento_baixo"];
const TIPO_AMARELO = ["dor"];

export function corDoChamado(chamado: { tipo: string; origem_evento: string | null | undefined }): CorSemaforo {
  const origem = chamado.origem_evento ?? "";
  if (ORIGEM_VERMELHA.some((p) => origem.startsWith(p))) return "vermelho";
  if (ORIGEM_AMARELA.some((p) => origem.startsWith(p))) return "amarelo";
  if (TIPO_VERMELHO.includes(chamado.tipo)) return "vermelho";
  if (TIPO_AMARELO.includes(chamado.tipo)) return "amarelo";
  return "neutro";
}

export type CategoriaChamado = "consulta" | "preconsulta" | "checkin" | "chat" | "revisao_plano" | "score" | "outro";

/** O que o chamado é, pela origem: decide o botão que aparece na linha. */
export function categoriaDoChamado(origem: string | null | undefined): CategoriaChamado {
  const o = origem ?? "";
  if (o.startsWith("consulta:")) return "consulta";
  if (o.startsWith("preconsulta:")) return "preconsulta";
  if (o.startsWith("checkin_alerta:") || o.startsWith("checkin_falta:")) return "checkin";
  if (o.startsWith("chat:")) return "chat";
  if (o.startsWith("revisao_plano:")) return "revisao_plano";
  if (o.startsWith("score_queda:")) return "score";
  return "outro";
}

export type FiltroSemaforo = "todos" | CorSemaforo;

export function filtrarPorCor<T extends { tipo: string; origem_evento: string | null | undefined }>(fila: T[], filtro: FiltroSemaforo): T[] {
  return filtro === "todos" ? fila : fila.filter((c) => corDoChamado(c) === filtro);
}

/** O texto pronto do reconhecimento, para o chat ou o WhatsApp do aparelho. */
export function textoDeReconhecimento(nome: string): string {
  const primeiro = nome.trim().split(/\s+/)[0] || "";
  return `Oi${primeiro ? `, ${primeiro}` : ""}! Passando para reconhecer a sua constância: três semanas seguidas no seu plano. Isso é o que transforma. Como está sendo seguir o plano por aí?`;
}
