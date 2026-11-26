import { describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { achadosDaLeitura, type LeituraGravada, type Medida } from "@/lib/leituraPostural";

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { storage: { from: () => ({ createSignedUrls: () => Promise.resolve({ data: [], error: null }) }) } },
}));

import { LeituraParaOAluno } from "./LeituraPosturalAluno";

const wrap = (ui: ReactNode) => render(<QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>);

const m = (chave: Medida["chave"], valor: number, faixa: Medida["faixa"], extra: Partial<Medida> = {}): Medida => ({
  chave,
  situacao: "medida",
  valor,
  unidade: chave === "desvio_tronco" ? "pct_tronco" : "graus",
  faixa,
  lado: "direito",
  ...extra,
});
const leitura = (id: string, feita_em: string, medidas: Medida[]): LeituraGravada => ({
  id,
  organization_id: "o1",
  aluno_id: "a1",
  feita_em,
  versao_regra: "1",
  medidas,
  achados: achadosDaLeitura(medidas),
  descartados: [],
  pontos: {},
  observacao: null,
  fotos_guardadas: false,
});

describe("Leitura Postural: o que o aluno vê", () => {
  const anterior = leitura("l1", "2026-08-25T13:00:00Z", [
    m("cabeca_frente_direito", 22, "leve"),
    m("desnivel_ombros", 5, "moderado", { lado: "esquerdo" }),
    m("desvio_tronco", 4, "leve"),
  ]);
  const atual = leitura("l2", "2026-11-25T13:00:00Z", [
    m("cabeca_frente_direito", 16, "leve"),
    m("desnivel_ombros", 5.5, "moderado", { lado: "esquerdo" }),
    m("desvio_tronco", 8, "moderado"),
  ]);

  it("os achados na linguagem dele e o rodapé, sem o texto técnico", () => {
    wrap(<LeituraParaOAluno leitura={atual} anterior={null} />);
    expect(screen.getByText(/Sua cabeça fica um pouco à frente da linha dos ombros/)).toBeTruthy();
    expect(screen.queryByText(/Anteriorização/)).toBeNull();
    expect(screen.getByText(/Não substitui avaliação médica ou fisioterapêutica/)).toBeTruthy();
  });

  it("da comparação, só o que melhorou e o que ficou igual", () => {
    wrap(<LeituraParaOAluno leitura={atual} anterior={anterior} />);
    expect(screen.getByText("A cabeça voltou 6°. Continue assim: o treino está fazendo efeito.")).toBeTruthy();
    expect(screen.getByText(/Desnível dos ombros: igual à leitura anterior/)).toBeTruthy();
    expect(screen.queryByText(/tronco ficou|piorou|Desvio lateral do tronco:/)).toBeNull();
  });
});
