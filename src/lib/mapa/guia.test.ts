import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { calcularMapa, faixaDoValor } from "./calculo";
import { VERSAO_MAPA } from "./conteudo";
import { FAIXAS_DO_EQUILIBRIO, LINHA_DO_INDICE, NOME_GRAFICO_MAPA, dadosDaRoda, equilibrioDoPilar, respostasPorBloco } from "./guia";

describe("guia do Mapa", () => {
  it("organiza as respostas por bloco, com o texto das opções e o livre", () => {
    const blocos = respostasPorBloco({ "1": [2], "4": [0, 1], "32": "  lactose ", "5": [] });
    expect(blocos.map((b) => b.bloco)).toEqual(["Você", "O que você busca", "Alimentação"]);
    expect(blocos[0].itens[0]).toMatchObject({ n: 1, resposta: "26 a 35" });
    expect(blocos[1].itens).toHaveLength(1); // a 5 sem marca fica de fora
    expect(blocos[1].itens[0].resposta).toContain(", ");
    expect(blocos[2].itens[0].resposta).toBe("lactose");
  });

  it("o artigo da Central usa o mesmo nome do gráfico, e nunca o do concorrente", () => {
    for (const nome of ["painel-mapa-arke", "vm-comercial"]) {
      const artigo = readFileSync(join(__dirname, `../../content/ajuda/${nome}.md`), "utf8");
      expect(artigo, nome).toContain(NOME_GRAFICO_MAPA);
    }
    expect(NOME_GRAFICO_MAPA.toLowerCase()).not.toContain("roda da vida");
  });

  it("uma direção só: o equilíbrio mais alto é o mais em dia, e a faixa segue o rótulo", () => {
    const faixaDoEquilibrio = (e: number) => faixaDoValor(100 - e);
    expect(equilibrioDoPilar(10)).toBe(90);
    expect([100, 76].map(faixaDoEquilibrio)).toEqual(["em_dia", "em_dia"]);
    expect([75, 51].map(faixaDoEquilibrio)).toEqual(["atencao", "atencao"]);
    expect([50, 26].map(faixaDoEquilibrio)).toEqual(["prioridade", "prioridade"]);
    expect([25, 0].map(faixaDoEquilibrio)).toEqual(["cuidado", "cuidado"]);
    expect(FAIXAS_DO_EQUILIBRIO).toMatch(/Em dia acima de 75.*Atenção de 51 a 75.*Prioridade de 26 a 50.*Cuidado especial até 25/);
    // O Índice é a média dos equilíbrios dos pilares com resposta.
    const m = calcularMapa({ "15": [3], "28": [0] });
    const comResposta = dadosDaRoda(m).filter((d) => d.equilibrio != null);
    expect(m.indice).toBe(Math.round(comResposta.reduce((s, d) => s + d.equilibrio!, 0) / comResposta.length));
  });

  it("pilar sem resposta é nulo na Roda, e não zero", () => {
    const m = calcularMapa({ "15": [0] }); // só sono e energia
    const dados = dadosDaRoda(m);
    expect(dados.find((d) => d.pilar === "Sono")?.equilibrio).toBe(100);
    expect(dados.find((d) => d.pilar === "Mente")?.equilibrio).toBeNull();
    expect(dados.filter((d) => d.equilibrio === 0)).toEqual([]);
    expect(equilibrioDoPilar(null)).toBeNull();
  });

  it("a linha do Índice diz o que ele é, que o ausente não entra e a versão do cálculo", () => {
    expect(LINHA_DO_INDICE).toContain("Média dos 8 pilares da sua rotina (hábitos, não um exame de saúde)");
    expect(LINHA_DO_INDICE).toContain("sem resposta não entram na média");
    expect(LINHA_DO_INDICE).toContain(`Versão ${VERSAO_MAPA} do cálculo`);
  });
});
