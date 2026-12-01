import { existsSync, readFileSync, readdirSync } from "node:fs";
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
import { ARQUIVOS_POSE } from "./motorPostural";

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

describe("a biblioteca só na tela da leitura", () => {
  const codigo = (dir: string): { arquivo: string; texto: string }[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
      const caminho = join(dir, d.name);
      if (d.isDirectory()) return codigo(caminho);
      return /\.(ts|tsx)$/.test(d.name) && !/\.test\.tsx?$/.test(d.name) ? [{ arquivo: caminho, texto: readFileSync(caminho, "utf8") }] : [];
    });
  const src = codigo(join(RAIZ, "src"));

  it("nenhum arquivo importa o MediaPipe de forma estática (só import type e import())", () => {
    const estaticos = src
      .filter(({ texto }) => /^\s*(import|export)\s+(?!type\b)[^;]*?from\s+["']@mediapipe\/tasks-vision["']/m.test(texto))
      .map(({ arquivo }) => arquivo.slice(RAIZ.length + 1).replace(/\\/g, "/"));
    expect(estaticos).toEqual([]);
    const dinamicos = src.filter(({ texto }) => /import\(\s*["']@mediapipe\/tasks-vision["']\s*\)/.test(texto));
    expect(dinamicos.map(({ arquivo }) => arquivo.replace(/\\/g, "/").split("/src/")[1])).toEqual(["lib/motorPostural.ts"]);
  });

  it("o detector detecta", () => {
    const re = /^\s*(import|export)\s+(?!type\b)[^;]*?from\s+["']@mediapipe\/tasks-vision["']/m;
    expect('import { PoseLandmarker } from "@mediapipe/tasks-vision";').toMatch(re);
    expect('import type { PoseLandmarker } from "@mediapipe/tasks-vision";').not.toMatch(re);
  });

  it("o motor carrega o modelo e o WASM do nosso domínio, nunca de CDN", () => {
    const motor = readFileSync(join(RAIZ, "src", "lib", "motorPostural.ts"), "utf8");
    expect(motor).not.toMatch(/https?:\/\//);
    for (const caminho of Object.values(ARQUIVOS_POSE)) {
      expect(caminho).toMatch(/^\/modelos\/pose\//);
      expect(existsSync(join(RAIZ, "public", caminho)), caminho).toBe(true);
    }
    expect(ARQUIVOS_POSE.wasmLoaderPath).toContain(`tasks-vision-${versaoInstalada}/`);
  });

  it("a biblioteca está na lista do que nunca entra no pacote inicial", () => {
    expect(readFileSync(join(RAIZ, "src", "lib", "pacoteInicial.guarda.test.ts"), "utf8")).toMatch(/NUNCA_NO_INICIAL = \[[^\]]*"@mediapipe\/tasks-vision"/);
  });
});

describe("Leitura Postural: o botão de tirar a foto no teclado", () => {
  it("o campo de arquivo escondido é o peer, e o rótulo mostra o anel de foco", () => {
    const codigo = readFileSync(join(RAIZ, "src", "components", "admin", "postural", "CapturaPostural.tsx"), "utf8");
    const campo = codigo.indexOf('type="file"');
    const rotulo = codigo.indexOf("peer-focus-visible:ring-2");
    expect(codigo).toMatch(/className="peer sr-only"/);
    expect(rotulo, "o rótulo tem o anel de foco").toBeGreaterThan(-1);
    expect(campo, "o campo vem antes do rótulo (o peer só alcança o irmão seguinte)").toBeLessThan(rotulo);
  });
});

describe("o relatório para a pessoa leva só o desenho, nunca a foto", () => {
  // Decisão de 02/12/2026: no relatório do Mapa (o PDF que vai ao lead e ao
  // aluno), a postura aparece só como os pontos e as linhas redesenhados dos
  // `pontos`. Nenhuma foto real entra, nem a do aluno que autorizou guardar.
  const RELATORIO = join(RAIZ, "src", "components", "mapa", "RelatorioDoMapa.tsx");
  const codigo = readFileSync(RELATORIO, "utf8");

  it("não lê o bucket das fotos nem a marca de que elas existem", () => {
    expect(codigo).not.toMatch(/avaliacao-postural|\.storage\b|useFotosPosturais|caminhoDaFoto|fotos_guardadas|signedUrl/i);
  });

  it("o desenho da postura sai sem imagem por baixo", () => {
    const desenhos = codigo.match(/<DesenhoPostural\b[^>]*>/g) ?? [];
    expect(desenhos.length, "o relatório desenha a postura").toBeGreaterThan(0);
    for (const d of desenhos) expect(d).not.toMatch(/\bimagem\s*=/);
  });

  it("só importa componentes que também não tocam nas fotos", () => {
    const locais = [...codigo.matchAll(/from "@\/components\/([^"]+)"/g)].map((m) => m[1]);
    for (const l of locais) {
      const caminho = ["tsx", "ts"].map((ext) => join(RAIZ, "src", "components", `${l}.${ext}`)).find((c) => existsSync(c));
      if (!caminho) continue;
      expect(readFileSync(caminho, "utf8"), l).not.toMatch(/avaliacao-postural|\.storage\b|useFotosPosturais/);
    }
  });
});
