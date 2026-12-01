import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * A academia parceira (Módulo Parceiro, 01/12/2026) vê só o comercial dos
 * indicados: nome, datas, etapa e valores. Nunca saúde, respostas do Mapa nem
 * postura, e nunca o lead comercial inteiro.
 *
 * - as telas da parceira não leem tabela nenhuma: só as três funções dela;
 * - as funções conferem a gestão da parceira na primeira linha e não tocam em
 *   `mapas`, `mapa_respostas`, `leituras_posturais`, `anamnese*` nem na
 *   avaliação física;
 * - as regras de leitura de `leads_comerciais`, `mapas`, `mapa_respostas`,
 *   `leituras_posturais` e `comissoes_parceira` não abrem nada à parceira.
 */
const RAIZ = join(__dirname, "..", "..");
const ler = (...p: string[]) => readFileSync(join(RAIZ, ...p), "utf8").replace(/\r\n/g, "\n");
const MIGRATIONS = join(RAIZ, "supabase", "migrations");
const sqls = readdirSync(MIGRATIONS).filter((n) => n.endsWith(".sql")).sort().map((n) => readFileSync(join(MIGRATIONS, n), "utf8").replace(/\r\n/g, "\n"));
const semComentario = (t: string) => t.replace(/--[^\n]*/g, "");

function ultimaDefinicao(funcao: string): string {
  const re = new RegExp(String.raw`create or replace function public\.${funcao}\([\s\S]*?\n\$\$;`, "g");
  let achada = "";
  for (const s of sqls) for (const d of s.match(re) ?? []) achada = d;
  return achada;
}

/** A última regra de leitura de uma tabela. */
function ultimaLeitura(tabela: string): string {
  const re = new RegExp(String.raw`create policy leitura on public\.${tabela} for select[\s\S]*?\);\n`, "g");
  let achada = "";
  for (const s of sqls) for (const d of s.match(re) ?? []) achada = d;
  return achada;
}

const TELAS = [
  ["src", "pages", "admin", "ParceiraIndicados.tsx"],
  ["src", "pages", "admin", "ParceiraGanhos.tsx"],
  ["src", "pages", "admin", "ParceiraDias.tsx"],
  ["src", "pages", "admin", "ParceiraVitrine.tsx"],
  ["src", "hooks", "useParceira.ts"],
];
const FUNCOES_DA_PARCEIRA = ["indicados_da_parceira", "dias_da_parceira", "ganhos_da_parceira"];
const SAUDE = /\b(mapas|mapa_respostas|leituras_posturais|anamnese\w*|avaliacoes_fisicas|registro_treino_bem_estar|conferencias_posturais|dietas|treinos)\b/;

describe("a parceira não lê saúde nem o lead comercial", () => {
  it("as telas da parceira não leem tabela: só as funções dela", () => {
    for (const t of TELAS) {
      const codigo = ler(...t);
      expect(codigo, t.join("/")).not.toMatch(/\.from\(/);
      const rpcs = [...codigo.matchAll(/\.rpc\("(\w+)"/g)].map((m) => m[1]);
      expect(rpcs.filter((r) => !FUNCOES_DA_PARCEIRA.includes(r)), t.join("/")).toEqual([]);
    }
  });

  it("cada função confere a gestão da parceira primeiro e não toca em saúde", () => {
    for (const f of FUNCOES_DA_PARCEIRA) {
      const def = semComentario(ultimaDefinicao(f));
      expect(def, f).toMatch(/security definer/);
      const corpo = def.slice(def.indexOf("begin"));
      expect(corpo.indexOf("public.gestao_da_parceira(_organization_id)"), f).toBeGreaterThan(0);
      expect(corpo.indexOf("public.gestao_da_parceira(_organization_id)"), f).toBeLessThan(corpo.indexOf("return query"));
      expect(def, f).not.toMatch(SAUDE);
      // Do lead, só o nome, as datas, a etapa (o status) e o vínculo com o dia e o aluno.
      const colunasDoLead = [...def.matchAll(/\bl\.(\w+)/g)].map((m) => m[1]);
      expect([...new Set(colunasDoLead)].filter((c) => !["id", "nome", "created_at", "dia_avaliacao_id", "status", "status_desde", "aluno_id", "parceira_id"].includes(c)), f).toEqual([]);
    }
    const gestao = ultimaDefinicao("gestao_da_parceira");
    expect(gestao).toMatch(/m\.user_id = auth\.uid\(\)\s+and m\.organization_id = _organization_id\s+and m\.role = 'gestor'\s+and m\.status = 'active'\s+and o\.parceira/);
  });

  it("as regras de leitura da saúde e do lead não abrem nada à parceira", () => {
    for (const tabela of ["leads_comerciais", "mapas", "mapa_respostas", "leituras_posturais", "dias_de_avaliacao"]) {
      const regra = ultimaLeitura(tabela) || sqls.join("\n").match(new RegExp(String.raw`policy[^;]*on public\.${tabela}[^;]*;`, "g"))?.join("\n") || "";
      expect(regra, tabela).not.toBe("");
      expect(regra, tabela).not.toMatch(/parceira/);
    }
    // A leitura postural do lead comercial é da área Comercial, e o atende_saude da academia não a alcança.
    expect(ultimaLeitura("leituras_posturais")).toMatch(/\(lead_comercial_id is null and public\.atende_saude\(organization_id\)\)/);
    // As comissões e os repasses são só do servidor (a parceira lê pelas funções).
    const todas = sqls.join("\n");
    expect(todas).toMatch(/revoke all on public\.comissoes_parceira from anon, authenticated;/);
    expect(todas).toMatch(/revoke all on public\.repasses_parceira from anon, authenticated;/);
    expect(todas).not.toMatch(/create policy \w+ on public\.(comissoes_parceira|repasses_parceira)/);
  });

  it("o leitor acha a função que passa a ler saúde (a trava trava)", () => {
    const def = ultimaDefinicao("indicados_da_parceira").replace("from public.leads_comerciais l", "from public.leads_comerciais l join public.mapas m on m.lead_comercial_id = l.id");
    expect(def).toMatch(SAUDE);
  });
});
