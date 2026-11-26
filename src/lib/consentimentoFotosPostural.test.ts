import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  TEXTO_CONSENTIMENTO_FOTOS_POSTURAL,
  VERSAO_CONSENTIMENTO_FOTOS_POSTURAL,
  textoCanonicoFotosPostural,
} from "./consentimentoFotosPostural";

/**
 * O consentimento das fotos da avaliação postural (25/11/2026) segue a prova
 * do consentimento (20261410010000): a versão vigente do app é a do banco, e
 * o SHA-256 do texto que o aluno lê está em `hash_texto_consentimento`, na
 * linha `fotos_postural@<versão>`. Mudou o texto sem a versão e a linha nova,
 * este teste falha.
 */
const MIGRATIONS = join(__dirname, "..", "..", "supabase", "migrations");
const migrations = readdirSync(MIGRATIONS).filter((n) => n.endsWith(".sql")).sort();
const ler = (n: string) => readFileSync(join(MIGRATIONS, n), "utf8");

function ultimaDefinicao(funcao: string): string {
  const re = new RegExp(String.raw`create or replace function public\.${funcao}\([\s\S]*?\n\$\$;`, "g");
  let achada = "";
  for (const m of migrations) for (const d of ler(m).match(re) ?? []) achada = d;
  return achada;
}

describe("consentimento das fotos da avaliação postural", () => {
  it("a versão do app é a que o banco tem como vigente", () => {
    const def = ultimaDefinicao("versao_consentimento_fotos_postural");
    expect(def, "a função existe nas migrations").not.toBe("");
    expect(/\$\$\s*select '([^']+)'::text\s*\$\$/.exec(def)?.[1]).toBe(VERSAO_CONSENTIMENTO_FOTOS_POSTURAL);
  });

  it("o hash do texto está na tabela do banco", () => {
    const tabela = ultimaDefinicao("hash_texto_consentimento");
    const linha = new RegExp(
      String.raw`when 'fotos_postural@${VERSAO_CONSENTIMENTO_FOTOS_POSTURAL.replace(/\./g, "\\.")}' then '([0-9a-f]{64})'`,
    ).exec(tabela);
    expect(linha, "texto novo pede a linha nova em hash_texto_consentimento").not.toBeNull();
    expect(linha![1]).toBe(createHash("sha256").update(textoCanonicoFotosPostural(), "utf8").digest("hex"));
  });

  it("as linhas antigas da tabela continuam lá", () => {
    const tabela = ultimaDefinicao("hash_texto_consentimento");
    for (const p of ["saude@2026-09-23", "biometria@2026-10-03", "ia_anamnese@2026-09-23.4", "ia_chat@2026-09-23.4"]) {
      expect(tabela).toContain(`'${p}'`);
    }
  });

  it("o texto diz o que fica, quem vê, e que retirar apaga as fotos", () => {
    const t = TEXTO_CONSENTIMENTO_FOTOS_POSTURAL.join(" ");
    expect(t).toMatch(/rosto/);
    expect(t).toMatch(/retirar/);
    expect(t).toMatch(/apagad/);
    expect(t).toMatch(/medidas/);
  });
});
