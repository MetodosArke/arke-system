import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { CADENCIA } from "./cadenciaMetodo";
import { DIAS_ANTES_DO_CHAMADO, DIAS_ATE_PRIMEIRA, DIAS_ATE_REMARCAR_FALTA, DIAS_DA_PRECONSULTA, DIAS_MINIMOS_ATE_A_PROXIMA, ROTULO_CONSULTA } from "./agendaMetodo";
import { PESOS_SCORE, QUEDA_VERMELHA, SCORE_VERDE, SEMANAS_DO_SCORE } from "./scoreMetodo";
import { SONO_RUIM } from "./checkinSemanal";

/**
 * Os espelhos da operação do mentor (01/12/2026): a regra pura do app e a do
 * banco (20261491010000) dizem os mesmos números. Os casos de
 * `scoreMetodo.test.ts` rodaram também no banco, em transação desfeita (o
 * registro em docs/registro/metodo-arke.md traz o resultado); aqui fica a
 * trava de que nenhum dos dois lados mude o número sozinho.
 */
const SQL = readFileSync(join(__dirname, "..", "..", "supabase", "migrations", "20261491010000_operacao_mentor_jornada.sql"), "utf8")
  .replace(/\r\n/g, "\n");

function corpo(funcao: string): string {
  const m = SQL.match(new RegExp(`create or replace function public\\.${funcao}\\([\\s\\S]*?\\n\\$\\$;`));
  return m?.[0] ?? "";
}

describe("espelhos da operação do mentor", () => {
  it("a cadência do nível", () => {
    const c = corpo("cadencia_do_nivel");
    expect(c).not.toBe("");
    for (const [nivel, v] of Object.entries(CADENCIA)) {
      const linha = `('${nivel}',${nivel === "elite" ? "      " : " "}${v.chatHoras}::numeric, ${v.ajusteSemanas.min}, ${v.ajusteSemanas.max}, ${v.consultaDias.min}, ${v.consultaDias.max}, ${String(v.capacidade.min).padStart(2)}, ${String(v.capacidade.max).padStart(nivel === "elite" ? 3 : 2)}, ${v.pesoEquivalente}::numeric)`;
      expect(c, nivel).toContain(linha);
    }
  });

  it("os pesos e a versão do score", () => {
    const c = corpo("calcular_score_metodo");
    expect(c).toContain(
      `round(${PESOS_SCORE.constancia} * v_c + ${PESOS_SCORE.acompanhamento} * v_ac + ${PESOS_SCORE.habitos} * v_h)::integer`,
    );
    expect(c).toContain(`round(${PESOS_SCORE.constancia} * v_c, 2), round(${PESOS_SCORE.acompanhamento} * v_ac, 2), round(${PESOS_SCORE.habitos} * v_h, 2), ${PESOS_SCORE.versao};`);
    expect(c).toContain(`generate_series(1, ${SEMANAS_DO_SCORE})`);
    // Dor, pedido de ajuda e falta justificada tiram a semana da constância, não o ponto.
    expect(c).toMatch(/\(k\.dor or k\.precisa_ajuda or k\.falta_justificada\)\) as fora/);
    expect(c).toMatch(/filter \(where not ps\.fora\), 1\)/);
    // O limite das partes na tabela é o peso.
    expect(SQL).toContain(`check (constancia between 0 and ${PESOS_SCORE.constancia})`);
    expect(SQL).toContain(`check (acompanhamento between 0 and ${PESOS_SCORE.acompanhamento})`);
    expect(SQL).toContain(`check (habitos between 0 and ${PESOS_SCORE.habitos})`);
  });

  it("o verde e o vermelho do score", () => {
    expect(corpo("get_reconheca_mentor")).toContain(`s0.score >= ${SCORE_VERDE}`);
    expect(corpo("gravar_scores_da_semana")).toContain(`v_antes - v_score >= ${QUEDA_VERMELHA}`);
  });

  it("a agenda: os nomes, a 1ª consulta, a janela do chamado, o D-3 e a falta", () => {
    const rotulo = corpo("rotulo_consulta_metodo");
    for (const [tipo, nome] of Object.entries(ROTULO_CONSULTA)) {
      if (tipo === "periodica") expect(rotulo).toContain(`else '${nome}'`);
      else expect(rotulo).toContain(`when '${tipo}' then '${nome}'`);
    }
    expect(corpo("agenda_na_passagem_do_metodo")).toContain(`'primeira', current_date + ${DIAS_ATE_PRIMEIRA}`);
    expect(corpo("abrir_chamado_da_consulta")).toContain(`c.data_prevista <= current_date + ${DIAS_ANTES_DO_CHAMADO}`);
    expect(corpo("consulta_aberta_do_aluno")).toContain(`> current_date + ${DIAS_DA_PRECONSULTA}`);
    expect(corpo("registrar_consulta_metodo")).toContain(`v_c.tipo, current_date + ${DIAS_ATE_REMARCAR_FALTA}`);
    const prox = corpo("proxima_consulta_metodo");
    expect(prox).toContain(`_feita + ${DIAS_MINIMOS_ATE_A_PROXIMA},`);
    expect(prox).toContain("when 'primeira' then _feita + 30");
    expect(prox).toContain("coalesce(_primeira, _feita - 30) + 60");
    expect(prox).toContain("coalesce(_primeira, _feita - 60) + 90");
    expect(prox).toContain("c.consulta_dias_min");
  });

  it("o alerta do check-in", () => {
    expect(corpo("alerta_do_checkin_semanal")).toContain(`(coalesce(_sono, 5) <= ${SONO_RUIM} and coalesce(_sono_anterior, 5) <= ${SONO_RUIM})`);
  });

  it("o prazo do chat sai da cadência, pelo gatilho do SLA", () => {
    const c = corpo("aplicar_sla_util_mentor");
    expect(c).toMatch(/new\.origem_evento like 'chat:%'/);
    expect(c).toMatch(/cadencia_do_nivel\(public\.plano_do_aluno\(a\.metodo_arke_status, a\.nivel_atacado\)\)/);
    expect(c).toMatch(/new\.sla_prazo := public\.prazo_util\(coalesce\(new\.created_at, now\(\)\), v_horas\)/);
  });
});
