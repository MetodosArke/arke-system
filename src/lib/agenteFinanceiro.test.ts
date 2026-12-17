import { describe, expect, it } from "vitest";
import { linhaDaMudanca, montarEmail, temOQueDizer, type Item, type Mudanca, type Resumo, type Rodada } from "../../supabase/functions/agente-financeiro/email";

// Formato de public.agente_financeiro_preparar().
const item = (i: Partial<Item> = {}): Item => ({
  chave: "b2b:1",
  titulo: "Mensalidade atrasada",
  quem: "Corpo <b>&</b> Cia",
  houve: "Venceu em 12/12.",
  risco: "O painel bloqueia em 20/12.",
  passo: "Falar com a academia.",
  valor: 297,
  ...i,
});
const resumo = (r: Partial<Resumo> = {}): Resumo => ({
  de: "2026-12-07",
  ate: "2026-12-13",
  metodo: 0,
  mensalidades: 0,
  a_vencer: { quantos: 0, valor: 0 },
  em_atraso: { quantos: 0, valor: 0 },
  repasses: { quantos: 0, valor: 0 },
  pendencias_abertas: 0,
  pendencias_resolvidas: 0,
  mudancas: [],
  ...r,
});
const rodada = (r: Partial<Rodada> = {}): Rodada => ({ ativo: true, novidades: [], lembretes: [], continuam: 0, resumo: null, ...r });
const LINK = "https://app.arkefit.com.br/#/superadmin/financeiro";
const mudanca = (acao: string, detalhes: Record<string, unknown>, academia: string | null = "Corpo"): Mudanca => ({ acao, academia, detalhes, por: "socio@x" });

describe("e-mail do agente financeiro", () => {
  it("dia sem novidade não gera e-mail; a segunda zerada gera, e diz Em dia", () => {
    expect(temOQueDizer(rodada({ continuam: 3 }))).toBe(false);
    const r = rodada({ resumo: resumo() });
    expect(temOQueDizer(r)).toBe(true);
    const m = montarEmail(r, LINK);
    expect(m.assunto).toBe("[ArkeFit] Financeiro, resumo da semana: entrou R$ 0,00");
    expect(m.texto).toContain("Em dia: nada pede ação hoje.");
    expect(m.texto).toContain("Nada mudou");
  });

  it("com item aberto, o resumo não diz Em dia", () => {
    for (const r of [rodada({ resumo: resumo(), continuam: 1 }), rodada({ resumo: resumo(), lembretes: [item()] })])
      expect(montarEmail(r, LINK).texto).not.toContain("Em dia");
  });

  it("cada item vai com o que houve, o risco e o próximo passo, e o HTML sai escapado", () => {
    const m = montarEmail(rodada({ novidades: [item()], lembretes: [item({ titulo: "Repasse que falhou", quem: null, valor: 60 })], continuam: 2 }), LINK);
    expect(m.assunto).toBe("[ArkeFit] Financeiro: 1 novidade e 1 lembrete");
    expect(m.texto).toContain("Mensalidade atrasada, R$ 297,00: Corpo <b>&</b> Cia\nVenceu em 12/12. O painel bloqueia em 20/12.\nPróximo passo: Falar com a academia.");
    expect(m.texto).toContain("Repasse que falhou, R$ 60,00\n");
    expect(m.texto).toContain("Continuam abertos 2 itens");
    expect(m.html).toContain("Corpo &lt;b&gt;&amp;&lt;/b&gt; Cia");
    expect(m.html).not.toContain("<b>&");
    expect(m.html).toContain(LINK);
    expect(m.texto).toContain("Equipe Financeira da ArkeFit");
  });

  it("soma o que entrou e corta a lista longa de mudanças dizendo quantas ficaram", () => {
    const m = montarEmail(
      rodada({ resumo: resumo({ metodo: 100.5, mensalidades: 295.01, mudancas: Array.from({ length: 23 }, () => mudanca("organizacao.taxa_implantacao", { valor: 1490 })) }) }),
      LINK,
    );
    expect(m.assunto).toContain("entrou R$ 395,51");
    expect(m.texto).toContain("E mais 3, na Auditoria");
    expect(m.texto).toMatch(/de 07\/12 a 13\/12/i);
  });

  it("conta cada mudança com o antes, o depois e quem mudou", () => {
    const linhas = [
      mudanca("preco_plano.alterado", { plano: "growth", valor_mensal: { de: 390, para: 450 }, limite_alunos: { de: 500, para: 500 } }, null),
      mudanca("organizacao.mensalidade_b2b_definida", { valor_mensal_b2b: { de: null, para: 0 } }),
      mudanca("mensalidade_b2b.valor_alterado", { de: 390, para: 450 }),
      mudanca("repasse_metodo.definido", { repasse_tipo: { de: null, para: "percentual" }, repasse_valor: { de: null, para: 40 } }),
      mudanca("configuracao.alterada", { chave: "agente_financeiro_ativo", valor: { de: 0, para: 1 } }, null),
      { ...mudanca("organizacao.alterada", { plano_b2b: { de: "growth", para: "pro" } }), por: null },
    ].map(linhaDaMudanca);
    expect(linhas).toEqual([
      "Plano growth: preço de R$ 390,00 para R$ 450,00 (socio@x)",
      "Mensalidade de Corpo: antes o preço do plano, agora R$ 0,00 (socio@x)",
      "Assinatura de Corpo no Asaas: de R$ 390,00 para R$ 450,00 (socio@x)",
      "Repasse do Método de Corpo: de não negociado para 40% (socio@x)",
      "Agente financeiro: de desligado para ligado (socio@x)",
      "Plano de Corpo: de growth para pro (pelo sistema)",
    ]);
  });
});
