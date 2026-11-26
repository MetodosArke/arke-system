import { describe, expect, it } from "vitest";
import { mensagemDoBanco } from "./erroDoBanco";

describe("mensagemDoBanco", () => {
  const padrao = "Não foi possível salvar.";

  it("traduz a recusa do RLS e a falta de permissão", () => {
    for (const message of ['new row violates row-level security policy for table "leituras_posturais"', "permission denied for table leituras_posturais"]) {
      const m = mensagemDoBanco({ code: "42501", message }, padrao);
      expect(m).toMatch(/permissão/);
      expect(m).not.toMatch(/row-level|denied/);
    }
  });

  it("deixa passar a recusa nossa, em português", () => {
    expect(mensagemDoBanco({ code: "P0001", message: "A avaliação física é de outro aluno." }, padrao)).toBe("A avaliação física é de outro aluno.");
    expect(mensagemDoBanco({ code: "42501", message: "Só o próprio aluno retira esta autorização." }, padrao)).toBe(
      "Só o próprio aluno retira esta autorização.",
    );
  });

  it("o resto vira a mensagem padrão", () => {
    expect(mensagemDoBanco({ code: "23514", message: 'new row for relation "x" violates check constraint' }, padrao)).toBe(padrao);
    expect(mensagemDoBanco({ message: "Failed to fetch" }, padrao)).toBe(padrao);
    expect(mensagemDoBanco(null, padrao)).toBe(padrao);
  });
});
