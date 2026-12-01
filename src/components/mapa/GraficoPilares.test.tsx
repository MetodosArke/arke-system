import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { calcularMapa } from "@/lib/mapa/calculo";
import { GraficoPilares } from "./GraficoPilares";

describe("a Roda do Equilíbrio", () => {
  it("o pilar sem resposta aparece como 'sem resposta', sem ponto, e nunca como zero", () => {
    // Só a pergunta 15: sono e energia com resposta; os outros seis sem.
    const m = calcularMapa({ "15": [2] });
    const { container } = render(<GraficoPilares m={m} />);
    const rotulo = screen.getByRole("img").getAttribute("aria-label") ?? "";
    expect(rotulo).toContain("Sono 25");
    expect(rotulo).toContain("Mente sem resposta");
    expect(rotulo).not.toMatch(/Mente 0\b/);
    expect(screen.getAllByText("sem resposta")).toHaveLength(6);
    // Um ponto por pilar com resposta, nenhum para os sem.
    expect(container.querySelectorAll(".recharts-radar-dots circle")).toHaveLength(2);
  });
});
