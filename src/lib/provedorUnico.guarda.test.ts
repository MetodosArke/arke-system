import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Só o adaptador fala com o Asaas (degrau 2 do motor de pagamentos; plano
 * docs/superpowers/plans/2026-12-09-interface-provedor.md, Task 10).
 *
 * Trocar de provedor, ou ter dois, só é possível se a conversa com a API de
 * cobrança morar num lugar. O sinal de quem fala direto é o cabeçalho
 * `access_token` do Asaas fora de `_shared/pagamentos/`. A lista abaixo é o que
 * ainda falta migrar, com o motivo; ela só encolhe. Arquivo novo que fala
 * direto reprova: use o adaptador.
 */
const FUNCOES = join(__dirname, "..", "..", "supabase", "functions");

const AINDA_FALAM_DIRETO: Record<string, string> = {
  "academia-criar-matricula/fluxo.ts": "Task 5 (assinatura com split): espera o Asaas liberar o split no sandbox",
  "academia-criar-matricula/index.ts": "Task 5 (assinatura com split)",
  "asaas-assinatura-ciclo/fluxo.ts": "Task 5 (assinatura com split)",
  "asaas-create-subscription/index.ts": "Task 5 (assinatura com split)",
  "metodo-assinar/index.ts": "Task 5 (assinatura com split)",
  "parceira-repasse-transferir/index.ts": "Task 9 (repasse da parceira, transferência com carteira)",
  "nfse-emitir/fluxo.ts": "exceção de cadastro: nota fiscal, não é cobrança",
  "asaas-conta-academia/fluxo.ts": "exceção de cadastro: conecta a conta e a carteira da academia",
  "_shared/webhookAcademia.ts": "exceção de cadastro: configura o webhook na conta da academia",
};

function arquivos(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) return n === "node_modules" ? [] : arquivos(p);
    return p.endsWith(".ts") ? [p] : [];
  });
}

/** `access_token:` como cabeçalho do Asaas (a sessão do Supabase usa o mesmo nome, mas vem de `sessao.`). */
const falaComOAsaas = (texto: string) => /access_token:\s*(?!sessao\.)\S/.test(texto);

describe("provedor único", () => {
  const diretos = arquivos(FUNCOES)
    .map((p) => relative(FUNCOES, p).replace(/\\/g, "/"))
    .filter((r) => !r.startsWith("_shared/pagamentos/"))
    .filter((r) => falaComOAsaas(readFileSync(join(FUNCOES, r), "utf8")));

  it("ninguém novo fala direto com o Asaas", () => {
    expect(diretos.filter((r) => !(r in AINDA_FALAM_DIRETO))).toEqual([]);
  });

  it("a lista não guarda quem já migrou", () => {
    expect(Object.keys(AINDA_FALAM_DIRETO).filter((r) => !diretos.includes(r))).toEqual([]);
  });

  it("o sinal pega o cabeçalho do Asaas e não o da sessão", () => {
    expect(falaComOAsaas(`headers: { access_token: chave }`)).toBe(true);
    expect(falaComOAsaas(`access_token: sessao.access_token,`)).toBe(false);
  });
});
