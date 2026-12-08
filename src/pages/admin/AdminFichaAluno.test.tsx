import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Link, MemoryRouter, Route, Routes } from "react-router-dom";

// A ficha em si tem os próprios testes e guardas: aqui só importa de onde ela vem e para onde o Voltar leva.
vi.mock("@/components/admin/FichaDoAluno", () => ({
  FichaDoAluno: ({ alunoId, onVoltar }: { alunoId: string; onVoltar: () => void }) => (
    <button onClick={onVoltar}>Voltar da ficha {alunoId}</button>
  ),
}));

import AdminFichaAluno from "./AdminFichaAluno";

const rotas = (
  <Routes>
    <Route path="/admin" element={<Link to="/admin/alunos/a1">Abrir a ficha</Link>} />
    <Route path="/admin/alunos" element={<p>Lista de alunos</p>} />
    <Route path="/admin/alunos/:alunoId" element={<AdminFichaAluno />} />
  </Routes>
);

describe("a ficha do aluno em tela própria", () => {
  afterEach(cleanup);

  it("o Voltar leva de volta a quem abriu a ficha", () => {
    render(<MemoryRouter initialEntries={["/admin"]}>{rotas}</MemoryRouter>);
    fireEvent.click(screen.getByText("Abrir a ficha"));
    fireEvent.click(screen.getByText("Voltar da ficha a1"));
    expect(screen.getByText("Abrir a ficha")).toBeTruthy();
  });

  it("aberta direto (sem histórico), o Voltar leva à lista de alunos", () => {
    render(<MemoryRouter initialEntries={["/admin/alunos/a2"]}>{rotas}</MemoryRouter>);
    fireEvent.click(screen.getByText("Voltar da ficha a2"));
    expect(screen.getByText("Lista de alunos")).toBeTruthy();
  });
});
