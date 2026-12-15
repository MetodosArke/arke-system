import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { TEXTO_PERFIL, VERSAO_MAPA } from "@/lib/mapa/conteudo";
import { calcularMapa, type Respostas } from "@/lib/mapa/calculo";
import { NOME_GRAFICO_MAPA } from "@/lib/mapa/guia";
import { FRASE_DO_PERFIL, TEXTO_DA_SESSAO } from "@/lib/mapa/relatorio";

const leitura = {
  feita_em: "2026-12-02T13:00:00Z",
  achados: [{ chave: "desnivel_ombros", textoAluno: "Um dos seus ombros fica um pouco mais baixo que o outro." }],
  pontos: { frente: { largura: 300, altura: 400, pontos: [] } },
  silhueta: {
    altura_cm: 172,
    peso_kg: 80,
    sexo: "masculino",
    por_vista: {
      frente: { alturaPx: 1000, pxPorCm: 1000 / 172, locais: { pescoco: { px: 82, cm: null }, cintura: { px: 200, cm: null }, quadril: { px: 210, cm: null } } },
      perfil_direito: { alturaPx: 1000, pxPorCm: 1000 / 172, locais: { pescoco: { px: 82, cm: null }, cintura: { px: 140, cm: null }, quadril: { px: 150, cm: null } } },
    },
  },
};
const interruptor = { ligado: false };
const eq = vi.fn();
const tabelas = vi.fn();
const ofertas = { data: [{ nivel: "integrado", valor_varejo: 199 }] as unknown[] };
const avaliacoes = {
  data: [
    { data_avaliacao: "2026-11-20", peso_kg: 80.4, perim_cintura: 92 },
    { data_avaliacao: "2026-10-20", peso_kg: 82, perim_cintura: 92 },
  ] as unknown[],
};
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    rpc: (nome: string) => Promise.resolve({ data: nome === "estimativa_corporal_visivel" ? interruptor.ligado : ofertas.data, error: null }),
    from: (tabela: string) => {
      tabelas(tabela);
      const q = {
        select: () => q,
        eq: (...a: unknown[]) => (eq(...a), q),
        order: () => q,
        limit: () => (tabela === "avaliacoes_fisicas" ? Promise.resolve({ data: avaliacoes.data, error: null }) : q),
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

// Um Mapa com prioridades, perfis (cuidado especial pela dor forte; rotina intensa) e pontos para conversar.
const respostas: Respostas = { "1": [2], "4": [3], "6": [2], "9": [3], "12": [3], "15": [3], "18": [3], "23": [3], "28": [2], "33": [0], "37": [0] };

describe("o relatório do Mapa para a pessoa", () => {
  it("capa, Roda, prioridades com o porquê e o primeiro passo, postura, plano e as respostas; nunca os perfis nem os pontos", async () => {
    const m = calcularMapa(respostas);
    expect(m.perfis.length + m.pontos.length).toBeGreaterThan(0);
    wrap(<RelatorioDoMapa respostas={respostas} tamanho="completo" academia="Ponto Alto" nome="Ana" respondidoEm="2026-11-30" alvoLeitura={{ lead_id: "l1" }} open onOpenChange={() => {}} />);
    // A capa.
    expect(screen.getByText("Mapa ARKE")).toBeTruthy();
    expect(screen.getByText("Sua rotina. Seu momento. Seu próximo passo.")).toBeTruthy();
    expect(screen.getByText("Ana")).toBeTruthy();
    expect(screen.getByText("Ponto Alto")).toBeTruthy();
    expect(screen.getByText("Mapa respondido em 30/11/2026")).toBeTruthy();
    expect(screen.getByText(String(m.indice))).toBeTruthy();
    expect(screen.getByText(/Média dos 8 pilares da sua rotina/)).toBeTruthy();
    expect(screen.getByText("Seu objetivo:")).toBeTruthy();
    expect(screen.getByText("Sua primeira conquista:")).toBeTruthy();
    expect(screen.getByText(FRASE_DO_PERFIL[m.perfis[0]])).toBeTruthy();
    // A Roda e as prioridades.
    expect(screen.getByText(`Sua ${NOME_GRAFICO_MAPA}`)).toBeTruthy();
    expect(screen.getByText("Suas 3 prioridades")).toBeTruthy();
    expect(screen.getAllByText("Primeiro passo seguro:")).toHaveLength(m.prioridades.length);
    expect(document.body.textContent).toMatch(/equilíbrio \d+ de 100/);
    // A postura, só o desenho.
    expect(await screen.findByText(/Um dos seus ombros/)).toBeTruthy();
    expect(screen.getByText(/Registramos só os pontos do corpo, sem guardar fotos/)).toBeTruthy();
    expect(screen.getByRole("img", { name: /Desenho da postura de frente/ })).toBeTruthy();
    expect(screen.getByText(/Não substitui avaliação médica ou fisioterapêutica/)).toBeTruthy();
    expect(eq).toHaveBeenCalledWith("lead_id", "l1");
    // O lead não tem avaliação física: nem se pergunta, e a seção não aparece.
    expect(tabelas).not.toHaveBeenCalledWith("avaliacoes_fisicas");
    expect(screen.queryByText("Suas medidas")).toBeNull();
    // O plano.
    expect(screen.getByText("Seu plano de evolução")).toBeTruthy();
    expect(screen.getByText("Primeira conversa")).toBeTruthy();
    expect(screen.getByText("O Mapa de novo")).toBeTruthy();
    const texto = document.body.textContent ?? "";
    for (const p of m.perfis) {
      expect(texto).not.toContain(TEXTO_PERFIL[p].acolher);
      expect(texto).not.toContain(TEXTO_PERFIL[p].nome);
    }
    for (const t of m.pontos) expect(texto).not.toContain(t);
    expect(texto).not.toMatch(/Pontos para conversar|Perfil /);
    expect(texto).toContain("Anexo: as suas respostas");
    expect(texto).toMatch(/triagem.*não um diagnóstico/);
    // O rodapé de cada página: a emissão, a versão do cálculo e a triagem.
    const estilo = document.querySelector("article style")?.textContent ?? "";
    expect(estilo).toMatch(/@bottom-left/);
    expect(estilo).toContain(`cálculo versão ${VERSAO_MAPA}`);
    // A capa sai sem margem, e o navegador não escreve a data e o título da aba no topo (15/12/2026).
    expect(estilo).toMatch(/@page :first \{ margin: 0;/);
    expect(estilo).toContain('@top-left { content: ""; }');
    // No anexo, a pergunta sai sem a instrução de marcar.
    expect(texto).not.toMatch(/Escolha (até|quant)/);
    expect(estilo).toMatch(/emitido em \d{2}\/\d{2}\/\d{4}.*não diagnóstico/);
  });

  it("a capa acompanha o papel: 100vh, nunca altura em mm, e o diálogo no fluxo normal", () => {
    const css = readFileSync("src/index.css", "utf8");
    const capa = /\.relatorio-mapa \.relatorio-capa \{([^}]*)\}/.exec(css)![1];
    expect(capa).toMatch(/\n\s*height: 100vh;/);
    expect(capa).not.toMatch(/height: \d+mm/);
    expect(css).toMatch(/\[role="dialog"\]:has\(\.relatorio-mapa\) \{\s*position: static !important;/);
  });

  it("a partir do 2º Mapa, a página Sua evolução com o antes e agora; sem anterior, não aparece", () => {
    const anterior = { respostas: { ...respostas, "15": [0], "18": [0] }, respondidoEm: "2026-09-01", tamanho: "completo" };
    wrap(<RelatorioDoMapa respostas={{ ...respostas, "15": [3] }} tamanho="completo" academia="Ponto Alto" anterior={{ ...anterior, respostas: { ...respostas, "15": [3], "18": [3] } }} open onOpenChange={() => {}} />);
    expect(screen.queryByText("Sua evolução")).toBeTruthy();
    expect(screen.getByText(/Do Mapa de 01\/09\/2026/)).toBeTruthy();
  });

  it("os ganhos com a resposta antes e agora", () => {
    wrap(<RelatorioDoMapa respostas={{ ...respostas, "15": [0] }} tamanho="completo" academia="Ponto Alto" anterior={{ respostas, respondidoEm: "2026-09-01" }} open onOpenChange={() => {}} />);
    expect(screen.getByText("Seus maiores ganhos")).toBeTruthy();
    expect(screen.getAllByText("Exausto(a)").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Descansado(a)").length).toBeGreaterThan(0);
  });

  it("no Mapa curto, sem anterior, sem página de evolução", () => {
    wrap(<RelatorioDoMapa respostas={respostas} tamanho="essencial" academia="Ponto Alto" open onOpenChange={() => {}} />);
    expect(screen.queryByText("Sua evolução")).toBeNull();
  });

  it("no Mapa curto, sem a Roda e sem número por pilar; com capa e plano", () => {
    wrap(<RelatorioDoMapa respostas={respostas} tamanho="essencial" academia="Ponto Alto" open onOpenChange={() => {}} />);
    expect(screen.getByText("Índice de Equilíbrio")).toBeTruthy();
    expect(screen.getByText("Suas 3 prioridades")).toBeTruthy();
    expect(screen.queryByText(new RegExp(NOME_GRAFICO_MAPA))).toBeNull();
    expect(document.body.textContent).not.toMatch(/equilíbrio \d+ de 100/);
    expect(screen.getByText("Mapa ARKE")).toBeTruthy();
    expect(screen.getByText("Seu plano de evolução")).toBeTruthy();
  });

  it("o aluno com duas avaliações: peso e cintura, com a diferença", async () => {
    wrap(<RelatorioDoMapa respostas={respostas} tamanho="completo" academia="Ponto Alto" alvoLeitura={{ aluno_id: "a1" }} open onOpenChange={() => {}} />);
    expect(await screen.findByText("Suas medidas")).toBeTruthy();
    expect(eq).toHaveBeenCalledWith("aluno_id", "a1");
    expect(screen.getByText(/Da avaliação física de 20\/11\/2026/)).toBeTruthy();
    expect(screen.getByText("80,4")).toBeTruthy();
    expect(screen.getByText("−1,6 kg desde 20/10/2026")).toBeTruthy();
    expect(screen.getByText("sem diferença desde 20/10/2026")).toBeTruthy();
  });

  it("o aluno sem avaliação: a seção de medidas não aparece", async () => {
    avaliacoes.data = [];
    wrap(<RelatorioDoMapa respostas={respostas} tamanho="completo" academia="Ponto Alto" alvoLeitura={{ aluno_id: "a2" }} open onOpenChange={() => {}} />);
    expect(await screen.findByText(/Um dos seus ombros/)).toBeTruthy();
    expect(screen.queryByText("Suas medidas")).toBeNull();
    avaliacoes.data = [{ data_avaliacao: "2026-11-20", peso_kg: 80.4, perim_cintura: 92 }];
  });

  it("academia que vende o Método: a sessão estratégica cita o Método ARKE", async () => {
    wrap(<RelatorioDoMapa respostas={respostas} tamanho="completo" academia="Ponto Alto" chamada={{ tipo: "academia", organizationId: "o1" }} open onOpenChange={() => {}} />);
    expect(await screen.findByText("Próximo passo: a sessão estratégica")).toBeTruthy();
    expect(screen.getByText(TEXTO_DA_SESSAO)).toBeTruthy();
    expect(screen.getByText(/fale com a equipe da Ponto Alto: ela apresenta o Método ARKE/)).toBeTruthy();
  });

  it("academia sem oferta do Método: o convite é o acompanhamento com a equipe, sem o Método", async () => {
    ofertas.data = [];
    wrap(<RelatorioDoMapa respostas={respostas} tamanho="completo" academia="Ponto Alto" chamada={{ tipo: "academia", organizationId: "o2" }} open onOpenChange={() => {}} />);
    expect(await screen.findByText("Próximo passo: a sessão estratégica")).toBeTruthy();
    expect(screen.getByText(/o acompanhamento é com ela/)).toBeTruthy();
    expect(screen.queryByText(/Método ARKE/)).toBeNull();
    ofertas.data = [{ nivel: "integrado", valor_varejo: 199 }];
  });

  it("a estimativa por foto só aparece com o interruptor ligado, separada das medidas, com o aviso", async () => {
    wrap(<RelatorioDoMapa respostas={respostas} tamanho="completo" academia="Ponto Alto" alvoLeitura={{ lead_id: "l1" }} open onOpenChange={() => {}} />);
    expect(await screen.findByText("Leitura postural de 02/12/2026. Registramos só os pontos do corpo, sem guardar fotos.")).toBeTruthy();
    expect(screen.queryByText("Estimativa por foto")).toBeNull();
    cleanup();
    interruptor.ligado = true;
    wrap(<RelatorioDoMapa respostas={respostas} tamanho="completo" academia="Ponto Alto" alvoLeitura={{ lead_id: "l1" }} open onOpenChange={() => {}} />);
    expect(await screen.findByText("Estimativa por foto")).toBeTruthy();
    expect(screen.getByText(/Gordura corporal entre \d+% e \d+%/)).toBeTruthy();
    expect(screen.getByText(/Não substitui a avaliação física/)).toBeTruthy();
    interruptor.ligado = false;
  });

  it("lead comercial: o Método direto da ArkeFit", () => {
    wrap(<RelatorioDoMapa respostas={respostas} tamanho="completo" academia="ArkeFit" chamada={{ tipo: "direto" }} open onOpenChange={() => {}} />);
    expect(screen.getByText(/a equipe da ArkeFit apresenta o Método ARKE/)).toBeTruthy();
  });

  it("quem já está no Método (sem chamada) não recebe convite", () => {
    wrap(<RelatorioDoMapa respostas={respostas} tamanho="completo" academia="ArkeFit" open onOpenChange={() => {}} />);
    expect(screen.queryByText(/sessão estratégica/)).toBeNull();
  });
});
