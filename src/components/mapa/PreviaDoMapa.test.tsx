import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { calcularMapa, type Respostas } from "@/lib/mapa/calculo";
import { AVISO_AUTOLEITURA, type LeituraDoMapa } from "@/lib/mapa/autoleitura";

// O canvas não existe no jsdom: o desenho vira um marcador.
vi.mock("@/components/postural/DesenhoPostural", () => ({ DesenhoPostural: ({ rotulo }: { rotulo: string }) => <div role="img" aria-label={rotulo} /> }));
// A prévia é da página pública: não lê nada do banco.
vi.mock("@/integrations/supabase/client", () => ({ supabase: new Proxy({}, { get: () => { throw new Error("a prévia não fala com o banco"); } }) }));

import PreviaDoMapa from "./PreviaDoMapa";

const respostas: Respostas = { "1": [2], "4": [3], "9": [1], "12": [1], "15": [1], "18": [1], "23": [0], "28": [1], "33": [1], "37": [0] };
const vista = { largura: 300, altura: 400, pontos: [] };
const leitura: LeituraDoMapa = {
  versao_regra: "1",
  pontos: { frente: vista, costas: vista, perfil_direito: vista, perfil_esquerdo: vista },
  achados: [
    {
      chave: "desnivel_ombros",
      valor: 5,
      unidade: "graus",
      faixa: "moderado",
      lado: "esquerdo",
      textoEquipe: "Ombro esquerdo 5° mais baixo (moderado)",
      textoAluno: "Um dos seus ombros fica um pouco mais baixo que o outro. É comum, e o treino ajuda a equilibrar.",
    },
  ],
  silhueta: null,
};

describe("a prévia do Mapa público", () => {
  it("sem a leitura: o Índice, a Roda e quem manda o relatório, sem postura nem PDF", () => {
    render(<PreviaDoMapa respostas={respostas} quem="Ponto Alto Academia" leitura={null} />);
    expect(screen.getByRole("heading", { name: new RegExp(`Índice de Equilíbrio: ${calcularMapa(respostas).indice}`) })).toBeInTheDocument();
    expect(screen.getByRole("figure")).toBeInTheDocument();
    expect(screen.queryByText("A sua postura")).toBeNull();
    expect(screen.getByText(/chega pela equipe da Ponto Alto Academia na conversa de retorno/)).toBeInTheDocument();
    expect(screen.queryByText(/PDF/)).toBeNull();
  });

  it("com a leitura: o desenho das quatro vistas, os achados na linguagem da pessoa e o aviso de triagem", () => {
    render(<PreviaDoMapa respostas={respostas} quem="ArkeFit" leitura={leitura} />);
    expect(screen.getByRole("heading", { name: "A sua postura" })).toBeInTheDocument();
    expect(screen.getAllByRole("img", { name: /Os pontos do seu corpo/ })).toHaveLength(4);
    expect(screen.getByText(/Um dos seus ombros fica um pouco mais baixo/)).toBeInTheDocument();
    expect(screen.queryByText(/moderado/)).toBeNull();
    expect(screen.getByText(AVISO_AUTOLEITURA)).toBeInTheDocument();
    expect(screen.getByText(/chega pela equipe da ArkeFit/)).toBeInTheDocument();
  });

  it("a estimativa do corpo por foto só aparece com o interruptor ligado e com a estimativa calculada", () => {
    const vistaCorpo = (cintura: number, quadril: number) => ({
      alturaPx: 1000,
      pxPorCm: 1000 / 172,
      locais: { pescoco: { px: 82, cm: null }, cintura: { px: cintura, cm: null }, quadril: { px: quadril, cm: null } },
    });
    const comCorpo: LeituraDoMapa = {
      ...leitura,
      silhueta: { altura_cm: 172, peso_kg: 80, sexo: "masculino", por_vista: { frente: vistaCorpo(200, 210), perfil_direito: vistaCorpo(140, 150) } },
    };
    const { rerender } = render(<PreviaDoMapa respostas={respostas} quem="ArkeFit" leitura={comCorpo} />);
    expect(screen.queryByText("Estimativa por foto")).toBeNull();
    rerender(<PreviaDoMapa respostas={respostas} quem="ArkeFit" leitura={comCorpo} estimativaVisivel />);
    expect(screen.getByText("Estimativa por foto")).toBeInTheDocument();
    expect(screen.getByText(/Gordura corporal entre \d+% e \d+%/)).toBeInTheDocument();
    expect(screen.getByText(/Não substitui a avaliação física/)).toBeInTheDocument();
    // Sem altura, peso e sexo, não há estimativa: nada aparece.
    rerender(<PreviaDoMapa respostas={respostas} quem="ArkeFit" leitura={leitura} estimativaVisivel />);
    expect(screen.queryByText("Estimativa por foto")).toBeNull();
  });

  it("o mesmo texto dos dois perfis aparece uma vez só", () => {
    const dois = { ...leitura, achados: [leitura.achados[0], { ...leitura.achados[0], chave: "desnivel_quadril" as const }] };
    render(<PreviaDoMapa respostas={respostas} quem="ArkeFit" leitura={dois} />);
    expect(screen.getAllByRole("listitem")).toHaveLength(1);
  });

  it("com a leitura sem achado: diz que nada ficou fora do esperado", () => {
    render(<PreviaDoMapa respostas={respostas} quem="ArkeFit" leitura={{ ...leitura, achados: [] }} />);
    expect(screen.getByText("Nenhuma medida ficou fora do esperado.")).toBeInTheDocument();
  });
});
