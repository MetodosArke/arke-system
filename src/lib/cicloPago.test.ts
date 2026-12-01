import { describe, expect, it } from "vitest";
import { fimDoCiclo, fimDoUltimoCicloPago, ultimaVolta, voltaPedeMapaNovo, type MensalidadeConfirmada } from "./cicloPago";

const m = (vencimento: string, periodicidade: MensalidadeConfirmada["periodicidade"] = "mensal"): MensalidadeConfirmada => ({
  vencimento,
  periodicidade,
});

describe("fim do último ciclo pago", () => {
  it("o vencimento mais o período do plano; sem plano, um mês", () => {
    expect(fimDoCiclo(m("2026-01-10"))).toBe("2026-02-10");
    expect(fimDoCiclo(m("2026-01-10", "trimestral"))).toBe("2026-04-10");
    expect(fimDoCiclo(m("2026-01-10", "semestral"))).toBe("2026-07-10");
    expect(fimDoCiclo(m("2026-01-10", "anual"))).toBe("2027-01-10");
    expect(fimDoCiclo(m("2026-01-31", null))).toBe("2026-02-28");
  });

  it("o mais tarde entre as confirmadas, ou nenhum", () => {
    expect(fimDoUltimoCicloPago([])).toBeNull();
    // O anual pago antes cobre além da mensal paga depois.
    expect(fimDoUltimoCicloPago([m("2026-01-10", "anual"), m("2026-03-10")])).toBe("2027-01-10");
    expect(fimDoUltimoCicloPago([m("2026-03-10"), m("2026-01-10")])).toBe("2026-04-10");
  });
});

describe("a volta de quem ficou sem pagar", () => {
  it("sem lacuna de 3 meses, não há volta", () => {
    expect(ultimaVolta([m("2026-01-10"), m("2026-02-10"), m("2026-03-10")])).toBeNull();
    // Ciclo pago até 10/02; voltou em 09/05: 2 meses e 29 dias.
    expect(ultimaVolta([m("2026-01-10"), m("2026-05-09")])).toBeNull();
  });

  it("3 meses ou mais desde o fim do ciclo pago: a volta é o vencimento que voltou a ser pago", () => {
    // Ciclo pago até 10/02; voltou em 10/05: 3 meses.
    expect(ultimaVolta([m("2026-01-10"), m("2026-05-10"), m("2026-06-10")])).toBe("2026-05-10");
    // O trimestral cobre até 10/04: a lacuna conta dali.
    expect(ultimaVolta([m("2026-01-10", "trimestral"), m("2026-06-10")])).toBeNull();
    expect(ultimaVolta([m("2026-01-10", "trimestral"), m("2026-07-10")])).toBe("2026-07-10");
  });

  it("a volta mais recente vale", () => {
    expect(ultimaVolta([m("2025-01-10"), m("2025-06-10"), m("2025-07-10"), m("2026-01-10")])).toBe("2026-01-10");
  });

  it("refaz o Mapa só quando ele é de antes da volta", () => {
    const pagas = [m("2026-01-10"), m("2026-05-10")];
    expect(voltaPedeMapaNovo(pagas, "2026-01-15")).toBe(true);
    // Já refez depois de voltar.
    expect(voltaPedeMapaNovo(pagas, "2026-05-12")).toBe(false);
    // Com menos de 3 meses, volta com o Mapa que tinha.
    expect(voltaPedeMapaNovo([m("2026-01-10"), m("2026-04-10")], "2026-01-15")).toBe(false);
    // Sem Mapa, quem decide é o "fazer".
    expect(voltaPedeMapaNovo(pagas, null)).toBe(false);
  });
});
