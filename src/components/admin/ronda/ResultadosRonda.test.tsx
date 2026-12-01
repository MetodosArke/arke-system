import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { NumerosRondaAcademia } from "@/lib/rondaDiaria";
import { ResultadosRonda } from "./ResultadosRonda";

const numeros: NumerosRondaAcademia = {
  funil: { novos: 20, experimental: 8, matriculados: 4 },
  matriculas: 4,
  dias_ate_matricula: 6.5,
  objetivo: { total: 40, feitos: 30 },
  contatos_por_dia: [{ dia: "2026-11-30", total: 6 }],
  por_pessoa: [{ user_id: "u1", contatos: 6, feitos: 5, proprios: 4, proprios_feitos: 3, matriculas: 2 }],
  motivos_perda: [{ motivo: "preço", total: 3 }],
  objecoes: [{ objecao: "horário", total: 2 }],
  origens: [
    { origem: "Instagram", total: 10, matriculados: 1 },
    { origem: "Indicação", total: 4, matriculados: 2 },
  ],
};

vi.mock("./consultas", () => ({
  useNumerosRonda: () => ({ inicio: "2026-11-24", fim: "2026-11-30", data: numeros, isLoading: false, isError: false, isFetching: false, refetch: () => {} }),
}));
vi.mock("@/lib/perfis", () => ({ nomesDosUsuarios: async () => new Map([["u1", "Ana"]]) }));

const wrap = (ui: ReactNode) => render(<QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>);

describe("Ronda Diária: resultados", () => {
  it("cada gráfico diz a conclusão no título", async () => {
    wrap(<ResultadosRonda organizationId="o1" />);
    expect(screen.getByText("De 20 interessados, 4 viraram alunos (20%)")).toBeTruthy();
    expect(screen.getByText("6 contatos registrados, 0,9 por dia")).toBeTruthy();
    expect(screen.getByText("Por que não fecharam: Preço lidera (3)")).toBeTruthy();
    expect(screen.getByText("A objeção mais ouvida: Horário (2)")).toBeTruthy();
    expect(screen.getByText("A origem que mais converte: Indicação (50% viraram alunos)")).toBeTruthy();
    expect(await screen.findByText("Quem mais falou com as pessoas: Ana (6 contatos)")).toBeTruthy();
    expect(screen.getByText("3 de 4 (75%)")).toBeTruthy();
    expect(screen.getByRole("img", { name: /Novos: 20; Aula experimental: 8, 40% da etapa anterior; Matriculados: 4, 50% da etapa anterior/ })).toBeTruthy();
  });
});
