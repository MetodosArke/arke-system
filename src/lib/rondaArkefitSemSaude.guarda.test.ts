import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * A Ronda da ArkeFit não carrega saúde (CRM da Visão Master, 27/11/2026). O
 * aluno do Método direto entra só com o nome, o telefone e um motivo neutro
 * ("Adesão ao Método há 30 dias"): a geração não lê anamnese, avaliação,
 * check-in, PAR-Q, tarefa (que pode ser de saúde) nem observação. E a rotina
 * não engole erro (a lição da revisão da Ronda das academias).
 */
const MIGRATIONS = join(__dirname, "..", "..", "supabase", "migrations");
const sqls = readdirSync(MIGRATIONS)
  .filter((f) => f.endsWith(".sql"))
  .sort()
  .map((f) => readFileSync(join(MIGRATIONS, f), "utf8").replace(/\r\n/g, "\n"));

function ultimaDefinicao(nome: string): string {
  const re = new RegExp(String.raw`create\s+or\s+replace\s+function\s+public\.${nome}\s*\([\s\S]*?\n\$\$;`, "g");
  let ultima = "";
  for (const t of sqls) for (const m of t.match(re) ?? []) ultima = m;
  return ultima;
}

const semComentarios = (sql: string) => sql.replace(/--[^\n]*/g, "");

const PROIBIDAS = [
  "anamnese_acolhimento",
  "avaliacoes_fisicas",
  "checkins",
  "aluno_parq",
  "tarefas",
  "aluno_observacoes",
  "registro_treino",
  "registro_treino_bem_estar",
  "aluno_progressao_bloqueada",
  "sentinela_anamnese",
  "dietas",
];

/** O que a geração lê de saúde, ou como o aluno entra fora do Método direto. */
function problemas(definicao: string): string[] {
  const d = semComentarios(definicao).toLowerCase();
  const achados = PROIBIDAS.filter((t) => new RegExp(String.raw`\bpublic\.${t}\b`).test(d)).map((t) => `lê ${t}`);
  if (/\.(objetivo|observacoes)\b/.test(d)) achados.push("lê objetivo ou observações do aluno");
  // Todo item de aluno vem da organização do Método direto.
  const insercoesDeAluno = [...d.matchAll(/insert into public\.ronda_arkefit_itens \([^)]*\baluno_id\b[^;]*;/g)].map((m) => m[0]);
  for (const i of insercoesDeAluno) if (!/metodo_direto/.test(i)) achados.push("item de aluno fora do Método direto");
  return achados;
}

describe("a Ronda da ArkeFit sem saúde", () => {
  const gerar = ultimaDefinicao("gerar_ronda_arkefit");

  it("a geração existe e não lê saúde; o aluno entra só pela organização do Método direto", () => {
    expect(gerar, "a definição foi achada").not.toBe("");
    expect(problemas(gerar)).toEqual([]);
  });

  it("a rotina não engole erro e registra a execução", () => {
    const rodar = semComentarios(ultimaDefinicao("rodar_ronda_arkefit")).toLowerCase();
    expect(rodar).toMatch(/perform public\.gerar_ronda_arkefit\(current_date\);/);
    expect(rodar).toMatch(/perform public\.registrar_execucao_agendada\('arke-ronda-arkefit', true\);/);
    expect(rodar).not.toMatch(/\bexception\b/);
  });

  it("toda inserção da geração tem on conflict com o predicado do índice", () => {
    const d = semComentarios(gerar).toLowerCase();
    const insercoes = [...d.matchAll(/insert into public\.ronda_arkefit_itens[^;]*;/g)].map((m) => m[0]);
    expect(insercoes.length).toBeGreaterThanOrEqual(11);
    for (const i of insercoes) {
      expect(i).toMatch(/on conflict \(data, fase, (lead_id|organization_id|aluno_id)\) where \1 is not null do nothing/);
    }
  });

  it("o leitor acha a leitura de saúde (a trava trava)", () => {
    expect(problemas(gerar.replace("from public.alunos a", "from public.alunos a join public.anamnese_acolhimento an on an.aluno_id = a.id"))).toContain(
      "lê anamnese_acolhimento",
    );
  });
});
