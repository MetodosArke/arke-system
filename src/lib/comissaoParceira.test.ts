import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { comissaoParceira, pendenciaDaParceira } from "./comissaoParceira";
import {
  comissaoParceira as comissaoDaFuncao,
  parceiraDaAssinatura,
} from "../../supabase/functions/asaas-create-subscription/fluxo";

/**
 * A comissão da parceira mora em três lugares, que mudam juntos. Os casos
 * abaixo foram conferidos contra `public.comissao_parceira()` numa transação
 * desfeita em 01/12/2026 (199,90 a 12,5% = 24,99; 33,33 a 15% = 5,00;
 * 149 a 7,75% = 11,55; sem porcentagem, parada ou sem valor = nula).
 */
const CASOS: [number, number | null, boolean, number | null][] = [
  [199.9, 12.5, true, 24.99],
  [100, null, true, null],
  [100, 10, false, null],
  [0, 10, true, null],
  [33.33, 15, true, 5.0],
  [149, 7.75, true, 11.55],
];

describe("a comissão da parceira", () => {
  it.each(CASOS)("valor %s a %s%% (ativa: %s) = %s, na tela e na função", (valor, pct, ativa, esperado) => {
    expect(comissaoParceira(valor, pct, ativa)).toBe(esperado);
    expect(comissaoDaFuncao(valor, pct, ativa)).toBe(esperado);
  });

  it("o banco faz a mesma conta (round em centavos, nula sem porcentagem, parada ou sem valor)", () => {
    const sql = readFileSync(join(__dirname, "..", "..", "supabase", "migrations", "20261486010000_modulo_parceiro.sql"), "utf8");
    const def = /create or replace function public\.comissao_parceira\([\s\S]*?\n\$\$;/.exec(sql)?.[0] ?? "";
    expect(def).toMatch(/when coalesce\(_ativa, false\) and _percentual > 0 and _valor > 0\s+then round\(_valor \* _percentual \/ 100, 2\)/);
  });

  it("a assinatura do indicado: split só com carteira; repasse trava sem split; parada ou fora do Método direto, nada", () => {
    const base = { direto: true, parceiraId: "p1", ativa: true, carteira: "w1", percentual: 10 };
    expect(parceiraDaAssinatura({ ...base, forma: "split" })).toEqual({
      trava: { parceira_id: "p1", comissao_parceira_percentual: 10, forma_recebimento_parceira: "split" },
      split: { walletId: "w1", percentualValue: 10 },
    });
    expect(parceiraDaAssinatura({ ...base, forma: "split", carteira: null })).toBeNull();
    expect(parceiraDaAssinatura({ ...base, forma: "repasse", carteira: null })?.split).toBeNull();
    expect(parceiraDaAssinatura({ ...base, forma: "repasse" })?.trava.forma_recebimento_parceira).toBe("repasse");
    expect(parceiraDaAssinatura({ ...base, forma: "split", ativa: false })).toBeNull();
    expect(parceiraDaAssinatura({ ...base, forma: "split", percentual: null })).toBeNull();
    expect(parceiraDaAssinatura({ ...base, forma: "split", direto: false })).toBeNull();
    expect(parceiraDaAssinatura({ ...base, forma: null })).toBeNull();
  });

  it("o aviso da Visão Master diz o que falta", () => {
    const ok = { status: "ativo", forma: "split", temCarteira: true, temChavePix: false, comissaoDefinida: true };
    expect(pendenciaDaParceira(ok)).toBeNull();
    expect(pendenciaDaParceira({ ...ok, temCarteira: false })).toMatch(/sem carteira/);
    expect(pendenciaDaParceira({ ...ok, forma: "repasse" })).toMatch(/sem chave PIX/);
    expect(pendenciaDaParceira({ ...ok, comissaoDefinida: false })).toMatch(/Sem comissão/);
    expect(pendenciaDaParceira({ ...ok, status: "suspenso" })).toMatch(/parada/);
  });
});
