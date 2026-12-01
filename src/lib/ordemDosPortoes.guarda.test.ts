import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * A ordem dos portões do app do aluno (decisão de 01/12/2026): quem está com a
 * mensalidade vencida vê primeiro a cobrança, antes de qualquer questionário.
 * O portão do pagamento e o da situação vêm antes do acolhimento do Método;
 * até 01/12 o acolhimento vinha antes, e o aluno do Método com a mensalidade
 * vencida preenchia a anamnese inteira antes de ver "Pagamento pendente".
 */
const app = readFileSync(join(__dirname, "..", "App.tsx"), "utf8");
const rota = app.slice(app.indexOf('path="/app"'), app.indexOf("<AppLayout />", app.indexOf('path="/app"')));

describe("a ordem dos portões do app do aluno", () => {
  it("pagamento e situação antes do acolhimento", () => {
    const pos = (nome: string) => rota.indexOf(`<${nome}`);
    for (const p of ["AlunoBillingGate", "AlunoSituacaoGate", "AlunoOnboardingGate"]) expect(pos(p), p).toBeGreaterThan(-1);
    expect(pos("AlunoBillingGate")).toBeLessThan(pos("AlunoOnboardingGate"));
    expect(pos("AlunoSituacaoGate")).toBeLessThan(pos("AlunoOnboardingGate"));
  });

  it("o acolhimento deixa passar quem tem mensalidade vencida (a regra pura decide)", () => {
    const portao = app.slice(app.indexOf("function AlunoOnboardingGate("), app.indexOf("// Rota raiz:"));
    expect(portao).toMatch(/destinoDoAcolhimento\(/);
    expect(portao).toMatch(/useMensalidadeEmAberto\(/);
  });
});
