import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { DesenhoPostural } from "./DesenhoPostural";

describe("DesenhoPostural", () => {
  it("é uma imagem com nome, no tamanho da foto, mesmo sem canvas no ambiente", () => {
    const pontos = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: 0.9 }));
    render(<DesenhoPostural leitura={{ pontos, largura: 600, altura: 800 }} rotulo="Leitura de frente" />);
    const canvas = screen.getByRole("img", { name: "Leitura de frente" });
    expect(canvas.getAttribute("width")).toBe("600");
    expect(canvas.getAttribute("height")).toBe("800");
  });
});
