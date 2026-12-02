/**
 * A agenda da jornada do Método (especificação de 01/12/2026).
 *
 * Espelho de `rotulo_consulta_metodo()`, `proxima_consulta_metodo()` e da 1ª
 * consulta de `agenda_na_passagem_do_metodo()` (20261491010000);
 * `operacaoMentor.espelhos.test.ts` confere.
 *
 * - A 1ª consulta (o diagnóstico) fica prevista para 2 dias depois da entrada.
 * - As revisões de 30 e 60 dias e a transformação de 90 contam da 1ª consulta
 *   feita; depois dos 90, a periódica pela cadência do nível.
 * - A próxima nunca fica antes de 7 dias depois da consulta de hoje: a revisão
 *   feita com atraso não deixa a seguinte nascer vencida.
 * - O chamado "Marcar a consulta" aparece 7 dias antes da data prevista.
 * - A pré-consulta abre 3 dias antes da consulta marcada (o D-3).
 *
 * Datas como texto `YYYY-MM-DD`, de Brasília; a conta é feita ao meio-dia,
 * longe de qualquer virada de dia.
 */
import { dataBrasilia, formatarDataBR } from "@/lib/dataBrasilia";
import { diasAteConsultaPeriodica, nivelDoPlano } from "@/lib/cadenciaMetodo";

export type TipoConsulta = "primeira" | "revisao_30" | "revisao_60" | "transformacao_90" | "periodica";
export type StatusConsulta = "prevista" | "marcada" | "remarcada" | "feita" | "faltou" | "cancelada";

export const ROTULO_CONSULTA: Record<TipoConsulta, string> = {
  primeira: "1ª consulta (diagnóstico)",
  revisao_30: "revisão de 30 dias",
  revisao_60: "revisão de 60 dias",
  transformacao_90: "transformação de 90 dias",
  periodica: "consulta periódica",
};

export const ROTULO_STATUS_CONSULTA: Record<StatusConsulta, string> = {
  prevista: "Prevista",
  marcada: "Marcada",
  remarcada: "Remarcada",
  feita: "Feita",
  faltou: "Faltou",
  cancelada: "Cancelada",
};

export const DIAS_ATE_PRIMEIRA = 2;
export const DIAS_ANTES_DO_CHAMADO = 7;
export const DIAS_DA_PRECONSULTA = 3;
export const DIAS_ATE_REMARCAR_FALTA = 2;
export const DIAS_MINIMOS_ATE_A_PROXIMA = 7;

export function rotuloConsulta(tipo: string): string {
  return ROTULO_CONSULTA[tipo as TipoConsulta] ?? "consulta";
}

/** A data `dias` depois (ou antes, se negativo) de uma data pura. */
export function somarDias(data: string, dias: number): string {
  return dataBrasilia(new Date(new Date(`${data}T12:00:00-03:00`).getTime() + dias * 86_400_000));
}

/** Quantos dias de `de` até `ate` (datas puras). */
export function diasEntre(de: string, ate: string): number {
  return Math.round((new Date(`${ate}T12:00:00-03:00`).getTime() - new Date(`${de}T12:00:00-03:00`).getTime()) / 86_400_000);
}

export function dataDaPrimeiraConsulta(entrada: string): string {
  return somarDias(entrada, DIAS_ATE_PRIMEIRA);
}

/** A consulta seguinte a uma feita: o tipo e a data prevista. */
export function proximaConsulta(
  tipoFeito: TipoConsulta,
  feita: string,
  primeiraFeita: string | null,
  plano: string | null,
): { tipo: TipoConsulta; dataPrevista: string } {
  const nivel = nivelDoPlano(plano);
  const tipo: TipoConsulta =
    tipoFeito === "primeira" ? "revisao_30" : tipoFeito === "revisao_30" ? "revisao_60" : tipoFeito === "revisao_60" ? "transformacao_90" : "periodica";
  const conta =
    tipoFeito === "primeira"
      ? somarDias(feita, 30)
      : tipoFeito === "revisao_30"
        ? somarDias(primeiraFeita ?? somarDias(feita, -30), 60)
        : tipoFeito === "revisao_60"
          ? somarDias(primeiraFeita ?? somarDias(feita, -60), 90)
          : somarDias(feita, nivel ? diasAteConsultaPeriodica(nivel) : 60);
  const minimo = somarDias(feita, DIAS_MINIMOS_ATE_A_PROXIMA);
  return { tipo, dataPrevista: conta > minimo ? conta : minimo };
}

export type ConsultaDoAluno = {
  id: string;
  tipo: string;
  status: string;
  data_prevista: string;
  marcada_para: string | null;
  link_chamada: string | null;
};

export const CONSULTA_EM_ABERTO: StatusConsulta[] = ["prevista", "marcada", "remarcada"];

/** A consulta em aberto do aluno (há no máximo uma), ou null. */
export function consultaEmAberto<T extends ConsultaDoAluno>(consultas: T[]): T | null {
  return consultas.find((c) => CONSULTA_EM_ABERTO.includes(c.status as StatusConsulta)) ?? null;
}

/**
 * Se a pré-consulta está aberta agora: a consulta marcada que começa em até 3
 * dias (pela data de Brasília) e ainda não passou. A mesma regra de
 * `consulta_aberta_do_aluno()`.
 */
export function preconsultaAberta(consulta: ConsultaDoAluno | null, agora: Date = new Date()): boolean {
  if (!consulta || !consulta.marcada_para) return false;
  if (consulta.status !== "marcada" && consulta.status !== "remarcada") return false;
  const quando = new Date(consulta.marcada_para);
  if (quando.getTime() < agora.getTime()) return false;
  return diasEntre(dataBrasilia(agora), dataBrasilia(quando)) <= DIAS_DA_PRECONSULTA;
}

/** O próximo marco, em texto para o aluno: "Sua revisão de 30 dias: 12/12, às 19h". */
export function textoDoMarco(consulta: ConsultaDoAluno): string {
  const nome = rotuloConsulta(consulta.tipo);
  const inicial = nome.charAt(0).toUpperCase() + nome.slice(1);
  if (consulta.marcada_para && (consulta.status === "marcada" || consulta.status === "remarcada")) {
    const dia = formatarDataBR(consulta.marcada_para, { day: "2-digit", month: "2-digit" });
    const hora = new Date(consulta.marcada_para).toLocaleTimeString("pt-BR", {
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "America/Sao_Paulo",
    });
    return `${inicial}: ${dia}, às ${hora.replace(":00", "h").replace(":", "h")}`;
  }
  return `${inicial}: prevista para ${formatarDataBR(consulta.data_prevista, { day: "2-digit", month: "2-digit" })}. O seu mentor vai combinar o horário com você.`;
}
