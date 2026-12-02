/**
 * O check-in semanal do Método (especificação de 01/12/2026).
 *
 * Uma vez por semana (de domingo a sábado), no dia que o aluno escolhe
 * (padrão: domingo), o app pede o check-in. Responde-se em menos de um
 * minuto: os treinos contra a meta, seis hábitos numa escala de 1 a 5 e uma
 * linha opcional para o mentor.
 *
 * O alerta é o espelho de `alerta_do_checkin_semanal()` (20261491010000):
 * dor, pedido de ajuda, ou sono ruim (1 ou 2) nesta semana e na anterior. O
 * check-in com alerta abre o chamado amarelo; o sem nada anormal fica só
 * registrado. Dor, pedido de ajuda e falta justificada não tiram ponto do
 * score (scoreMetodo.ts).
 */
import { semanaBrasilia } from "@/lib/dataBrasilia";

export type Escala = 1 | 2 | 3 | 4 | 5;

export type HabitoDoCheckin = "alimentacao" | "hidratacao" | "sono" | "energia" | "humor" | "estresse";

/** As perguntas, na ordem da tela, com o texto das pontas da escala. */
export const HABITOS_DO_CHECKIN: { chave: HabitoDoCheckin; pergunta: string; baixo: string; alto: string }[] = [
  { chave: "alimentacao", pergunta: "Alimentação", baixo: "Fora do plano", alto: "No plano" },
  { chave: "hidratacao", pergunta: "Hidratação", baixo: "Pouca água", alto: "Bem hidratado" },
  { chave: "sono", pergunta: "Sono", baixo: "Dormi mal", alto: "Dormi bem" },
  { chave: "energia", pergunta: "Energia", baixo: "Sem energia", alto: "Com energia" },
  { chave: "humor", pergunta: "Humor", baixo: "Para baixo", alto: "Bem-humorado" },
  // No estresse, 5 é muito: a pergunta é como a pessoa diz, e não ao contrário.
  { chave: "estresse", pergunta: "Estresse", baixo: "Tranquilo", alto: "Muito estressado" },
];

export const DIAS_DA_SEMANA = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];

export const SONO_RUIM = 2;

export type CheckinParaAlerta = { dor: boolean; precisa_ajuda: boolean; sono: number };

export function alertaDoCheckin(atual: CheckinParaAlerta, anterior: { sono: number } | null): boolean {
  if (atual.dor || atual.precisa_ajuda) return true;
  return atual.sono <= SONO_RUIM && !!anterior && anterior.sono <= SONO_RUIM;
}

/** O que acendeu o alerta, em texto para o mentor. */
export function motivosDoAlerta(atual: CheckinParaAlerta, anterior: { sono: number } | null): string[] {
  const motivos: string[] = [];
  if (atual.dor) motivos.push("Relatou dor");
  if (atual.precisa_ajuda) motivos.push("Pediu ajuda");
  if (atual.sono <= SONO_RUIM && anterior && anterior.sono <= SONO_RUIM) motivos.push("Sono ruim duas semanas seguidas");
  return motivos;
}

/** O domingo da semana de hoje (a semana do check-in). */
export function semanaDoCheckin(agora: Date = new Date()): string {
  return semanaBrasilia(agora).inicio;
}

/**
 * Se o app pede o check-in hoje: aluno do Método, sem o check-in desta
 * semana, e do dia escolhido em diante (até o sábado).
 */
export function devePedirCheckin(opcoes: { noMetodo: boolean; respondidoNaSemana: boolean; diaEscolhido: number; diaDeHoje: number }): boolean {
  return opcoes.noMetodo && !opcoes.respondidoNaSemana && opcoes.diaDeHoje >= opcoes.diaEscolhido;
}
