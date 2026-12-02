import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  AVISO_PUSH_PRECONSULTA,
  dentroDoHorario,
  emailDaPreconsulta,
  quandoPorExtenso,
  TOPICO_PUSH_PRECONSULTA,
} from "../../supabase/functions/aviso-preconsulta/regras";
import { ROTULO_CONSULTA } from "./agendaMetodo";

describe("aviso D-3 da pré-consulta", () => {
  it("o aviso no celular não diz nada da saúde nem da consulta, e abre o app", () => {
    expect(AVISO_PUSH_PRECONSULTA.url).toBe("/#/app");
    expect(`${AVISO_PUSH_PRECONSULTA.title} ${AVISO_PUSH_PRECONSULTA.body}`).not.toMatch(/dor|peso|sono|mentor|revis|diagn/i);
    expect(TOPICO_PUSH_PRECONSULTA.length).toBeLessThanOrEqual(32);
  });

  it("o e-mail convida, diz quando e leva à tela da pré-consulta", () => {
    const e = emailDaPreconsulta({
      nome: "Ana Souza",
      tipo: "revisao_30",
      marcadaPara: "2026-12-05T19:00:00-03:00",
      link: "https://app.arkefit.com.br/#/app/preconsulta/c1",
    });
    expect(e.texto).toMatch(/^Olá, Ana\./);
    expect(e.texto).toContain("revisão de 30 dias");
    expect(e.texto).toContain(quandoPorExtenso("2026-12-05T19:00:00-03:00"));
    expect(quandoPorExtenso("2026-12-05T19:00:00-03:00")).toMatch(/05\/12, às 19h00$/);
    expect(e.html).toContain('href="https://app.arkefit.com.br/#/app/preconsulta/c1"');
    expect(`${e.assunto} ${e.texto}`).not.toMatch(/atras|obrigat|bloque/i);
    expect(emailDaPreconsulta({ nome: "<b>", tipo: "x", marcadaPara: "2026-12-05T19:00:00-03:00", link: "https://a" }).html).not.toContain("<b>");
  });

  it("os nomes das consultas são os da agenda", () => {
    const fonte = readFileSync(join(__dirname, "..", "..", "supabase", "functions", "aviso-preconsulta", "regras.ts"), "utf8");
    for (const [tipo, nome] of Object.entries(ROTULO_CONSULTA)) expect(fonte).toContain(`${tipo}: "${nome}"`);
  });

  it("só das 8h às 20h", () => {
    expect(dentroDoHorario(7)).toBe(false);
    expect(dentroDoHorario(10)).toBe(true);
    expect(dentroDoHorario(20)).toBe(false);
  });
});
