import { describe, expect, it } from "vitest";
import { consultaEmAberto, dataDaPrimeiraConsulta, diasEntre, preconsultaAberta, proximaConsulta, somarDias, textoDoMarco } from "./agendaMetodo";
import { alertaDoCheckin, devePedirCheckin, motivosDoAlerta } from "./checkinSemanal";
import { alunosEquivalentes, cicloDeAjusteDias, prazoChatHoras, situacaoDaCarga, TETO_EQUIVALENTES } from "./cadenciaMetodo";

describe("datas da agenda", () => {
  it("a 1ª consulta fica prevista para 2 dias depois da entrada", () => {
    expect(dataDaPrimeiraConsulta("2026-12-01")).toBe("2026-12-03");
    expect(somarDias("2026-12-30", 3)).toBe("2027-01-02");
    expect(diasEntre("2026-12-01", "2027-01-01")).toBe(31);
  });

  it("as revisões contam da 1ª consulta feita", () => {
    expect(proximaConsulta("primeira", "2026-12-03", "2026-12-03", "integrado")).toEqual({ tipo: "revisao_30", dataPrevista: "2027-01-02" });
    expect(proximaConsulta("revisao_30", "2027-01-04", "2026-12-03", "integrado")).toEqual({ tipo: "revisao_60", dataPrevista: "2027-02-01" });
    expect(proximaConsulta("revisao_60", "2027-02-01", "2026-12-03", "elite")).toEqual({ tipo: "transformacao_90", dataPrevista: "2027-03-03" });
  });

  it("depois dos 90 dias, a periódica pela cadência do nível", () => {
    expect(proximaConsulta("transformacao_90", "2027-03-03", "2026-12-03", "integrado").dataPrevista).toBe("2027-05-02");
    expect(proximaConsulta("transformacao_90", "2027-03-03", "2026-12-03", "elite").dataPrevista).toBe("2027-04-02");
    expect(proximaConsulta("periodica", "2027-04-02", null, "elite")).toEqual({ tipo: "periodica", dataPrevista: "2027-05-02" });
  });

  it("a revisão feita com atraso não deixa a próxima nascer vencida", () => {
    // A de 30 dias feita no dia 70: a de 60 (dia 60) já passou; fica para 7 dias depois.
    expect(proximaConsulta("revisao_30", "2027-02-11", "2026-12-03", "integrado").dataPrevista).toBe("2027-02-18");
  });

  it("a consulta em aberto e a pré-consulta do D-3", () => {
    const agora = new Date("2026-12-02T15:00:00-03:00");
    const marcada = { id: "c", tipo: "revisao_30", status: "marcada", data_prevista: "2026-12-05", marcada_para: "2026-12-05T19:00:00-03:00", link_chamada: null };
    expect(consultaEmAberto([{ ...marcada, status: "feita" }, marcada])).toBe(marcada);
    expect(preconsultaAberta(marcada, agora)).toBe(true);
    expect(preconsultaAberta({ ...marcada, marcada_para: "2026-12-06T08:00:00-03:00" }, agora)).toBe(false);
    expect(preconsultaAberta({ ...marcada, status: "prevista" }, agora)).toBe(false);
    expect(preconsultaAberta({ ...marcada, marcada_para: "2026-12-02T10:00:00-03:00" }, agora)).toBe(false);
    expect(textoDoMarco(marcada)).toBe("Revisão de 30 dias: 05/12, às 19h");
    expect(textoDoMarco({ ...marcada, status: "prevista", marcada_para: null })).toMatch(/^Revisão de 30 dias: prevista para 05\/12/);
  });
});

describe("cadência por nível", () => {
  it("o chat, o ajuste e a capacidade", () => {
    expect(prazoChatHoras("integrado")).toBe(24);
    expect(prazoChatHoras("elite")).toBe(4);
    expect(cicloDeAjusteDias("integrado")).toBe(42);
    expect(cicloDeAjusteDias("elite")).toBe(14);
    expect(TETO_EQUIVALENTES).toBe(120);
    expect(alunosEquivalentes({ integrados: 60, elites: 20 })).toBe(120);
    expect(situacaoDaCarga(121)).toBe("acima");
    expect(situacaoDaCarga(110)).toBe("perto");
    expect(situacaoDaCarga(50)).toBe("folga");
  });
});

describe("check-in semanal", () => {
  it("o alerta: dor, pedido de ajuda ou sono ruim duas semanas seguidas", () => {
    const ok = { dor: false, precisa_ajuda: false, sono: 4 };
    expect(alertaDoCheckin(ok, null)).toBe(false);
    expect(alertaDoCheckin({ ...ok, dor: true }, null)).toBe(true);
    expect(alertaDoCheckin({ ...ok, precisa_ajuda: true }, null)).toBe(true);
    expect(alertaDoCheckin({ ...ok, sono: 2 }, null)).toBe(false);
    expect(alertaDoCheckin({ ...ok, sono: 2 }, { sono: 3 })).toBe(false);
    expect(alertaDoCheckin({ ...ok, sono: 1 }, { sono: 2 })).toBe(true);
    expect(motivosDoAlerta({ dor: true, precisa_ajuda: false, sono: 1 }, { sono: 1 })).toEqual(["Relatou dor", "Sono ruim duas semanas seguidas"]);
  });

  it("o app pede no dia escolhido em diante, só no Método e uma vez por semana", () => {
    expect(devePedirCheckin({ noMetodo: true, respondidoNaSemana: false, diaEscolhido: 0, diaDeHoje: 0 })).toBe(true);
    expect(devePedirCheckin({ noMetodo: true, respondidoNaSemana: false, diaEscolhido: 5, diaDeHoje: 3 })).toBe(false);
    expect(devePedirCheckin({ noMetodo: true, respondidoNaSemana: true, diaEscolhido: 0, diaDeHoje: 3 })).toBe(false);
    expect(devePedirCheckin({ noMetodo: false, respondidoNaSemana: false, diaEscolhido: 0, diaDeHoje: 3 })).toBe(false);
  });
});
