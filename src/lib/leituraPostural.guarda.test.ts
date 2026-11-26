import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  CHAVES_MEDIDA,
  RODAPE_LEITURA,
  TIPO_DA_CHAVE,
  UNIDADE_DO_TIPO,
  compararLeituras,
  textoAluno,
  type Faixa,
  type Lado,
  type Medida,
} from "./leituraPostural";

/**
 * Leitura Postural (25/11/2026): a foto é lida no aparelho, pelo MediaPipe
 * Pose Landmarker. Esta guarda trava:
 * - o modelo e o WASM servidos do nosso domínio, com a versão no nome e cache
 *   de 1 ano; nada vem de CDN em tempo de execução.
 */
const RAIZ = join(__dirname, "..", "..");
const POSE = join(RAIZ, "public", "modelos", "pose");
const versaoInstalada = (JSON.parse(readFileSync(join(RAIZ, "package.json"), "utf8")) as { dependencies: Record<string, string> })
  .dependencies["@mediapipe/tasks-vision"];
const vercel = JSON.parse(readFileSync(join(RAIZ, "vercel.json"), "utf8")) as {
  headers: { source: string; headers: { key: string; value: string }[] }[];
};

describe("o modelo e o WASM no nosso domínio", () => {
  it("a biblioteca entra com versão exata", () => {
    expect(versaoInstalada).toMatch(/^\d+\.\d+\.\d+$/);
  });

  it("o modelo completo e o WASM da versão instalada estão em public/modelos/pose", () => {
    expect(existsSync(join(POSE, "pose_landmarker_full-float16-v1.task"))).toBe(true);
    for (const arquivo of ["vision_wasm_internal.js", "vision_wasm_internal.wasm"]) {
      expect(existsSync(join(POSE, `tasks-vision-${versaoInstalada}`, arquivo)), arquivo).toBe(true);
    }
  });

  it("os arquivos do modelo têm cache de 1 ano", () => {
    const modelos = vercel.headers.find((h) => h.source === "/modelos/(.*)");
    expect(modelos?.headers.find((h) => h.key === "Cache-Control")?.value).toBe("public, max-age=31536000, immutable");
  });

  it("a contagem de uso que a biblioteca manda ao Google fica bloqueada pelo CSP", () => {
    // O pacote tenta mandar, de minuto em minuto, o nome da tarefa e tempos de
    // execução a odml.pa.googleapis.com. Não leva foto nem ponto, mas a
    // promessa é que nada sai do aparelho: o connect-src não libera o Google.
    const csp = vercel.headers.find((h) => h.source === "/(.*)")?.headers.find((h) => h.key === "Content-Security-Policy")?.value ?? "";
    const connectSrc = csp.match(/connect-src ([^;]+)/)?.[1] ?? "";
    expect(connectSrc).not.toBe("");
    expect(connectSrc).not.toMatch(/googleapis|\*\.google|https:(\s|$)|\*(\s|$)/);
  });
});

describe("o texto do aluno", () => {
  // O resultado é triagem conferida pelo professor (especificação, "Os textos"):
  // o aluno nunca lê diagnóstico, lesão nem problema, e todo achado termina
  // com o que o treino faz por aquilo.
  const PROIBIDAS = /diagn[oó]stic|les[aã]o|les[oõ]es|problema/i;
  const faixas: Faixa[] = ["leve", "moderado", "acentuado"];
  const lados: (Lado | null)[] = ["direito", "esquerdo", null];
  const medidas: Medida[] = CHAVES_MEDIDA.flatMap((chave) =>
    faixas.flatMap((faixa) =>
      lados.flatMap((lado) =>
        (["dentro", "fora"] as const).map((direcao) => ({
          chave,
          situacao: "medida" as const,
          valor: 12,
          unidade: UNIDADE_DO_TIPO[TIPO_DA_CHAVE[chave]],
          faixa,
          lado,
          direcao,
        })),
      ),
    ),
  );

  it("nenhum achado usa as palavras proibidas, e todos terminam com o que o treino faz", () => {
    for (const m of medidas) {
      const t = textoAluno(m);
      expect(t, m.chave).not.toMatch(PROIBIDAS);
      expect(t, m.chave).toMatch(/(Vamos|treino)[^.]*\.$/);
    }
  });

  it("nem a comparação nem o rodapé", () => {
    const menor = medidas.map((m) => ({ ...m, valor: 2 }));
    const textos = [
      ...compararLeituras(medidas, menor).map((c) => c.textoAluno),
      ...compararLeituras(medidas, medidas).map((c) => c.textoAluno),
      RODAPE_LEITURA,
    ];
    expect(textos.length).toBeGreaterThan(10);
    for (const t of textos) expect(t ?? "").not.toMatch(PROIBIDAS);
  });

  it("o detector detecta", () => {
    expect("Seu problema no joelho").toMatch(PROIBIDAS);
    expect("Diagnóstico").toMatch(PROIBIDAS);
  });
});

describe("a saída do aluno apaga as fotos da avaliação postural", () => {
  // A linha sai pelo banco (anonimizar_dados_do_aluno e a cascata da
  // exclusão); o arquivo, pela edge function. Linha e arquivo são o mesmo dado.
  it.each([
    ["excluir-aluno", /apagarArquivosDoAluno\([\s\S]*?\[[^\]]*"avaliacao-postural"[^\]]*\]/],
    ["anonimizar-aluno", /apagarArquivosDoAluno\([\s\S]*?\[[^\]]*"avaliacao-postural"[^\]]*\]/],
    ["encerramento-organizacao", /BUCKETS_DA_ORGANIZACAO = \[[^\]]*"avaliacao-postural"/],
  ])("%s", (funcao, padrao) => {
    expect(readFileSync(join(RAIZ, "supabase", "functions", funcao, "index.ts"), "utf8")).toMatch(padrao);
  });
});
