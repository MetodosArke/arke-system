import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { PERGUNTAS } from "@/lib/mapa/conteudo";
import { QuestionarioMapa, marcar, perguntaVisivel, semEscondidas } from "./QuestionarioMapa";
import { ResultadoMapa } from "./ResultadoMapa";

const p = (n: number) => PERGUNTAS.find((q) => q.n === n)!;

describe("o questionário do Mapa", () => {
  it("o aceite é a linha acima do botão Começar, sem caixa; depois vêm as perguntas e o envio", () => {
    const enviar = vi.fn();
    render(<QuestionarioMapa perguntas={[p(4), p(23)]} academia="Ponto Alto" enviando={false} onEnviar={enviar} />);
    expect(screen.getByText(/Ao começar, você concorda que a Ponto Alto use as suas respostas, incluindo as de saúde/)).toBeTruthy();
    expect(screen.queryByRole("checkbox")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Começar" }));
    expect(screen.getByRole("button", { name: /Faltam 2/ })).toHaveProperty("disabled", true);
    fireEvent.click(screen.getByRole("checkbox", { name: "Aliviar dores" }));
    fireEvent.click(screen.getByRole("radio", { name: "Leve" }));
    fireEvent.click(screen.getByRole("button", { name: "Enviar o Mapa" }));
    expect(enviar).toHaveBeenCalledWith({ "4": [3], "23": [1] });
  });

  it("marca na ordem do clique e respeita o máximo da 4", () => {
    expect(marcar(p(4), [3], 0)).toEqual([3, 0]);
    expect(marcar(p(4), [3, 0], 1)).toEqual([3, 0]);
    expect(marcar(p(4), [3, 0], 3)).toEqual([0]);
    expect(marcar(p(23), [1], 2)).toEqual([2]);
  });

  it("a 24 (onde dói) some quando a 23 é Não, e não vai ao banco", () => {
    const p24 = PERGUNTAS.find((p) => p.n === 24)!;
    const p23 = PERGUNTAS.find((p) => p.n === 23)!;
    expect(perguntaVisivel(p24, { "23": [0] })).toBe(false);
    expect(perguntaVisivel(p24, { "23": [2] })).toBe(true);
    expect(perguntaVisivel(p24, {})).toBe(true);
    const p42 = PERGUNTAS.find((p) => p.n === 42)!;
    expect(perguntaVisivel(p42, { "41": [0, 1] })).toBe(false);
    expect(perguntaVisivel(p42, { "41": [2] })).toBe(true);
    expect(perguntaVisivel(p42, {})).toBe(false);
    expect(semEscondidas([p23, p24], { "23": [0], "24": [1] })).toEqual({ "23": [0] });
    expect(semEscondidas([p23, p24], { "23": [1], "24": [1] })).toEqual({ "23": [1], "24": [1] });
  });
});

describe("o resultado para a equipe", () => {
  it("mostra o índice, as prioridades, o perfil com o texto e o ponto para conversar", () => {
    render(<ResultadoMapa respostas={{ "15": [3], "18": [0], "23": [3], "4": [3] }} />);
    expect(screen.getByText(/Índice de Equilíbrio/)).toBeTruthy();
    expect(screen.getByText(/Perfil Cuidado Especial/)).toBeTruthy();
    expect(screen.getByText(/Caminho: Alívio de dores/)).toBeTruthy();
    expect(screen.getByText(/a energia sobra, mas acorda exausto/)).toBeTruthy();
  });
});
