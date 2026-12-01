import { describe, expect, it } from "vitest";
import {
  CASOS_TEMPERATURA,
  PESOS_TEMPERATURA,
  diasNaEtapa,
  ehIndicacao,
  faixaTemperatura,
  pontosTemperatura,
  temperaturaDoLead,
  temperaturaDoLeadAcademia,
  type LeadAcademiaTemperatura,
  type LeadTemperatura,
} from "./temperaturaLead";

// 27/11/2026, 15h de Brasília (18h UTC).
const AGORA = new Date("2026-11-27T18:00:00Z");
const dia = (d: string) => `${d}T15:00:00Z`; // meio-dia de Brasília
// Qualificação 25, nunca contatado -5, parado há 5 dias 0 → 20.
const base: LeadTemperatura = { status: "qualificacao", origem: "whatsapp", status_desde: dia("2026-11-22"), apresentacao_em: null, ultimo_contato: null };
const com = (mudanca: Partial<LeadTemperatura>) => pontosTemperatura({ ...base, ...mudanca }, AGORA);

describe("temperatura do lead", () => {
  it("tem versão, para calibrar depois", () => {
    expect(PESOS_TEMPERATURA.versao).toBe(1);
  });

  it("pontua a etapa", () => {
    expect(com({ status: "novo" })).toBe(5);
    expect(com({})).toBe(20);
    expect(com({ status: "demonstracao" })).toBe(35);
    expect(com({ status: "negociacao" })).toBe(50);
  });

  it("pontua o último contato, nos limites de cada faixa de dias", () => {
    expect(com({ ultimo_contato: "2026-11-27T12:00:00Z" })).toBe(45); // hoje
    expect(com({ ultimo_contato: dia("2026-11-26") })).toBe(45); // ontem
    expect(com({ ultimo_contato: dia("2026-11-25") })).toBe(37); // 2 dias
    expect(com({ ultimo_contato: dia("2026-11-24") })).toBe(37); // 3 dias
    expect(com({ ultimo_contato: dia("2026-11-23") })).toBe(30); // 4 dias
    expect(com({ ultimo_contato: dia("2026-11-20") })).toBe(30); // 7 dias
    expect(com({ ultimo_contato: dia("2026-11-19") })).toBe(25); // 8 dias
    expect(com({ ultimo_contato: dia("2026-11-13") })).toBe(25); // 14 dias
    expect(com({ ultimo_contato: dia("2026-11-12") })).toBe(10); // 15 dias
    expect(com({ ultimo_contato: null })).toBe(20); // nunca
  });

  it("conta o dia em Brasília: 23h de ontem em Brasília é ontem, mesmo já sendo hoje em UTC", () => {
    expect(com({ ultimo_contato: "2026-11-25T02:30:00Z" })).toBe(37); // 24/11 23h30 em Brasília: 3 dias
  });

  it("pontua os dias parado na etapa", () => {
    expect(com({ status_desde: "2026-11-27T11:00:00Z" })).toBe(25); // hoje
    expect(com({ status_desde: dia("2026-11-24") })).toBe(25); // 3 dias
    expect(com({ status_desde: dia("2026-11-23") })).toBe(20); // 4 dias
    expect(com({ status_desde: dia("2026-11-20") })).toBe(20); // 7 dias
    expect(com({ status_desde: dia("2026-11-19") })).toBe(10); // 8 dias
    expect(com({ status_desde: dia("2026-11-13") })).toBe(10); // 14 dias
    expect(com({ status_desde: dia("2026-11-12") })).toBe(0); // 15 dias
  });

  it("pontua a apresentação agendada e a feita, e a indicação", () => {
    expect(com({ apresentacao_em: dia("2026-11-28") })).toBe(35);
    expect(com({ apresentacao_em: "2026-11-27T13:00:00Z" })).toBe(30); // hoje cedo: já foi feita
    expect(com({ apresentacao_em: dia("2026-11-26") })).toBe(30);
    expect(com({ origem: "indicacao" })).toBe(30);
  });

  it("fica entre 0 e 100", () => {
    expect(com({ status: "novo", ultimo_contato: dia("2026-10-01"), status_desde: dia("2026-10-01") })).toBe(0);
    expect(
      com({ status: "negociacao", ultimo_contato: "2026-11-27T12:00:00Z", apresentacao_em: dia("2026-11-30"), origem: "indicacao", status_desde: "2026-11-27T12:00:00Z" }),
    ).toBe(100);
  });

  it("ganho e perdido não têm temperatura", () => {
    expect(com({ status: "ganho" })).toBeNull();
    expect(com({ status: "perdido" })).toBeNull();
    expect(temperaturaDoLead({ ...base, status: "ganho" }, AGORA)).toBeNull();
  });

  it("as faixas: quente de 70, morna de 40 a 69, fria abaixo de 40", () => {
    expect(faixaTemperatura(39)).toBe("fria");
    expect(faixaTemperatura(40)).toBe("morna");
    expect(faixaTemperatura(69)).toBe("morna");
    expect(faixaTemperatura(70)).toBe("quente");
    expect(faixaTemperatura(0)).toBe("fria");
    expect(faixaTemperatura(null)).toBeNull();
    expect(temperaturaDoLead(base, AGORA)).toEqual({ pontos: 20, faixa: "fria" });
  });

  it("os casos que o espelho em SQL também roda dão o número escrito neles", () => {
    expect(CASOS_TEMPERATURA.length).toBeGreaterThanOrEqual(10);
    for (const c of CASOS_TEMPERATURA) expect(pontosTemperatura(c.lead, new Date(c.agora)), c.nome).toBe(c.pontos);
  });
});

describe("temperatura do lead da academia", () => {
  // Contato 25 (o peso de qualificação), nunca contatado -5, parado há 5 dias 0 → 20, como o lead do Pipeline.
  const lead: LeadAcademiaTemperatura = { etapa: "contato", origem: "Instagram", etapa_desde: dia("2026-11-22"), aula_experimental_em: null, ultimo_contato: null };
  const pts = (m: Partial<LeadAcademiaTemperatura>) => temperaturaDoLeadAcademia({ ...lead, ...m }, AGORA)?.pontos ?? null;

  it("usa os pesos do Pipeline para cada etapa do Funil", () => {
    expect(pts({ etapa: "novo" })).toBe(5);
    expect(pts({})).toBe(20);
    expect(pts({ etapa: "experimental" })).toBe(35);
    expect(pts({ etapa: "negociacao" })).toBe(50);
  });

  it("matriculado e perdido não têm temperatura", () => {
    expect(temperaturaDoLeadAcademia({ ...lead, etapa: "matriculado" }, AGORA)).toBeNull();
    expect(temperaturaDoLeadAcademia({ ...lead, etapa: "perdido" }, AGORA)).toBeNull();
  });

  it("a aula experimental conta como a apresentação, e a indicação pela origem", () => {
    expect(pts({ aula_experimental_em: "2026-11-28T15:00:00Z" })).toBe(35); // amanhã +15
    expect(pts({ aula_experimental_em: "2026-11-26T15:00:00Z" })).toBe(30); // feita +10
    expect(pts({ origem: "Indicação" })).toBe(30);
    expect(pts({ origem: "indicado pela Ana" })).toBe(30);
    expect(ehIndicacao(null)).toBe(false);
    expect(ehIndicacao("Sem indicação")).toBe(false);
  });

  it("o contato registrado e os dias parado na etapa entram como no Pipeline", () => {
    expect(pts({ ultimo_contato: dia("2026-11-26") })).toBe(45);
    expect(pts({ etapa_desde: dia("2026-11-12") })).toBe(0);
    expect(temperaturaDoLeadAcademia({ ...lead, etapa: "negociacao", origem: "indicação", ultimo_contato: dia("2026-11-27"), etapa_desde: dia("2026-11-27") }, AGORA)?.faixa).toBe("quente");
  });

  it("conta os dias na etapa em datas de Brasília", () => {
    expect(diasNaEtapa(dia("2026-11-22"), AGORA)).toBe(5);
    expect(diasNaEtapa("2026-11-27T02:30:00Z", AGORA)).toBe(1); // 23h30 do dia 26 em Brasília
  });
});
