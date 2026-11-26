import { describe, expect, it, vi, beforeEach } from "vitest";
import type { ReactNode } from "react";
import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { LeituraGravada, Medida } from "@/lib/leituraPostural";

const resposta: { data: unknown; error: unknown } = { data: [], error: null };
vi.mock("@/integrations/supabase/client", () => {
  const cadeia = () => {
    const c: Record<string, unknown> = {};
    for (const m of ["select", "eq", "is", "order"]) c[m] = () => c;
    c.limit = () => Promise.resolve(resposta);
    return c;
  };
  return { supabase: { from: () => cadeia(), storage: { from: () => ({ createSignedUrls: () => Promise.resolve({ data: [], error: null }) }) } } };
});

import LeituraPosturalAba, { LeituraGravadaEquipe } from "./LeituraPosturalAba";

const wrap = (ui: ReactNode) =>
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{ui}</QueryClientProvider>);

const medida = (valor: number, faixa: Medida["faixa"]): Medida => ({
  chave: "desvio_tronco",
  situacao: "medida",
  valor,
  unidade: "pct_tronco",
  faixa,
  lado: "direito",
});
const leitura = (id: string, feita_em: string, m: Medida): LeituraGravada => ({
  id,
  organization_id: "o1",
  aluno_id: "a1",
  feita_em,
  versao_regra: "1",
  medidas: [m],
  achados: [],
  descartados: [],
  pontos: {},
  observacao: null,
  fotos_guardadas: false,
});

describe("Leitura Postural: a aba da equipe", () => {
  beforeEach(() => {
    resposta.data = [];
    resposta.error = null;
  });

  it("consulta que falha mostra o erro, e não o vazio", async () => {
    resposta.data = null;
    resposta.error = new Error("rede");
    wrap(<LeituraPosturalAba alunoId="a1" organizationId="o1" />);
    expect(await screen.findByText(/Não foi possível carregar as leituras posturais/)).toBeTruthy();
    expect(screen.queryByText("Nenhuma leitura postural ainda.")).toBeNull();
  });

  it("sem leitura, o estado vazio", async () => {
    wrap(<LeituraPosturalAba alunoId="a1" organizationId="o1" />);
    expect(await screen.findByText("Nenhuma leitura postural ainda.")).toBeTruthy();
  });

  it("a equipe vê o que piorou, com a sugestão de conversa, e o rodapé", () => {
    wrap(
      <LeituraGravadaEquipe
        leitura={leitura("l2", "2026-11-25T13:00:00Z", medida(8, "moderado"))}
        anterior={leitura("l1", "2026-08-25T13:00:00Z", medida(4, "leve"))}
      />,
    );
    expect(screen.getByText(/piorou 4% .*Vale uma conversa com o aluno/)).toBeTruthy();
    expect(screen.getByText(/Triagem feita por foto/)).toBeTruthy();
  });
});
