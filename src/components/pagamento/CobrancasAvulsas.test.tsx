import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { CobrancasAvulsas } from "./CobrancasAvulsas";

const linhas = vi.fn();
let erroDaLeitura: { message: string } | null = null;
const invoke = vi.fn();
let papel: string | null = "gestor";
let contaConectada: boolean | undefined = true;

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => ({
      select: () => ({
        eq: () => ({
          order: () => ({
            limit: () => Promise.resolve(erroDaLeitura ? { data: null, error: erroDaLeitura } : { data: linhas(), error: null }),
          }),
        }),
      }),
    }),
    functions: { invoke: (...a: unknown[]) => invoke(...a) },
  },
}));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ organizationRole: papel }) }));
vi.mock("@/hooks/useContaDasCobrancas", () => ({ useCobrancaNaContaDaAcademia: () => ({ data: contaConectada }) }));
vi.mock("@/hooks/use-toast", () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock("@/lib/dataBrasilia", () => ({ hojeBrasilia: () => "2026-09-24" }));

const cobranca = (x: Record<string, unknown>) => ({
  id: "c1",
  tipo: "taxa_matricula",
  descricao: "Taxa de matrícula",
  valor: 80,
  vencimento: "2026-09-24",
  status: "pendente",
  invoice_url: "https://www.asaas.com/i/abc",
  asaas_payment_id: "pay_1",
  data_pagamento: null,
  created_at: "2026-09-24T10:00:00Z",
  ...x,
});

const montar = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <CobrancasAvulsas alunoId="aluno-1" />
    </QueryClientProvider>,
  );

describe("CobrancasAvulsas", () => {
  beforeEach(() => {
    linhas.mockReset();
    invoke.mockReset();
    papel = "gestor";
    contaConectada = true;
    erroDaLeitura = null;
  });

  it("falha na leitura não vira \"Nenhuma cobrança avulsa\"", async () => {
    erroDaLeitura = { message: "falha de rede" };
    montar();
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("Não foi possível carregar as cobranças avulsas."));
    expect(screen.queryByText("Nenhuma cobrança avulsa.")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Tentar de novo" })).toBeInTheDocument();
  });

  it("mostra a cobrança com a situação e o link da fatura", async () => {
    linhas.mockReturnValue([cobranca({})]);
    montar();
    await waitFor(() => expect(screen.getByText("Vence hoje")).toBeInTheDocument());
    expect(screen.getByRole("link", { name: /Abrir fatura/ })).toHaveAttribute("href", "https://www.asaas.com/i/abc");
    expect(screen.getByRole("button", { name: "Cancelar" })).toBeInTheDocument();
  });

  it("oferece tentar de novo só para a emissão não confirmada", async () => {
    linhas.mockReturnValue([cobranca({ asaas_payment_id: null, invoice_url: null })]);
    montar();
    await waitFor(() => expect(screen.getByText("Emissão não confirmada")).toBeInTheDocument());
    fireEvent.click(screen.getByRole("button", { name: /Tentar de novo/ }));
    await waitFor(() =>
      expect(invoke).toHaveBeenCalledWith("asaas-cobranca-avulsa", { body: { acao: "reemitir", cobranca_id: "c1" } }),
    );
  });

  it("professor vê a lista, mas não emite nem cancela", async () => {
    // A mesma regra do servidor, que confere de novo: gestão e recepção.
    papel = "professor";
    linhas.mockReturnValue([cobranca({})]);
    montar();
    await waitFor(() => expect(screen.getByText("Taxa de matrícula")).toBeInTheDocument());
    expect(screen.queryByRole("button", { name: /Nova cobrança/ })).toBeNull();
    expect(screen.queryByRole("button", { name: "Cancelar" })).toBeNull();
  });

  it("diz que a academia recebe o valor inteiro antes de emitir, e manda o valor lido do jeito brasileiro", async () => {
    linhas.mockReturnValue([]);
    invoke.mockResolvedValue({ data: { cobranca_id: "c2", invoice_url: "https://x" }, error: null });
    montar();
    fireEvent.click(await screen.findByRole("button", { name: /Nova cobrança/ }));
    fireEvent.change(screen.getByLabelText("Valor (R$)"), { target: { value: "80,00" } });
    await waitFor(() => expect(document.body.textContent).toContain("da academia, que recebe o valor inteiro"));
    expect(document.body.textContent).not.toContain("taxa de processamento");
    fireEvent.click(screen.getByRole("button", { name: "Emitir cobrança" }));
    await waitFor(() =>
      expect(invoke).toHaveBeenCalledWith("asaas-cobranca-avulsa", {
        body: { acao: "criar", aluno_id: "aluno-1", tipo: "taxa_matricula", descricao: undefined, valor: 80, vencimento: undefined },
      }),
    );
  });

  it("sem a conta da academia conectada, avisa o caminho e não deixa emitir", async () => {
    contaConectada = false;
    linhas.mockReturnValue([]);
    montar();
    fireEvent.click(await screen.findByRole("button", { name: /Nova cobrança/ }));
    fireEvent.change(screen.getByLabelText("Valor (R$)"), { target: { value: "80,00" } });
    expect(document.body.textContent).toContain("conecta a conta Asaas da academia");
    expect(screen.getByRole("button", { name: "Emitir cobrança" })).toBeDisabled();
  });
});
