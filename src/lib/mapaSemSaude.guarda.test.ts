import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import { perguntasDoTamanho } from "./mapa/conteudo";

/**
 * Mapa ARKE (especificação de 25/11/2026): nenhuma resposta de saúde fora de
 * `mapa_respostas`. A recepção lê `mapas` (a data e o caminho) e nunca as
 * respostas nem as notas do Check de Rota.
 *
 * Trava:
 * - `mapas` só com as colunas que não são de saúde (nada de jsonb de respostas);
 * - as perguntas de cada tamanho no banco são as do app;
 * - só `consultasMapa.ts` lê `mapa_respostas`, e as telas da equipe só pedem as
 *   respostas com `veSaude`;
 * - o item da Ronda e a tarefa do Check de Rota têm motivo neutro;
 * - a edge function do link grava só pela função do banco.
 */
const RAIZ = join(__dirname, "..", "..");
const MIGRATIONS = join(RAIZ, "supabase", "migrations");
const migrations = readdirSync(MIGRATIONS).filter((n) => n.endsWith(".sql")).sort();
const ler = (...p: string[]) => readFileSync(join(...p), "utf8");
const todasMigrations = () => migrations.map((m) => ler(MIGRATIONS, m)).join("\n");

function ultimaDefinicao(funcao: string): string {
  const re = new RegExp(String.raw`create or replace function public\.${funcao}\([\s\S]*?\n\$\$;`, "g");
  let achada = "";
  for (const m of migrations) for (const d of ler(MIGRATIONS, m).match(re) ?? []) achada = d;
  return achada;
}

function arquivos(dir: string): string[] {
  return readdirSync(dir).flatMap((nome) => {
    const c = join(dir, nome);
    return statSync(c).isDirectory() ? arquivos(c) : /\.tsx?$/.test(nome) && !/\.test\.tsx?$/.test(nome) ? [c] : [];
  });
}

const COLUNAS_PERMITIDAS = [
  "id", "organization_id", "aluno_id", "lead_id", "versao_conteudo", "tamanho", "origem", "respondido_em", "respondido_por",
  "caminho", "primeira_conquista", "faixa_idade", "primeiro_check", "aceite_versao", "aceite_sha256", "aceite_user_agent", "aceite_em",
];

describe("Mapa ARKE: nenhuma resposta de saúde fora de mapa_respostas", () => {
  it("a tabela mapas tem só as colunas que não são de saúde", () => {
    const sql = todasMigrations();
    const corpo = /create table public\.mapas \(([\s\S]*?)\n\);/.exec(sql)?.[1] ?? "";
    expect(corpo, "a tabela existe").not.toBe("");
    const colunas = corpo
      .split("\n")
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith("--") && !l.startsWith("constraint"))
      .map((l) => l.split(/\s+/)[0]);
    expect(colunas.sort()).toEqual([...COLUNAS_PERMITIDAS].sort());
    expect(corpo).not.toMatch(/jsonb/);
    // Só o alvo novo (o lead comercial do Método direto, 20261478), que não é resposta.
    const novas = [...sql.matchAll(/alter table public\.mapas\s+add column (\w+)/g)].map((m) => m[1]);
    expect(novas).toEqual(["lead_comercial_id"]);
  });

  it("as perguntas de cada tamanho no banco são as do app", () => {
    const def = ultimaDefinicao("perguntas_do_mapa");
    for (const t of ["essencial", "padrao"] as const) {
      const lista = new RegExp(`when '${t}' then array\\[([^\\]]+)\\]`).exec(def)?.[1].split(",").map((n) => Number(n.trim()));
      expect(lista, t).toEqual(perguntasDoTamanho(t).map((p) => p.n));
    }
    expect(def).toMatch(/when 'completo' then array\(select generate_series\(1, 40\)\)/);
  });

  it("só consultasMapa.ts lê mapa_respostas; as telas da equipe pedem as respostas com veSaude", () => {
    const fontes = arquivos(join(RAIZ, "src"));
    const leem = fontes.filter((f) => /from\("mapa_respostas"\)/.test(ler(f))).map((f) => relative(RAIZ, f).replace(/\\/g, "/"));
    expect(leem).toEqual(["src/components/mapa/consultasMapa.ts"]);
    for (const tela of ["src/components/admin/MapaDoAluno.tsx", "src/components/admin/MapearVisitante.tsx"]) {
      const codigo = ler(RAIZ, tela);
      const chamadas = codigo.match(/useRespostasDoMapa\([^)]*\)/g) ?? [];
      expect(chamadas.length, tela).toBeGreaterThan(0);
      for (const c of chamadas) expect(c, tela).toMatch(/veSaude/);
    }
  });

  it("o item do Check de Rota e a tarefa de ajuste têm motivo neutro, sem respostas nem notas", () => {
    const geracao = ultimaDefinicao("gerar_ronda_do_dia");
    const trecho = geracao.slice(geracao.indexOf("'check_rota'"), geracao.indexOf("do nothing", geracao.indexOf("'check_rota'")));
    expect(trecho).toMatch(/'Check de Rota de '/);
    expect(trecho).not.toMatch(/mapa_respostas|respostas|prioridade/);
    const registro = ultimaDefinicao("registrar_check_rota");
    const motivo = /'Check de Rota de ' \|\| v_marco \|\| ' dias: ajustar o plano com o aluno'/.exec(registro);
    expect(motivo, "o motivo da tarefa é fixo").not.toBeNull();
    expect(ultimaDefinicao("pode_ver_item_ronda")).toMatch(/when _fase = 'check_rota'\s+then m\.role = 'gestor' or \(m\.role = 'professor' and _responsavel_id = auth\.uid\(\)\)/);
  });

  it("a edge function do link grava só pela função do banco", () => {
    const codigo = ler(RAIZ, "supabase", "functions", "mapa-publico", "index.ts");
    expect(codigo).toMatch(/rpc\("gravar_mapa_publico"/);
    expect(codigo).not.toMatch(/from\("(mapas|mapa_respostas|leads)"\)/);
  });

  it("aluno do Método: a academia não lê as respostas nem as notas (são do mentor, como a anamnese)", () => {
    const sql = todasMigrations();
    for (const tabela of ["mapa_respostas", "mapa_check_rota"]) {
      const re = new RegExp(String.raw`create policy leitura on public\.${tabela} for select to authenticated\s+using \(([\s\S]*?)\n  \);`);
      const corpo = re.exec(sql)?.[1] ?? "";
      expect(corpo, `a regra de leitura de ${tabela}`).not.toBe("");
      const ramo = corpo.split(/\n {4}or /).find((r) => r.includes("atende_saude")) ?? "";
      expect(ramo, `${tabela}: atende_saude sem excluir o Método`).toMatch(/not exists[\s\S]*aluno_no_metodo/);
    }
    const ficha = ler(RAIZ, "src", "components", "admin", "AlunoPerfilSheet.tsx");
    expect(ficha).toMatch(/<MapaDoAluno[^>]*veSaude=\{veSaude && !doMetodo\}/);
  });
});
