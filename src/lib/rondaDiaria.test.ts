import { describe, expect, it } from "vitest";
import {
  FASES_RONDA,
  GRUPOS_RONDA,
  comMaiuscula,
  contatosDiaADia,
  contatosPorCanal,
  diasEntre,
  etapasDoFunil,
  linkWhatsApp,
  montarScript,
  porcento,
  proximoCiclo,
  retornosHojeEAmanha,
  somarDias,
  telefoneWhatsApp,
} from "./rondaDiaria";

describe("Ronda Diária: regras puras", () => {
  it("todas as fases estão em exatamente um grupo", () => {
    const nosGrupos = GRUPOS_RONDA.flatMap((g) => g.fases);
    expect([...nosGrupos].sort()).toEqual([...FASES_RONDA].sort());
    expect(new Set(nosGrupos).size).toBe(nosGrupos.length);
  });

  it("conta dias entre datas puras, atravessando fim de mês e ano bissexto", () => {
    expect(diasEntre("2026-01-31", "2026-03-02")).toBe(30);
    expect(diasEntre("2028-02-28", "2028-03-01")).toBe(2);
    expect(diasEntre("2026-11-25", "2026-11-25")).toBe(0);
  });

  it("acha o próximo ciclo do plano a partir do início, no fim do mês sem pular", () => {
    expect(proximoCiclo("2026-01-31", "trimestral", "2026-11-25")).toBe("2027-01-31");
    expect(proximoCiclo("2026-08-31", "trimestral", "2026-11-25")).toBe("2026-11-30");
    expect(proximoCiclo("2025-12-01", "anual", "2026-11-25")).toBe("2026-12-01");
    expect(proximoCiclo("2026-11-25", "semestral", "2026-11-25")).toBe("2027-05-25");
    expect(proximoCiclo("2024-02-29", "anual", "2026-11-25")).toBe("2027-02-28");
  });

  it("monta o script com o nome, o primeiro nome e a academia", () => {
    expect(montarScript("Oi {primeiro_nome}, aqui é da {academia}. {nome}", { nome: "Maria Souza", academia: "Ponto Alto" })).toBe(
      "Oi Maria, aqui é da Ponto Alto. Maria Souza",
    );
  });

  it("normaliza o telefone para o WhatsApp, ou recusa", () => {
    expect(telefoneWhatsApp("(11) 95948-0824")).toBe("5511959480824");
    expect(telefoneWhatsApp("+55 11 95948-0824")).toBe("5511959480824");
    expect(telefoneWhatsApp("011 3456-7890")).toBe("551134567890");
    expect(telefoneWhatsApp("3456-7890")).toBeNull();
    expect(telefoneWhatsApp("")).toBeNull();
    expect(telefoneWhatsApp(null)).toBeNull();
  });

  it("o link do WhatsApp leva o número e o texto codificado", () => {
    expect(linkWhatsApp("11959480824", "Oi & tudo bem?")).toBe("https://wa.me/5511959480824?text=Oi%20%26%20tudo%20bem%3F");
    expect(linkWhatsApp(null, "Oi")).toBeNull();
  });
});

describe("Ronda Diária: números", () => {
  it("o funil dá a conversão de cada etapa a partir da anterior, e nulo sem base", () => {
    expect(etapasDoFunil({ novos: 20, experimental: 8, matriculados: 3 })).toEqual([
      { etapa: "Novos", total: 20, conversao: null },
      { etapa: "Aula experimental", total: 8, conversao: 40 },
      { etapa: "Matriculados", total: 3, conversao: 38 },
    ]);
    expect(etapasDoFunil({ novos: 0, experimental: 0, matriculados: 0 })[2].conversao).toBeNull();
    expect(porcento(1, 3)).toBe(33);
  });

  it("conta os contatos por canal e ignora canal desconhecido", () => {
    expect(contatosPorCanal([{ canal: "whatsapp" }, { canal: "whatsapp" }, { canal: "ligacao" }, { canal: "fax" }])).toEqual({ ligacao: 1, whatsapp: 2, email: 0, pessoal: 0 });
  });

  it("separa os retornos de hoje e de amanhã em datas de Brasília", () => {
    const r = retornosHojeEAmanha(
      [
        { agendado_para: "2026-12-01T13:00:00Z" }, // hoje
        { agendado_para: "2026-12-02T02:30:00Z" }, // 23h30 de hoje em Brasília
        { agendado_para: "2026-12-02T15:00:00Z" }, // amanhã
        { agendado_para: "2026-12-03T15:00:00Z" }, // depois
        { agendado_para: null },
      ],
      "2026-12-01",
    );
    expect(r).toEqual({ hoje: 2, amanha: 1 });
  });

  it("preenche os dias sem contato com zero, inclusive na virada do mês", () => {
    expect(contatosDiaADia([{ dia: "2026-12-01", total: 3 }], "2026-11-29", "2026-12-01")).toEqual([
      { dia: "2026-11-29", total: 0 },
      { dia: "2026-11-30", total: 0 },
      { dia: "2026-12-01", total: 3 },
    ]);
    expect(somarDias("2026-12-31", 1)).toBe("2027-01-01");
    expect(comMaiuscula("preço alto")).toBe("Preço alto");
  });
});
