import { describe, expect, it } from "vitest";
import { TIPOS_DE_AVISO, VAI_POR_EMAIL, avisoDoCelular, ehTipoDeAviso, emailDaConsulta } from "../../supabase/functions/avisar/regras";

describe("os avisos do dia a dia", () => {
  it("todo tipo tem texto, abre o app e não diz nome, hora nem saúde na tela bloqueada", () => {
    for (const t of TIPOS_DE_AVISO) {
      const a = avisoDoCelular(t, "x");
      expect(a.title.length).toBeGreaterThan(5);
      expect(a.url.startsWith("/#/")).toBe(true);
      expect(`${a.title} ${a.body}`).not.toMatch(/\d{1,2}[h:]\d{2}|\d{2}\/\d{2}|dor|peso|R\$/i);
      expect(a.tag).toBe(`${t}:x`);
    }
  });

  it("só a consulta vai por e-mail, com o dia e a hora de Brasília", () => {
    expect([...VAI_POR_EMAIL].every((t) => t.startsWith("consulta_"))).toBe(true);
    const e = emailDaConsulta({ tipo: "consulta_marcada", nome: "André Aquino", marcadaPara: "2026-12-12T20:50:00Z", link: "https://app.arkefit.com.br/#/app" });
    expect(e.texto).toContain("Olá, André.");
    expect(e.texto).toContain("12/12, às 17h50");
    expect(emailDaConsulta({ tipo: "consulta_cancelada", nome: "", marcadaPara: null, link: "l" }).assunto).toMatch(/cancelada/);
  });

  it("o e-mail escapa o nome", () => {
    expect(emailDaConsulta({ tipo: "consulta_marcada", nome: "<b>x", marcadaPara: null, link: "l" }).html).not.toContain("<b>x");
  });

  it("tipo desconhecido não passa", () => {
    expect(ehTipoDeAviso("treino_novo")).toBe(true);
    expect(ehTipoDeAviso("qualquer")).toBe(false);
  });
});
