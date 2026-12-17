import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SituacaoDeHoje } from "./SituacaoDeHoje";

const { consultas, rpc } = vi.hoisted(() => ({
  consultas: { CHAVE_FINANCEIRO: "f", useSituacaoFinanceira: vi.fn(), usePendenciasResolvidas: vi.fn() },
  rpc: vi.fn(),
}));
vi.mock("./consultas", () => consultas);
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc } }));
vi.mock("./DialogoPendencia", () => ({ DialogoPendencia: ({ pendencia }: { pendencia: { id: string } }) => <p>aberta {pendencia.id}</p> }));

const pronta = (data: unknown) => ({ data, isSuccess: true, isLoading: false, isError: false, isFetching: false, refetch: vi.fn() });
const item = (i: Record<string, unknown>) => ({
  chave: "x",
  tipo: "mensalidade",
  titulo: "Mensalidade atrasada",
  categoria: "Inadimplência",
  grave: true,
  quem: "Corpo",
  organization_id: "a",
  houve: "Venceu em 12/12.",
  risco: "O painel bloqueia em 20/12.",
  passo: "Falar com a academia.",
  valor: 297,
  desde: null,
  prazo: null,
  pendencia: null,
  ...i,
});
const situacao = (itens: unknown[] = [], agente = {}) =>
  pronta({ itens, conciliacao: null, agente: { ativo: false, conferiu_em: null, avisou_em: null, ...agente } });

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
    vi.clearAllMocks();
    consultas.useSituacaoFinanceira.mockReturnValue(situacao());
    consultas.usePendenciasResolvidas.mockReturnValue(pronta([]));
    rpc.mockResolvedValue({ error: null });
  });

  it("diz Em dia quando a conferência respondeu e nada pede ação", () => {
    tela();
    expect(screen.getByText("Em dia.")).toBeInTheDocument();
  });

  it("não diz Em dia quando a conferência falha, nem com dado antigo, e nem enquanto carrega", () => {
    consultas.useSituacaoFinanceira.mockReturnValue({ ...situacao(), isSuccess: false, isError: true });
    const { unmount } = tela();
    expect(screen.queryByText("Em dia.")).not.toBeInTheDocument();
    expect(screen.getByText("Não deu para conferir")).toBeInTheDocument();
    unmount();
    consultas.useSituacaoFinanceira.mockReturnValue({ ...pronta(undefined), isSuccess: false, isLoading: true });
    tela();
    expect(screen.getByRole("status")).toHaveTextContent("Conferindo");
  });

  it("lista os itens com a explicação do banco, e cada botão leva ao lugar certo", () => {
    consultas.useSituacaoFinanceira.mockReturnValue(
      situacao([
        item({}),
        item({ chave: "p", tipo: "pendencia", titulo: "Diferença", organization_id: "b", pendencia: { id: "p1", prazo: "2026-01-02" } }),
        item({ chave: "c", tipo: "conciliacao", titulo: "A conciliação não rodou", organization_id: null, valor: null }),
      ]),
    );
    tela();
    expect(screen.getByRole("heading", { name: "3 coisas pedem ação" })).toBeInTheDocument();
    expect(screen.getAllByText("Falar com a academia.")).toHaveLength(3);
    fireEvent.click(screen.getByRole("button", { name: "Ver a academia" }));
    expect(abrir).toHaveBeenCalledWith("a");
    fireEvent.click(screen.getByRole("button", { name: "Resolver" }));
    expect(screen.getByText("aberta p1")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Ver as rotinas" })).toBeInTheDocument();
  });

  it("o agente aparece desligado, e só o sócio tem o interruptor", async () => {
    const { unmount } = tela(false);
    expect(screen.getByText(/Desligado: ninguém recebe/)).toBeInTheDocument();
    expect(screen.queryByRole("switch")).not.toBeInTheDocument();
    unmount();
    tela(true);
    fireEvent.click(screen.getByRole("switch", { name: "Agente financeiro" }));
    await waitFor(() => expect(rpc).toHaveBeenCalledWith("definir_agente_financeiro", { _ativo: true }));
  });
});
