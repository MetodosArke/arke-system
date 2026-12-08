import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

const auth = { planoAluno: "integrado" };
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => auth }));
vi.mock("@/components/mapa/consultasMapa", () => ({
  useMapasDoAluno: () => ({ isLoading: false, error: null, data: [{ id: "m1", respondido_em: "2026-12-01T12:00:00Z" }] }),
  useRespostasDoMapa: () => ({ isLoading: false, error: null, data: { "15": [3], "18": [0], "23": [3], "4": [3] } }),
}));
// Os dois filhos pesados (o PDF e a câmera) têm testes próprios: aqui só importa quem os recebe.
vi.mock("@/components/aluno/RelatorioDoMapaDoAluno", () => ({ RelatorioDoMapaDoAluno: () => <button>Relatório do Mapa (PDF)</button> }));
vi.mock("@/components/aluno/LeituraPosturalDoAluno", () => ({ LeituraPosturalDoAluno: () => <button>Fazer a leitura postural</button> }));

import SeuMapa from "./SeuMapa";

const ver = () =>
  render(
    <MemoryRouter>
      <SeuMapa alunoId="a1" />
    </MemoryRouter>,
  );

describe("Seu Mapa: o relatório e a leitura postural", () => {
  afterEach(cleanup);

  it.each(["integrado", "elite"])("o aluno do Método (%s) abre o relatório e faz a leitura", (plano) => {
    auth.planoAluno = plano;
    ver();
    expect(screen.getByRole("button", { name: "Relatório do Mapa (PDF)" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Fazer a leitura postural" })).toBeTruthy();
  });

  it("o aluno Free fica como estava: só o resumo", () => {
    auth.planoAluno = "free";
    ver();
    expect(screen.getByText(/Seus pontos fortes|Para fortalecer/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Relatório do Mapa (PDF)" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Fazer a leitura postural" })).toBeNull();
  });
});
