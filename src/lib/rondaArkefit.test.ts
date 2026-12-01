import { describe, expect, it } from "vitest";
import {
  AREA_DA_FASE,
  CANAIS_COMERCIAIS,
  FASES_RONDA_ARKEFIT,
  GRUPOS_RONDA_ARKEFIT,
  RESULTADOS_COMERCIAIS,
  combinarNumeros,
  numerosDoDia,
  type LinhaNumeros,
} from "./rondaArkefit";

describe("Ronda da ArkeFit: fases e grupos", () => {
  it("toda fase está em exatamente um grupo, na ordem Vendas, Clientes, Retornos", () => {
    const nosGrupos = GRUPOS_RONDA_ARKEFIT.flatMap((g) => g.fases);
    expect([...nosGrupos].sort()).toEqual([...FASES_RONDA_ARKEFIT].sort());
    expect(new Set(nosGrupos).size).toBe(nosGrupos.length);
    expect(GRUPOS_RONDA_ARKEFIT.map((g) => g.id)).toEqual(["vendas", "clientes", "retornos"]);
  });

  it("a área de cada fase é a da especificação", () => {
    expect(AREA_DA_FASE.pos_implantacao).toBe("suporte");
    expect(AREA_DA_FASE.academia_em_risco).toBe("suporte");
    expect(AREA_DA_FASE.mensalidade_b2b).toBe("financeiro");
    expect(AREA_DA_FASE.retorno).toBe("quem_agendou");
    for (const f of ["lead_novo", "apresentacao_amanha", "apresentou_nao_fechou", "lead_esfriando", "indicacao", "trial_vencendo", "metodo_direto"] as const) {
      expect(AREA_DA_FASE[f], f).toBe("comercial");
    }
  });

  it("canais e resultados são os do banco", () => {
    expect(CANAIS_COMERCIAIS.map((c) => c.id)).toEqual(["ligacao", "whatsapp", "email", "pessoal", "reuniao"]);
    expect(RESULTADOS_COMERCIAIS.map((r) => r.id)).toEqual(["registro", "objecao", "agendado", "apresentacao_marcada"]);
  });
});

describe("os números do dia", () => {
  it("conta os feitos sobre o total e os contatos por canal", () => {
    const n = numerosDoDia(
      [{ feito_em: "2026-11-27T12:00:00Z" }, { feito_em: null }, { feito_em: "2026-11-27T13:00:00Z" }],
      [{ canal: "whatsapp" }, { canal: "whatsapp" }, { canal: "ligacao" }],
    );
    expect(n.feitos).toBe(2);
    expect(n.total).toBe(3);
    expect(n.porCanal).toEqual({ ligacao: 1, whatsapp: 2, email: 0, pessoal: 0, reuniao: 0 });
  });

  it("sem itens, zero de zero", () => {
    expect(numerosDoDia([], [])).toMatchObject({ feitos: 0, total: 0 });
  });
});

describe("os números do período", () => {
  const linha = (l: Partial<LinhaNumeros>): LinhaNumeros => ({
    frente: "academia",
    responsavel_id: "andre",
    leads_novos: 0,
    apresentacoes: 0,
    ganhos: 0,
    perdidos: 0,
    receita_nova: 0,
    soma_dias_ate_ganho: 0,
    ...l,
  });
  const linhas = [
    linha({ leads_novos: 10, apresentacoes: 4, ganhos: 2, perdidos: 2, receita_nova: 800, soma_dias_ate_ganho: 20 }),
    linha({ frente: "pessoa_fisica", leads_novos: 5, apresentacoes: 1, ganhos: 1, perdidos: 3, receita_nova: 199.9, soma_dias_ate_ganho: 4 }),
    linha({ responsavel_id: "jean", leads_novos: 3, ganhos: 1, receita_nova: 400, soma_dias_ate_ganho: 30 }),
    linha({ frente: "profissional", responsavel_id: null, leads_novos: 2 }),
  ];

  it("soma tudo, com a conversão sobre quem saiu do aberto e a média ponderada pelos ganhos", () => {
    const n = combinarNumeros(linhas, {});
    expect(n.leadsNovos).toBe(20);
    expect(n.apresentacoes).toBe(5);
    expect(n.ganhos).toBe(4);
    expect(n.conversao).toBe(44); // 4 ganhos de 9 saídas
    expect(n.receitaNova).toBeCloseTo(1399.9);
    expect(n.diasAteGanho).toBeCloseTo(13.5); // 54 dias ÷ 4 ganhos
  });

  it("filtra por frente e por responsável (nulo = sem responsável)", () => {
    expect(combinarNumeros(linhas, { frente: "academia" })).toMatchObject({ leadsNovos: 13, ganhos: 3, conversao: 60 });
    expect(combinarNumeros(linhas, { responsavel: "jean" })).toMatchObject({ leadsNovos: 3, ganhos: 1, conversao: 100, diasAteGanho: 30 });
    expect(combinarNumeros(linhas, { responsavel: null })).toMatchObject({ leadsNovos: 2, ganhos: 0, conversao: null, diasAteGanho: null });
  });

  it("aceita os números que o banco devolve como texto (numeric)", () => {
    const n = combinarNumeros([linha({ ganhos: 1, receita_nova: "250.50" as unknown as number, soma_dias_ate_ganho: "3" as unknown as number })], {});
    expect(n.receitaNova).toBeCloseTo(250.5);
    expect(n.diasAteGanho).toBe(3);
  });
});

describe("o roteiro", () => {
  it("troca o primeiro nome, o nome e o negócio", async () => {
    const { montarRoteiro } = await import("./rondaArkefit");
    expect(montarRoteiro("Oi, {primeiro_nome}! {nome} da {nome_negocio}.", { nome: " Maria Souza ", negocio: "Box Forte" })).toBe(
      "Oi, Maria! Maria Souza da Box Forte.",
    );
    expect(montarRoteiro("da {nome_negocio}", { nome: "Ana" })).toBe("da Ana");
  });

  it("o roteiro da frente vence o geral", async () => {
    const { escolherRoteiro } = await import("./rondaArkefit");
    const r = [
      { fase: "lead_novo", frente: null, texto: "geral" },
      { fase: "lead_novo", frente: "academia", texto: "academia" },
    ];
    expect(escolherRoteiro(r, "lead_novo", "academia")).toBe("academia");
    expect(escolherRoteiro(r, "lead_novo", "pessoa_fisica")).toBe("geral");
    expect(escolherRoteiro(r, "lead_novo", null)).toBe("geral");
    expect(escolherRoteiro(r, "retorno", null)).toBe("");
  });
});
