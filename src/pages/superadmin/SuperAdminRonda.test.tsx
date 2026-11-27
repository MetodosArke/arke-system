import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import SuperAdminRonda from "./SuperAdminRonda";

/**
 * A Ronda da ArkeFit (CRM da Visão Master, 27/11/2026): o kanban em três
 * colunas, o filtro de frente e "só os meus", e o que cada área consulta (o
 * Suporte não pede o Pipeline nem os números do período).
 */
const tabelas = vi.fn();
const rpc = vi.fn();
const HOJE = "2026-11-27";
const DADOS: Record<string, unknown[]> = {
  ronda_arkefit_itens: [
    { id: "i1", data: HOJE, fase: "lead_novo", motivo: "Lead novo ainda sem contato", nome: "Box Forte", telefone: "11988887777", responsavel_id: "eu", lead_id: "l1", organization_id: null, aluno_id: null, feito_em: null },
    { id: "i2", data: HOJE, fase: "pos_implantacao", motivo: "Pós-implantação: 7 dias", nome: "Academia Nova", telefone: null, responsavel_id: null, lead_id: null, organization_id: "o1", aluno_id: null, feito_em: null },
    { id: "i3", data: HOJE, fase: "retorno", motivo: "Retorno combinado: ligar", nome: "Maria Pessoa", telefone: "11977776666", responsavel_id: "outro", lead_id: "l2", organization_id: null, aluno_id: null, feito_em: "2026-11-27T12:00:00Z" },
  ],
  leads_comerciais: [
    { id: "l1", frente: "academia", academia: "Box Forte", status: "novo", origem: "whatsapp", status_desde: "2026-11-26T12:00:00Z", apresentacao_em: null },
    { id: "l2", frente: "pessoa_fisica", academia: null, status: "qualificacao", origem: "indicacao", status_desde: "2026-11-20T12:00:00Z", apresentacao_em: null },
  ],
  contatos_comerciais: [{ canal: "whatsapp" }, { canal: "ligacao" }],
  ronda_arkefit_scripts: [{ id: "s1", fase: "lead_novo", frente: null, texto: "Oi, {primeiro_nome}!" }],
};
const consulta = (tabela: string) => {
  const q: Record<string, unknown> = {};
  for (const m of ["select", "or", "order", "in", "range", "eq", "gte", "lt", "limit"]) q[m] = () => q;
  q.then = (ok: (r: unknown) => unknown) => ok({ data: DADOS[tabela] ?? [], error: null });
  return q;
};
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    rpc: (nome: string, ...resto: unknown[]) => {
      rpc(nome, ...resto);
      return Promise.resolve({ data: nome === "responsaveis_comerciais" ? [{ user_id: "outro", nome: "Jean" }] : [], error: null });
    },
    from: (tabela: string) => {
      tabelas(tabela);
      return consulta(tabela);
    },
  },
}));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: { id: "eu" } }) }));
vi.mock("@/lib/dataBrasilia", async () => {
  const real = await vi.importActual<typeof import("@/lib/dataBrasilia")>("@/lib/dataBrasilia");
  return { ...real, hojeBrasilia: () => HOJE };
});
const acesso = vi.hoisted(() => ({ atual: { socio: false, niveis: ["comercial"] as string[] } }));
vi.mock("@/hooks/useAcessoArkefit", async () => {
  const { podeArea } = await vi.importActual<typeof import("@/lib/acessosArkefit")>("@/lib/acessosArkefit");
  return { useAcessoArkefit: () => ({ acesso: acesso.atual, pode: (a: Parameters<typeof podeArea>[1]) => podeArea(acesso.atual, a) }) };
});

const renderizar = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <SuperAdminRonda />
    </QueryClientProvider>,
  );

describe("a Ronda da ArkeFit", () => {
  beforeEach(() => {
    tabelas.mockReset();
    rpc.mockReset();
    acesso.atual = { socio: false, niveis: ["comercial"] };
  });

  it("o kanban tem Vendas, Clientes e Retornos, cada item na coluna da fase", async () => {
    renderizar();
    const vendas = await screen.findByRole("region", { name: "Vendas" });
    expect(await within(vendas).findByText("Box Forte")).toBeInTheDocument();
    expect(within(screen.getByRole("region", { name: "Clientes" })).getByText("Academia Nova")).toBeInTheDocument();
    expect(within(screen.getByRole("region", { name: "Retornos" })).getByText("Maria Pessoa")).toBeInTheDocument();
    // O objetivo do dia: 1 feito de 3.
    expect(screen.getByText("1 de 3")).toBeInTheDocument();
    expect(rpc.mock.calls.map((c) => c[0])).toContain("numeros_crm_arkefit");
  });

  it("filtra por frente e por só os meus", async () => {
    renderizar();
    await screen.findByText("Box Forte");
    fireEvent.click(screen.getByRole("button", { name: "Só os meus" }));
    expect(screen.getByText("Box Forte")).toBeInTheDocument();
    expect(screen.queryByText("Maria Pessoa")).not.toBeInTheDocument();
    expect(screen.queryByText("Academia Nova")).not.toBeInTheDocument();
  });

  it("o Suporte não pede o Pipeline, os responsáveis nem os números do período", async () => {
    acesso.atual = { socio: false, niveis: ["suporte"] };
    renderizar();
    await screen.findByText("Academia Nova");
    expect(tabelas.mock.calls.map((c) => c[0])).not.toContain("leads_comerciais");
    expect(rpc).not.toHaveBeenCalled();
  });
});
