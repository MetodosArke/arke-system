import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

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
