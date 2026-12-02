import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { dividir, regrasVigentes, textosDaReconstrucao, ultimaPermissao } from "../../scripts/migracao/regras.mjs";

/**
 * Trava da operação do mentor (01/12/2026, 20261491010000): o check-in
 * semanal e a pré-consulta têm saúde (dor, sono, energia), e a agenda e o
 * score são do acompanhamento da ArkeFit. A academia não lê nenhuma das
 * quatro tabelas, e a recepção nunca: quem lê é o próprio aluno, o mentor e a
 * equipe do Método (`equipe_metodo()`, com o aluno no Método).
 *
 * Lê a versão VIGENTE das regras (as migrations em ordem, porque `alter
 * policy ... using` muda só uma metade) e falha se alguma tabela ganhar uma
 * segunda regra permissiva, uma regra de escrita, um termo da academia
 * (`is_org_staff`, `atende_saude`, `is_org_member`, `has_org_role`) ou a
 * permissão de escrever pela API.
 */
const TABELAS = ["checkins_semanais", "preconsultas_metodo", "consultas_metodo", "score_metodo_semanal"];
const DA_ACADEMIA = /is_org_staff|atende_saude|is_org_member|has_org_role|cuida_do_dinheiro|organization_members/;
const textos = textosDaReconstrucao();

function termosDaLeitura(tabela: string): string[] {
  const regras = regrasVigentes(textos, `public.${tabela}`);
  const leitura = regras.get("leitura");
  return leitura?.using ? dividir(leitura.using, "or") : [];
}

describe("o check-in semanal e a pré-consulta não chegam à academia", () => {
  it.each(TABELAS)("%s: uma regra de leitura e a restritiva das duas etapas, sem regra de escrita", (tabela) => {
    const regras = [...regrasVigentes(textos, `public.${tabela}`)];
    const permissivas = regras.filter(([, r]) => !r.restritiva).map(([nome, r]) => `${nome}:${r.comando}`);
    expect(permissivas).toEqual(["leitura:select"]);
    const restritivas = regras.filter(([, r]) => r.restritiva);
    expect(restritivas.map(([nome]) => nome)).toEqual(["duas etapas"]);
    expect(restritivas[0][1].using).toMatch(/sessao_cumpre_duas_etapas/);
  });

  it.each(TABELAS)("%s: quem lê é o aluno ou a equipe do Método com o aluno no Método", (tabela) => {
    const termos = termosDaLeitura(tabela);
    expect(termos).toHaveLength(2);
    expect(termos.filter((t) => DA_ACADEMIA.test(t))).toEqual([]);
    expect(termos[0]).toMatch(/a\.user_id = \(select auth\.uid\(\)\)/);
    expect(termos[1]).toMatch(/equipe_metodo\(\)/);
    expect(termos[1]).toMatch(/aluno_no_metodo\(aluno_id\)/);
  });

  it.each(TABELAS)("%s: a API não escreve (só as funções)", (tabela) => {
    for (const privilegio of ["insert", "update", "delete"]) {
      expect(ultimaPermissao(textos, tabela, privilegio), `${tabela} ${privilegio}`).toMatch(/^revoke /);
    }
  });

  it("as funções que leem para a tela conferem quem chama", () => {
    const sql = readFileSync(join(__dirname, "..", "..", "supabase", "migrations", "20261491010000_operacao_mentor_jornada.sql"), "utf8");
    const corpo = (f: string) => sql.match(new RegExp(`create or replace function public\\.${f}\\([\\s\\S]*?\\n\\$\\$;`))?.[0] ?? "";
    expect(corpo("painel_score_metodo")).toMatch(/v_a\.user_id = auth\.uid\(\) or \(public\.equipe_metodo\(\) and public\.aluno_no_metodo\(_aluno_id\)\)/);
    expect(corpo("marcar_consulta_metodo")).toMatch(/if not public\.equipe_metodo\(\) then/);
    expect(corpo("registrar_consulta_metodo")).toMatch(/if not public\.equipe_metodo\(\) then/);
    expect(corpo("responder_checkin_semanal")).toMatch(/v_a\.user_id is distinct from auth\.uid\(\)/);
    expect(corpo("responder_checkin_semanal")).toMatch(/if public\.sessao_simulada\(\) then/);
    expect(corpo("consulta_aberta_do_aluno")).toMatch(/a\.user_id = auth\.uid\(\)/);
    expect(corpo("consulta_aberta_do_aluno")).toMatch(/if public\.sessao_simulada\(\) then/);
    // O motivo do chamado do alerta não diz o que o aluno respondeu.
    expect(corpo("responder_checkin_semanal")).not.toMatch(/'[^']*(dor|sono|joelho)[^']*' \|\| v_id/i);
  });

  it("o leitor acha a academia lendo (a trava trava)", () => {
    const plantado = [
      ...textos,
      `alter policy "leitura" on public.checkins_semanais using (public.is_org_staff((select auth.uid()), organization_id) or ((select public.equipe_metodo()) and public.aluno_no_metodo(aluno_id)));`,
    ];
    const termos = dividir(regrasVigentes(plantado, "public.checkins_semanais").get("leitura")!.using!, "or");
    expect(termos.filter((t) => DA_ACADEMIA.test(t)).length).toBe(1);
  });
});
