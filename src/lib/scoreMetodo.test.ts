import { describe, expect, it } from "vitest";
import { calcularScore, dicasParaSubir, emTracao, scoreEmQueda, tendenciaDoScore, type EntradaScore } from "./scoreMetodo";

// Quarta-feira, 02/12/2026: a semana corrente começa no domingo 29/11, e as 4
// fechadas são 01/11, 08/11, 15/11 e 22/11.
const BASE: EntradaScore = {
  ref: "2026-12-02",
  entrada: "2026-10-01",
  metaSemanal: 3,
  metaAguaMl: 2000,
  temDieta: true,
  diasDeTreino: [],
  checkins: [],
  preconsultas: [],
  habitos: [],
};

const SEMANAS = ["2026-11-01", "2026-11-08", "2026-11-15", "2026-11-22"];
const dia = (semana: string, n: number) => {
  const d = new Date(`${semana}T12:00:00-03:00`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
};
const tresPorSemana = SEMANAS.flatMap((s) => [dia(s, 1), dia(s, 3), dia(s, 5)]);
const todosOsDias = SEMANAS.flatMap((s) => [0, 1, 2, 3, 4, 5, 6].map((n) => dia(s, n)));

describe("score do Método", () => {
  it("sem semana fechada desde a entrada, não há score", () => {
    expect(calcularScore({ ...BASE, entrada: "2026-11-25" })).toBeNull();
  });

  it("aluno que não fez nada fica em zero", () => {
    expect(calcularScore(BASE)).toEqual({ score: 0, constancia: 0, acompanhamento: 0, habitos: 0, versao: 1 });
  });

  it("tudo cumprido dá 100", () => {
    const s = calcularScore({
      ...BASE,
      diasDeTreino: tresPorSemana,
      checkins: SEMANAS.map((semana) => ({ semana, dor: false, precisa_ajuda: false, falta_justificada: false })),
      habitos: todosOsDias.map((data) => ({ data, agua_ml: 2500, dieta_marcada: true })),
    });
    expect(s).toEqual({ score: 100, constancia: 50, acompanhamento: 30, habitos: 20, versao: 1 });
  });

  it("treinar acima da meta não compensa a semana sem treino (cada semana vale até 100%)", () => {
    const s = calcularScore({ ...BASE, diasDeTreino: SEMANAS.slice(0, 2).flatMap((x) => [0, 1, 2, 3, 4, 5].map((n) => dia(x, n))) });
    expect(s?.constancia).toBe(25);
  });

  it("dor, pedido de ajuda e falta justificada não tiram ponto da constância", () => {
    const treinou = SEMANAS.slice(0, 2).flatMap((s) => [dia(s, 1), dia(s, 3), dia(s, 5)]);
    const semMotivo = calcularScore({ ...BASE, diasDeTreino: treinou });
    const comMotivo = calcularScore({
      ...BASE,
      diasDeTreino: treinou,
      checkins: [
        { semana: SEMANAS[2], dor: true, precisa_ajuda: false, falta_justificada: false },
        { semana: SEMANAS[3], dor: false, precisa_ajuda: false, falta_justificada: true },
      ],
    });
    expect(semMotivo?.constancia).toBe(25);
    expect(comMotivo?.constancia).toBe(50);
    // E o check-in respondido ainda conta no acompanhamento.
    expect(comMotivo?.acompanhamento).toBe(15);
  });

  it("todas as semanas com motivo: a constância vale cheia", () => {
    const s = calcularScore({
      ...BASE,
      checkins: SEMANAS.map((semana) => ({ semana, dor: false, precisa_ajuda: true, falta_justificada: false })),
    });
    expect(s?.constancia).toBe(50);
  });

  it("o check-in da semana corrente soma só quando existe", () => {
    const sem = calcularScore(BASE);
    const com = calcularScore({ ...BASE, checkins: [{ semana: "2026-11-29", dor: false, precisa_ajuda: false, falta_justificada: false }] });
    expect(sem?.acompanhamento).toBe(0);
    expect(com?.acompanhamento).toBe(6);
  });

  it("a pré-consulta devida entra no acompanhamento; a futura, não", () => {
    const s = calcularScore({
      ...BASE,
      preconsultas: [
        { data: "2026-11-20", preenchida: true },
        { data: "2026-12-10", preenchida: false },
      ],
    });
    // 1 feito de 5 itens (4 semanas + 1 pré-consulta).
    expect(s?.acompanhamento).toBe(6);
  });

  it("sem meta de água nem dieta, os hábitos valem cheios", () => {
    expect(calcularScore({ ...BASE, metaAguaMl: 0, temDieta: false })?.habitos).toBe(20);
  });

  it("água pela metade da meta todos os dias e sem dieta: metade dos hábitos", () => {
    const s = calcularScore({ ...BASE, temDieta: false, habitos: todosOsDias.map((data) => ({ data, agua_ml: 1000, dieta_marcada: false })) });
    expect(s?.habitos).toBe(10);
  });

  it("só as semanas desde a entrada contam", () => {
    const s = calcularScore({ ...BASE, entrada: "2026-11-15", diasDeTreino: tresPorSemana });
    expect(s?.constancia).toBe(50);
    expect(s?.acompanhamento).toBe(0);
  });

  it("o peso nem entra na conta (sem nada corporal)", () => {
    expect(Object.keys(BASE)).not.toContain("peso");
  });
});

describe("tendência, queda e tração", () => {
  it("queda de 15 ou mais em 2 semanas é vermelho", () => {
    expect(tendenciaDoScore(60, 80)).toBe(-20);
    expect(scoreEmQueda(65, 80)).toBe(true);
    expect(scoreEmQueda(66, 80)).toBe(false);
    expect(scoreEmQueda(null, 80)).toBe(false);
  });

  it("80 ou mais por 3 semanas seguidas é tração", () => {
    const l = (semana: string, score: number) => ({ semana, score, constancia: 0, acompanhamento: 0, habitos: 0 });
    expect(emTracao([l("2026-11-15", 85), l("2026-11-22", 80), l("2026-11-29", 90)])).toBe(true);
    expect(emTracao([l("2026-11-15", 79), l("2026-11-22", 80), l("2026-11-29", 90)])).toBe(false);
    expect(emTracao([l("2026-11-08", 85), l("2026-11-22", 80), l("2026-11-29", 90)])).toBe(false);
    expect(emTracao([l("2026-11-22", 80), l("2026-11-29", 90)])).toBe(false);
  });

  it("as dicas convidam: treinos contra a meta, check-in e hábitos", () => {
    expect(dicasParaSubir({ treinos: 2, meta: 3, checkin: false })).toEqual([
      "2 de 3 treinos desta semana",
      "Responda o check-in da semana",
      "Marque a água e a dieta no app",
    ]);
    expect(dicasParaSubir({ treinos: 3, meta: 3, checkin: true })[0]).toMatch(/cumprida/);
  });
});

describe("os casos que rodaram no banco (calcular_score_metodo, transação desfeita de 02/12/2026)", () => {
  // Entrada em 01/10, meta de 3 dias e 2 L de água, sem dieta; o banco deu
  // nada=0, tudo=100, dor=75, corrente=78, entrada_15=90 e sem_semana=nulo.
  const E: EntradaScore = { ...BASE, temDieta: false };
  const presencas3 = tresPorSemana;
  const agua = (ml: number) => todosOsDias.map((data) => ({ data, agua_ml: ml, dieta_marcada: false }));
  const ck = (semana: string, extra: Partial<{ dor: boolean; falta_justificada: boolean }> = {}) => ({
    semana,
    dor: false,
    precisa_ajuda: false,
    falta_justificada: false,
    ...extra,
  });
  const dor = {
    ...E,
    diasDeTreino: presencas3.filter((d) => d < "2026-11-15"),
    checkins: [ck("2026-11-15", { dor: true }), ck("2026-11-22", { falta_justificada: true })],
    habitos: agua(1000),
  };

  it("os mesmos números do banco", () => {
    expect(calcularScore(E)?.score).toBe(0);
    expect(calcularScore({ ...E, diasDeTreino: presencas3, checkins: SEMANAS.map((s) => ck(s)), habitos: agua(2500) })?.score).toBe(100);
    expect(calcularScore(dor)).toMatchObject({ score: 75, constancia: 50, acompanhamento: 15, habitos: 10 });
    expect(calcularScore({ ...dor, checkins: [...dor.checkins, ck("2026-11-29")] })).toMatchObject({ score: 78, acompanhamento: 18 });
    expect(calcularScore({ ...dor, entrada: "2026-11-15", checkins: [...dor.checkins, ck("2026-11-29")] })).toMatchObject({
      score: 90,
      constancia: 50,
      acompanhamento: 30,
      habitos: 10,
    });
    expect(calcularScore({ ...dor, entrada: "2026-11-25" })).toBeNull();
  });
});
