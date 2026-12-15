import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { VenderMetodo } from "./VenderMetodo";

/**
 * A venda do Método que nasce de um lead ganho de pessoa física (CRM da Visão
 * Master, 27/11/2026): o nome, o telefone e o e-mail chegam preenchidos, e a
 * organização do Método direto é escolhida quando a lista chega.
 */
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    rpc: async () => ({
      data: [
        { id: "parceira", nome: "Academia Parceira", metodo_direto: false, repasse_negociado: true, ficticia: false },
        { id: "direto", nome: "ArkeFit — Método online", metodo_direto: true, repasse_negociado: true, ficticia: false },
      ],
      error: null,
    }),
    functions: { invoke: vi.fn() },
  },
}));
vi.mock("@/hooks/use-toast", () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock("@/components/pagamento/PrestadorPagamentos", () => ({ PrestadorPagamentos: () => null }));

const renderizar = (inicial?: Parameters<typeof VenderMetodo>[0]["inicial"]) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <VenderMetodo inicial={inicial} />
    </QueryClientProvider>,
  );

describe("a venda do Método preenchida pelo lead", () => {
  it("nasce com o nome, o telefone e o e-mail do lead, na organização do Método direto", async () => {
    renderizar({ nome: "Maria Souza", telefone: "11988887777", email: "maria@exemplo.com", direto: true });
    expect(screen.getByLabelText("Nome completo")).toHaveValue("Maria Souza");
    expect(screen.getByLabelText("Telefone (opcional)")).toHaveValue("11988887777");
    expect(screen.getByLabelText("E-mail")).toHaveValue("maria@exemplo.com");
    await waitFor(() => expect(screen.getByRole("combobox", { name: "Para onde vai o aluno" })).toHaveTextContent("ArkeFit — Método online (sem academia)"));
  });

  it("sem lead, nasce em branco e sem os dados de cadastro (só aparecem com o CPF não achado)", () => {
    renderizar();
    expect(screen.queryByLabelText("Nome completo")).not.toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Para onde vai o aluno" })).toHaveTextContent("Escolha");
  });
});
