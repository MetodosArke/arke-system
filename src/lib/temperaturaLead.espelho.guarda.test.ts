import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { PESOS_TEMPERATURA } from "./temperaturaLead";

/**
 * A temperatura do lead tem dois lados (CRM da Visão Master, 27/11/2026): a
 * regra pura da tela (`src/lib/temperaturaLead.ts`) e o espelho em SQL que a
 * rotina da Ronda usa (`temperatura_lead_comercial()` e
 * `faixa_temperatura_lead()`). Cada peso no SQL leva o comentário com o
 * caminho dele em `PESOS_TEMPERATURA` (`-- etapa.novo`); esta guarda falha se
 * um peso mudar de um lado só, faltar ou sobrar. Os casos de
 * `CASOS_TEMPERATURA` rodam também em SQL na prova (docs/registro/comercial.md).
 */
const MIGRATIONS = join(__dirname, "..", "..", "supabase", "migrations");
const sqls = readdirSync(MIGRATIONS)
  .filter((f) => f.endsWith(".sql"))
  .sort()
  .map((f) => readFileSync(join(MIGRATIONS, f), "utf8").replace(/\r\n/g, "\n"));

function ultimaDefinicao(nome: string, textos: string[] = sqls): string {
  const re = new RegExp(String.raw`create\s+or\s+replace\s+function\s+public\.${nome}\s*\([\s\S]*?\n\$\$;`, "g");
  let ultima = "";
  for (const t of textos) for (const m of t.match(re) ?? []) ultima = m;
  return ultima;
}

/** Os pesos achados no SQL: `<número> ... -- <caminho>` no fim da linha. */
function pesosDoSql(definicoes: string): Record<string, number> {
  const pesos: Record<string, number> = {};
  for (const m of definicoes.matchAll(/(-?\d+)\)?;?\s*--\s*([a-zA-Z0-9]+(?:\.[a-zA-Z0-9]+)?)\s*$/gm)) {
    if (m[2] in pesos) throw new Error(`peso repetido no SQL: ${m[2]}`);
    pesos[m[2]] = Number(m[1]);
  }
  return pesos;
}

/** `PESOS_TEMPERATURA` achatado, sem a versão. */
function pesosDoTs(): Record<string, number> {
  const planos: Record<string, number> = {};
  for (const [chave, valor] of Object.entries(PESOS_TEMPERATURA)) {
    if (chave === "versao") continue;
    if (typeof valor === "number") planos[chave] = valor;
    else for (const [sub, v] of Object.entries(valor)) planos[`${chave}.${sub}`] = v as number;
  }
  return planos;
}

describe("a temperatura em SQL é a mesma da tela", () => {
  const definicoes = () => `${ultimaDefinicao("temperatura_lead_comercial")}\n${ultimaDefinicao("faixa_temperatura_lead")}`;

  it("as duas funções existem e citam a versão dos pesos", () => {
    expect(ultimaDefinicao("temperatura_lead_comercial")).not.toBe("");
    expect(ultimaDefinicao("faixa_temperatura_lead")).not.toBe("");
    expect(ultimaDefinicao("temperatura_lead_comercial")).toMatch(new RegExp(`Pesos versão ${PESOS_TEMPERATURA.versao}\\b`));
  });

  it("cada peso do SQL é o do TS, sem faltar nem sobrar", () => {
    expect(pesosDoSql(definicoes())).toEqual(pesosDoTs());
  });

  it("os dias contam em Brasília", () => {
    const d = ultimaDefinicao("temperatura_lead_comercial");
    expect(d).toMatch(/_agora at time zone 'America\/Sao_Paulo'/);
    expect(d).toMatch(/_ultimo_contato at time zone 'America\/Sao_Paulo'/);
    expect(d).toMatch(/_status_desde at time zone 'America\/Sao_Paulo'/);
    expect(d).toMatch(/least\(100, greatest\(0, v_pontos\)\)/);
  });

  it("o leitor acha o peso trocado de um lado só (a trava trava)", () => {
    const trocado = definicoes().replace("then 25 -- etapa.qualificacao", "then 30 -- etapa.qualificacao");
    expect(pesosDoSql(trocado)).not.toEqual(pesosDoTs());
    const sumido = definicoes().replace(/ -- indicacao\s*$/m, "");
    expect(Object.keys(pesosDoSql(sumido))).not.toContain("indicacao");
  });
});
