import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * A Ronda da recepção nunca recebe tarefa de saúde (Ronda Diária, 25/11/2026).
 * A geração só lê os três tipos de retenção da academia (nunca a do mentor)
 * e confere tarefa_de_saude() de novo, para o caso de a lista crescer.
 */
const sql = readFileSync(join(__dirname, "..", "..", "supabase", "migrations", "20261468010000_ronda_geracao.sql"), "utf8");

describe("Ronda Diária sem saúde", () => {
  it("só lê os tipos de retenção e exclui a tarefa de saúde", () => {
    const tipos = [...sql.matchAll(/t\.tipo\s*=\s*'([a-z_]+)'/g)].map((m) => m[1]).sort();
    expect([...new Set(tipos)]).toEqual(["cobranca", "engajamento_baixo", "inercia"]);
    expect(sql).toMatch(/not public\.tarefa_de_saude\(t\.tipo::text\)/);
    expect(sql).toMatch(/t\.dono\s*=\s*'academia'/);
  });
});
