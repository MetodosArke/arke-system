import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  apagarFotosQueSobraram,
  type PastaFotosPostural,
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

describe("a retirada e as fotos que sobraram", () => {
  it("revogar_fotos_postural devolve os caminhos de todas as leituras, não só das marcadas", () => {
    const def = ultimaDefinicao("revogar_fotos_postural");
    const retorno = def.slice(def.indexOf("return query"));
    expect(retorno, "o retorno não filtra por fotos_guardadas").not.toMatch(/fotos_guardadas/);
    expect(retorno).toMatch(/where l\.aluno_id = _aluno_id/);
  });

  function pastaFalsa(arquivos: string[], falhaRemover = false) {
    const removidos: string[] = [];
    const pasta: PastaFotosPostural = {
      list: async (prefixo) => {
        const nomes = new Map<string, boolean>();
        for (const a of arquivos) {
          if (!a.startsWith(prefixo + "/")) continue;
          const resto = a.slice(prefixo.length + 1).split("/");
          nomes.set(resto[0], resto.length === 1);
        }
        return { data: [...nomes].map(([name, arquivo]) => ({ name, id: arquivo ? "id-" + name : null })), error: null };
      },
      remove: async (caminhos) => {
        if (falhaRemover) return { error: new Error("rede") };
        removidos.push(...caminhos);
        return { error: null };
      },
    };
    return { pasta, removidos };
  }

  it("lista as pastas das leituras e apaga as vistas de cada uma", async () => {
    const { pasta, removidos } = pastaFalsa(["o/a/l1/frente.jpg", "o/a/l1/costas.jpg", "o/a/l2/perfil_direito.jpg", "o/b/l3/frente.jpg"]);
    expect(await apagarFotosQueSobraram(pasta, "o", "a")).toBe(3);
    expect(removidos.sort()).toEqual(["o/a/l1/costas.jpg", "o/a/l1/frente.jpg", "o/a/l2/perfil_direito.jpg"]);
  });

  it("sem fotos, não chama a remoção; com falha, lança", async () => {
    const vazia = pastaFalsa([]);
    expect(await apagarFotosQueSobraram(vazia.pasta, "o", "a")).toBe(0);
    await expect(apagarFotosQueSobraram(pastaFalsa(["o/a/l1/frente.jpg"], true).pasta, "o", "a")).rejects.toThrow(/apagar/);
  });
});
