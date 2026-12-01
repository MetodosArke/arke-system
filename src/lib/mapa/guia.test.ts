import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { NOME_GRAFICO_MAPA, respostasPorBloco } from "./guia";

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
});
