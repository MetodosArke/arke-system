import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SituacaoDeHoje } from "./SituacaoDeHoje";

const consultas = vi.hoisted(() => ({
  useAcademiasDoFinanceiro: vi.fn(),
  useAvisosComErro: vi.fn(),
  usePendencias: vi.fn(),
  useRepassesDasParceiras: vi.fn(),
  useUltimaConciliacao: vi.fn(),
}));
vi.mock("./consultas", () => consultas);
vi.mock("./DialogoPendencia", () => ({ DialogoPendencia: () => null }));

const pronta = (data: unknown) => ({ data, isSuccess: true, isLoading: false, isError: false, isFetching: false, refetch: vi.fn() });
const falhou = () => ({ ...pronta(undefined), isSuccess: false, isError: true });

const abrir = vi.fn();
const tela = (socio = true) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <SituacaoDeHoje socio={socio} onAbrirAcademia={abrir} />
      </MemoryRouter>
    </QueryClientProvider>,
  );

describe("Situação de hoje", () => {
  beforeEach(() => {
    consultas.useAcademiasDoFinanceiro.mockReturnValue(pronta([]));
    consultas.useAvisosComErro.mockReturnValue(pronta(0));
    consultas.usePendencias.mockReturnValue(pronta([]));
    consultas.useRepassesDasParceiras.mockReturnValue(pronta([]));
    consultas.useUltimaConciliacao.mockReturnValue(pronta(null));
  });

  it("diz Em dia quando tudo respondeu e nada pede ação", () => {
    tela();
    expect(screen.getByText("Em dia.")).toBeInTheDocument();
  });

  it.each(["useAcademiasDoFinanceiro", "useAvisosComErro", "usePendencias", "useRepassesDasParceiras"] as const)(
    "não diz Em dia quando %s falha",
    (qual) => {
      consultas[qual].mockReturnValue(falhou());
      tela();
      expect(screen.queryByText("Em dia.")).not.toBeInTheDocument();
      expect(screen.getByText("Não deu para conferir tudo")).toBeInTheDocument();
    },
  );

  it("não diz Em dia enquanto carrega, e quem não é sócio não espera os repasses", () => {
    consultas.useRepassesDasParceiras.mockReturnValue({ ...pronta(undefined), isSuccess: false, isLoading: true });
    const { unmount } = tela();
    expect(screen.getByRole("status")).toHaveTextContent("Conferindo");
    unmount();
    tela(false);
    expect(screen.getByText("Em dia.")).toBeInTheDocument();
  });

  it("junta as áreas numa lista só, e o botão abre a academia", () => {
    consultas.useAcademiasDoFinanceiro.mockReturnValue(
      pronta([{ id: "a", nome: "Corpo", pagamento: "atrasada", diasDeAtraso: 4, emAtraso: 297 }]),
    );
    consultas.useAvisosComErro.mockReturnValue(pronta(2));
    consultas.useRepassesDasParceiras.mockReturnValue(
      pronta([
        { id: "r1", parceira: "Bairro", periodo: "2026-11-01", valor: 80, status: "aguardando_aprovacao" },
        { id: "r2", parceira: "Bairro", periodo: "2026-10-01", valor: 80, status: "pago" },
      ]),
    );
    tela();
    expect(screen.getByRole("heading", { name: "3 coisas pedem ação" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Ver a academia" }));
    expect(abrir).toHaveBeenCalledWith("a");
  });
});
