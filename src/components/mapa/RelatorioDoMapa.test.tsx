import { describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { TEXTO_PERFIL } from "@/lib/mapa/conteudo";
import { calcularMapa, type Respostas } from "@/lib/mapa/calculo";
import { NOME_GRAFICO_MAPA } from "@/lib/mapa/guia";

const leitura = {
  feita_em: "2026-12-02T13:00:00Z",
  achados: [{ chave: "desnivel_ombros", textoAluno: "Um dos seus ombros fica um pouco mais baixo que o outro." }],
  pontos: { frente: { largura: 300, altura: 400, pontos: [] } },
};
const eq = vi.fn();
const ofertas = { data: [{ nivel: "integrado", valor_varejo: 199 }] as unknown[] };
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    rpc: () => Promise.resolve({ data: ofertas.data, error: null }),
    from: () => {
      const q = {
        select: () => q,
        eq: (...a: unknown[]) => (eq(...a), q),
        order: () => q,
        limit: () => q,
        maybeSingle: () => Promise.resolve({ data: leitura, error: null }),
      };
      return q;
    },
  },
}));
// O canvas não existe no jsdom: o desenho vira um marcador.
vi.mock("@/components/postural/DesenhoPostural", () => ({ DesenhoPostural: ({ rotulo }: { rotulo: string }) => <div role="img" aria-label={rotulo} /> }));

import { RelatorioDoMapa } from "./RelatorioDoMapa";

const wrap = (ui: ReactNode) => render(<QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>);

// Um Mapa com prioridades, perfil e pontos para conversar.
const respostas: Respostas = { "1": [2], "4": [3], "6": [2], "9": [3], "12": [3], "15": [3], "18": [3], "23": [3], "28": [2], "33": [0], "37": [0] };

describe("o relatório do Mapa para a pessoa", () => {
  it("leva o índice, a Roda, as prioridades, a conquista e a postura; e as respostas da pessoa; nunca os perfis nem os pontos", async () => {
    const m = calcularMapa(respostas);
    expect(m.perfis.length + m.pontos.length).toBeGreaterThan(0);
    wrap(<RelatorioDoMapa respostas={respostas} tamanho="completo" academia="Ponto Alto" nome="Ana" alvoLeitura={{ lead_id: "l1" }} open onOpenChange={() => {}} />);
    expect(screen.getByText(/Ponto Alto · Mapa ARKE/)).toBeTruthy();
    expect(screen.getByText(String(m.indice))).toBeTruthy();
    expect(screen.getByText(NOME_GRAFICO_MAPA)).toBeTruthy();
    expect(screen.getByText("As suas prioridades")).toBeTruthy();
    expect(screen.getByText(/A sua Primeira Conquista/)).toBeTruthy();
    expect(await screen.findByText(/Um dos seus ombros/)).toBeTruthy();
    expect(screen.getByRole("img", { name: /Desenho da postura de frente/ })).toBeTruthy();
    expect(screen.getByText(/Não substitui avaliação médica ou fisioterapêutica/)).toBeTruthy();
    expect(eq).toHaveBeenCalledWith("lead_id", "l1");
    const texto = document.body.textContent ?? "";
    for (const p of m.perfis) expect(texto).not.toContain(TEXTO_PERFIL[p].acolher);
    for (const t of m.pontos) expect(texto).not.toContain(t);
    expect(texto).not.toMatch(/Pontos para conversar|Perfil /);
    expect(texto).toContain("As suas respostas");
    expect(texto).toMatch(/triagem.*não um diagnóstico/);
  });

  it("no Mapa curto, só o índice e as prioridades", () => {
    wrap(<RelatorioDoMapa respostas={respostas} tamanho="essencial" academia="Ponto Alto" open onOpenChange={() => {}} />);
    expect(screen.getByText("Índice de Equilíbrio")).toBeTruthy();
    expect(screen.getByText("As suas prioridades")).toBeTruthy();
    expect(screen.queryByText(NOME_GRAFICO_MAPA)).toBeNull();
    expect(screen.queryByText(/Primeira Conquista/)).toBeNull();
    expect(screen.queryByText(/O seu caminho/)).toBeNull();
  });

  it("fecha com o Método ARKE quando a academia vende; sem a oferta, chama para a equipe", async () => {
    wrap(<RelatorioDoMapa respostas={respostas} tamanho="completo" academia="Ponto Alto" chamada={{ tipo: "academia", organizationId: "o1" }} open onOpenChange={() => {}} />);
    expect(await screen.findByText("Como chegar lá: o Método ARKE")).toBeTruthy();
    expect(screen.getByText(/Fale com a equipe da Ponto Alto para entrar no Método ARKE/)).toBeTruthy();
  });

  it("academia sem oferta do Método: o fecho não anuncia o Método", async () => {
    ofertas.data = [];
    wrap(<RelatorioDoMapa respostas={respostas} tamanho="completo" academia="Ponto Alto" chamada={{ tipo: "academia", organizationId: "o2" }} open onOpenChange={() => {}} />);
    expect(await screen.findByText("Como chegar lá")).toBeTruthy();
    expect(screen.queryByText(/Método ARKE/)).toBeNull();
    ofertas.data = [{ nivel: "integrado", valor_varejo: 199 }];
  });

  it("quem já está no Método (sem chamada) não recebe convite", () => {
    wrap(<RelatorioDoMapa respostas={respostas} tamanho="completo" academia="ArkeFit" open onOpenChange={() => {}} />);
    expect(screen.queryByText(/Como chegar lá/)).toBeNull();
  });
});
