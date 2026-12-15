import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { validarMapaPublico } from "../../../supabase/functions/mapa-publico/validar";

/**
 * O conteúdo do Mapa ARKE mora em `src/lib/mapa/conteudo.ts` e a edge function
 * do link usa um espelho dele (o Deno não importa de `src/`). O espelho tem de
 * ser o mesmo arquivo, byte a byte (fora a quebra de linha); senão o link
 * aceitaria uma pergunta ou um peso que o app já trocou.
 */
const RAIZ = join(__dirname, "..", "..", "..");
const ler = (...p: string[]) => readFileSync(join(RAIZ, ...p), "utf8").replace(/\r\n/g, "\n");

describe("o espelho do conteúdo na edge function", () => {
  it("é igual ao do app", () => {
    expect(ler("supabase", "functions", "mapa-publico", "conteudo.ts")).toBe(ler("src", "lib", "mapa", "conteudo.ts"));
  });

  it("o conteúdo não importa nada (o Deno lê o mesmo texto)", () => {
    expect(ler("src", "lib", "mapa", "conteudo.ts")).not.toMatch(/^import /m);
  });

  it("a função está no config.toml sem JWT e entra por servir", () => {
    expect(ler("supabase", "config.toml")).toMatch(/\[functions\.mapa-publico\]\nverify_jwt = false/);
    expect(ler("supabase", "functions", "mapa-publico", "index.ts")).toMatch(/servir\("mapa-publico"/);
  });
});

describe("o pedido do link", () => {
  const essencial = { 1: [2], 4: [3, 0], 9: [1], 12: [1], 41: [0], 15: [1], 18: [1], 23: [0], 28: [1], 33: [1], 37: [0] };
  const pedido = (extra: Record<string, unknown> = {}) => ({ slug: "ponto-alto", nome: " Ana  Lima ", telefone: "(11) 98888-7777", respostas: essencial, ...extra });

  it("o caminho e a conquista saem da pergunta 4, não do navegador", () => {
    const r = validarMapaPublico(pedido({ caminho: "Outro" }));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.pedido).toMatchObject({ nome: "Ana Lima", telefone: "11988887777", faixa: 2, caminho: "Alívio de dores", conquista: 2 });
  });

  it("menor de 18 encerra com o recado do responsável", () => {
    expect(validarMapaPublico(pedido({ respostas: { ...essencial, 1: [0] } }))).toEqual({
      ok: false,
      erro: "Responda junto com a equipe, com o seu responsável.",
      menor: true,
    });
  });

  it("recusa pergunta fora da Essencial, opção inexistente, marca demais e resposta faltando", () => {
    expect(validarMapaPublico(pedido({ respostas: { ...essencial, 2: [0] } })).ok).toBe(false);
    expect(validarMapaPublico(pedido({ respostas: { ...essencial, 23: [9] } })).ok).toBe(false);
    expect(validarMapaPublico(pedido({ respostas: { ...essencial, 4: [0, 1, 2] } })).ok).toBe(false);
    expect(validarMapaPublico(pedido({ respostas: { ...essencial, 9: [0, 1] } })).ok).toBe(false);
    const { 37: _semA37, ...semUma } = essencial;
    expect(validarMapaPublico(pedido({ respostas: semUma }))).toMatchObject({ ok: false, erro: "Responda todas as perguntas." });
  });

  it("nome, telefone e o link", () => {
    expect(validarMapaPublico(pedido({ nome: "A" })).ok).toBe(false);
    expect(validarMapaPublico(pedido({ telefone: "98888" })).ok).toBe(false);
    expect(validarMapaPublico(pedido({ slug: "../x" })).ok).toBe(false);
  });
});
