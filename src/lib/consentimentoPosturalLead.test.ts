import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { LINHA_ACEITE_POSTURAL_LEAD, VERSAO_ACEITE_POSTURAL_LEAD, linhaDoAceitePosturalLead, textoCanonicoPosturalLead } from "./consentimentoPosturalLead";

/**
 * O aceite da Leitura Postural do visitante pelo botão (02/12/2026) segue a
 * prova do consentimento (20261410010000), como o do Mapa: a versão do app é a
 * do banco, e o SHA-256 da linha (com {academia}) está em
 * `hash_texto_consentimento`, em `postural_lead@<versão>`.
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

describe("o aceite da Leitura Postural do visitante", () => {
  it("a versão do app é a do banco, e o gatilho carimba por ela", () => {
    const def = ultimaDefinicao("versao_aceite_postural_lead");
    expect(/\$\$\s*select '([^']+)'::text\s*\$\$/.exec(def)?.[1]).toBe(VERSAO_ACEITE_POSTURAL_LEAD);
    const gatilho = ultimaDefinicao("carimbar_leitura_postural");
    expect(gatilho).toMatch(/new\.aceite_versao := public\.versao_aceite_postural_lead\(\)/);
    expect(gatilho).toMatch(/hash_texto_consentimento\('postural_lead', new\.aceite_versao\)/);
    expect(gatilho).toMatch(/navegador_da_requisicao\(\)/);
  });

  it("o hash da linha está na tabela, e as linhas antigas continuam", () => {
    const tabela = ultimaDefinicao("hash_texto_consentimento");
    const linha = new RegExp(String.raw`when 'postural_lead@${VERSAO_ACEITE_POSTURAL_LEAD}' then '([0-9a-f]{64})'`).exec(tabela);
    expect(linha, "texto novo pede a linha nova").not.toBeNull();
    expect(linha![1]).toBe(createHash("sha256").update(textoCanonicoPosturalLead(), "utf8").digest("hex"));
    for (const p of ["saude@2026-09-23", "biometria@2026-10-03", "ia_anamnese@2026-09-23.4", "ia_chat@2026-09-23.4", "fotos_postural@2026-11-25", "mapa@2026-11-25"]) {
      expect(tabela).toContain(`'${p}'`);
    }
  });

  it("a linha diz que nenhuma foto fica, e leva o nome da academia", () => {
    expect(LINHA_ACEITE_POSTURAL_LEAD).toMatch(/sem nenhuma foto/);
    expect(linhaDoAceitePosturalLead("Ponto Alto")).toContain("que a Ponto Alto leia a sua postura");
  });
});
