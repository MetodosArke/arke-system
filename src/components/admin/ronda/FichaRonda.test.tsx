import { describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { FichaRonda } from "./FichaRonda";
import type { ItemRonda } from "@/pages/admin/AdminRonda";

vi.mock("@/integrations/supabase/client", () => {
  const vazio = () => Promise.resolve({ data: [], error: null });
  return {
    supabase: {
      from: () => ({ select: () => ({ eq: () => ({ order: vazio, or: vazio }) }) }),
      rpc: vi.fn(),
    },
  };
});

const base: ItemRonda = {
  id: "i1",
  fase: "faltoso",
  aluno_id: "a1",
  lead_id: null,
  tarefa_id: null,
  responsavel_id: null,
  motivo: "Parou de treinar",
  feito_em: null,
  nome: "Maria Souza",
  telefone: null,
  email: null,
  nascimento: null,
  situacao: "em_dia",
  metodo: false,
  ultimo_acesso: "2026-11-20T13:00:00Z",
  proximo_vencimento: "2026-12-05",
  temperatura: null,
};
const wrap = (ui: ReactNode) => render(<QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>);

describe("Ronda Diária: ficha", () => {
  it("sem telefone, o botão do WhatsApp fica desligado com o aviso", () => {
    wrap(<FichaRonda item={base} somenteLeitura={false} organizationId="o1" academia="Ponto Alto" />);
    expect(screen.getByRole("link", { name: /Abrir no WhatsApp/ }).getAttribute("aria-disabled")).toBe("true");
    expect(screen.getByText("Sem telefone cadastrado.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Registrar contato" })).toBeTruthy();
  });

  it("com telefone, o link leva ao wa.me", () => {
    wrap(<FichaRonda item={{ ...base, telefone: "(11) 99999-0000" }} somenteLeitura={false} organizationId="o1" academia="Ponto Alto" />);
    const link = screen.getByRole("link", { name: /Abrir no WhatsApp/ });
    expect(link.getAttribute("aria-disabled")).toBe("false");
    expect(link.getAttribute("href")).toMatch(/^https:\/\/wa\.me\/5511999990000\?text=/);
  });

  it("mostra o último acesso e o próximo vencimento", () => {
    wrap(<FichaRonda item={base} somenteLeitura={false} organizationId="o1" academia="Ponto Alto" />);
    expect(screen.getByText("20/11/2026")).toBeTruthy();
    expect(screen.getByText("05/12/2026")).toBeTruthy();
  });

  it("dia anterior é só leitura: sem o formulário", () => {
    wrap(<FichaRonda item={{ ...base, telefone: "11999990000" }} somenteLeitura organizationId="o1" academia="Ponto Alto" />);
    expect(screen.queryByRole("button", { name: "Registrar contato" })).toBeNull();
  });
});
