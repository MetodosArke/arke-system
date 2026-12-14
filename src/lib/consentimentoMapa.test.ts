import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  LINHA_ACEITE_MAPA,
  LINHA_ACEITE_MAPA_DIA,
  VERSAO_ACEITE_MAPA,
  VERSAO_ACEITE_MAPA_DIA,
  linhaDoAceite,
  linhaDoAceiteDoDia,
  textoCanonicoMapa,
  textoCanonicoMapaDia,
} from "./consentimentoMapa";

/**
 * O aceite do Mapa ARKE pelo botão "Começar" (25/11/2026) segue a prova do
 * consentimento (20261410010000): a versão do app é a do banco, e o SHA-256 da
 * linha (com {academia}) está em `hash_texto_consentimento`, em `mapa@<versão>`.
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

describe("o aceite do Mapa ARKE", () => {
  it("a versão do app é a do banco", () => {
    const def = ultimaDefinicao("versao_aceite_mapa");
    expect(/\$\$\s*select '([^']+)'::text\s*\$\$/.exec(def)?.[1]).toBe(VERSAO_ACEITE_MAPA);
  });

  it("o hash da linha está na tabela, e as linhas antigas continuam", () => {
    const tabela = ultimaDefinicao("hash_texto_consentimento");
    const linha = new RegExp(String.raw`when 'mapa@${VERSAO_ACEITE_MAPA}' then '([0-9a-f]{64})'`).exec(tabela);
    expect(linha, "texto novo pede a linha nova").not.toBeNull();
    expect(linha![1]).toBe(createHash("sha256").update(textoCanonicoMapa(), "utf8").digest("hex"));
    for (const p of ["saude@2026-09-23", "biometria@2026-10-03", "ia_anamnese@2026-09-23.4", "ia_chat@2026-09-23.4", "fotos_postural@2026-11-25"]) {
      expect(tabela).toContain(`'${p}'`);
    }
  });

  it("a linha diz que inclui saúde e contato, e leva o nome da academia", () => {
    expect(LINHA_ACEITE_MAPA).toMatch(/saúde/);
    expect(LINHA_ACEITE_MAPA).toMatch(/entrar em contato/);
    expect(linhaDoAceite("Ponto Alto")).toBe(
      "Ao começar, você concorda que a Ponto Alto use as suas respostas, incluindo as de saúde, para montar o seu acompanhamento e entrar em contato.",
    );
  });

  // O dia de avaliações numa academia parceira (20261486010000): versão própria.
  it("o aceite do dia: a versão do banco e o hash da linha com a parceira", () => {
    const def = ultimaDefinicao("versao_aceite_mapa_dia");
    expect(/\$\$\s*select '([^']+)'::text\s*\$\$/.exec(def)?.[1]).toBe(VERSAO_ACEITE_MAPA_DIA);
    const tabela = ultimaDefinicao("hash_texto_consentimento");
    const linha = new RegExp(String.raw`when 'mapa@${VERSAO_ACEITE_MAPA_DIA.replace(/\./g, "\\.")}' then '([0-9a-f]{64})'`).exec(tabela);
    expect(linha, "texto novo pede a linha nova").not.toBeNull();
    expect(linha![1]).toBe(createHash("sha256").update(textoCanonicoMapaDia(), "utf8").digest("hex"));
    expect(tabela).toContain(`'mapa@${VERSAO_ACEITE_MAPA}'`);
  });

  it("a linha do dia diz que a parceira vê o nome e a adesão, e nada de saúde", () => {
    expect(LINHA_ACEITE_MAPA_DIA.startsWith(LINHA_ACEITE_MAPA)).toBe(true);
    const linha = linhaDoAceiteDoDia("ArkeFit", "Academia Bairro");
    expect(linha).toMatch(/Academia Bairro, parceira da ArkeFit nesta avaliação, verá só o seu nome/);
    expect(linha).toMatch(/se você aderiu ao Método ARKE; as respostas e a postura ficam só com a ArkeFit\.$/);
  });
});
