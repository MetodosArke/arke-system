import type { PoseLandmarker } from "@mediapipe/tasks-vision";
import type { Mascara, Ponto } from "@/lib/leituraPostural";

/**
 * A cola com o MediaPipe Pose Landmarker (Leitura Postural, 25/11/2026).
 *
 * A biblioteca (14 MB de WASM) e o modelo completo (9 MB) só são baixados
 * quando a tela da leitura abre: o `import()` abaixo vira um arquivo à parte,
 * e o pacote inicial não muda (`pacoteInicial.guarda`). O modelo e o WASM vêm
 * do nosso domínio, com a versão no caminho e cache de 1 ano; nada vem de CDN
 * (`leituraPostural.guarda`). A foto não sai do aparelho: a leitura roda aqui.
 */
export const ARQUIVOS_POSE = {
  wasmLoaderPath: "/modelos/pose/tasks-vision-1.2.2/vision_wasm_internal.js",
  wasmBinaryPath: "/modelos/pose/tasks-vision-1.2.2/vision_wasm_internal.wasm",
  modelo: "/modelos/pose/pose_landmarker_full-float16-v1.task",
} as const;

export type ResultadoMotor = { pessoas: Ponto[][]; mascara: Mascara | null };
export type MotorPostural = { ler(imagem: ImageBitmap | HTMLCanvasElement): ResultadoMotor; fechar(): void };

/** O navegador roda WebAssembly. Sem isso, a leitura não roda neste aparelho. */
export function aparelhoSuportaLeitura(): boolean {
  return typeof WebAssembly === "object" && typeof WebAssembly.instantiate === "function";
}

/** Erro com a mensagem pronta para a tela. */
export class ErroMotor extends Error {}

let carregando: Promise<MotorPostural> | null = null;

/**
 * Carrega a biblioteca e o modelo uma vez por sessão. Tenta a GPU e cai para
 * a CPU, que resolve em modo IMAGE (menos de 1 s por foto num aparelho médio).
 * `numPoses: 2` só para saber se apareceu mais de uma pessoa.
 */
export function carregarMotor(): Promise<MotorPostural> {
  if (!aparelhoSuportaLeitura()) {
    return Promise.reject(new ErroMotor("Este aparelho não consegue fazer a leitura. Use outro celular ou computador; a avaliação digitada continua funcionando."));
  }
  carregando ??= criar().catch((e) => {
    carregando = null;
    throw e;
  });
  return carregando;
}

async function criar(): Promise<MotorPostural> {
  let modulo: typeof import("@mediapipe/tasks-vision");
  try {
    modulo = await import("@mediapipe/tasks-vision");
  } catch {
    throw new ErroMotor("Não foi possível carregar a leitura. Conecte-se à internet e tente de novo.");
  }
  const fileset = { wasmLoaderPath: ARQUIVOS_POSE.wasmLoaderPath, wasmBinaryPath: ARQUIVOS_POSE.wasmBinaryPath };
  const opcoes = (delegate: "GPU" | "CPU") => ({
    baseOptions: { modelAssetPath: ARQUIVOS_POSE.modelo, delegate },
    runningMode: "IMAGE" as const,
    numPoses: 2,
    outputSegmentationMasks: true,
  });
  let landmarker: PoseLandmarker;
  try {
    landmarker = await modulo.PoseLandmarker.createFromOptions(fileset, opcoes("GPU"));
  } catch {
    try {
      landmarker = await modulo.PoseLandmarker.createFromOptions(fileset, opcoes("CPU"));
    } catch {
      throw new ErroMotor("Não foi possível carregar o modelo da leitura. Conecte-se à internet e tente de novo.");
    }
  }
  return {
    ler(imagem) {
      const r = landmarker.detect(imagem);
      const pessoas = r.landmarks.map((pontos) => pontos.map((p) => ({ x: p.x, y: p.y, z: p.z, visibility: p.visibility })));
      // A máscara da primeira pessoa, copiada: a do MediaPipe vive só até a próxima leitura.
      const m = r.segmentationMasks?.[0];
      const mascara = m ? { largura: m.width, altura: m.height, dados: Float32Array.from(m.getAsFloat32Array()) } : null;
      r.segmentationMasks?.forEach((x) => x.close());
      return { pessoas, mascara };
    },
    fechar() {
      landmarker.close();
      carregando = null;
    },
  };
}
