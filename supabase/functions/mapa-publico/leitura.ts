/**
 * A autoleitura postural do Mapa público (01/12/2026), conferida antes de ir
 * ao banco. Sem Deno e sem Supabase, para o teste do app exercitar este código.
 *
 * Do navegador chegam o token de uso único, os pontos de cada vista, os
 * achados que a tela mostrou e a silhueta. As medidas e os achados que ficam
 * gravados são recalculados aqui, dos pontos, pela mesma regra pura do app
 * (`leituraPostural.ts`, espelho byte a byte de `src/lib/leituraPostural.ts`):
 * achado que a regra não dá é recusado. Campo fora da lista (uma foto, por
 * exemplo) é recusado.
 */
import {
  VERSAO_REGRA,
  VISTAS,
  achadosDaLeitura,
  medirLeitura,
  type Achado,
  type LeituraVista,
  type LocalSilhueta,
  type Medida,
  type SilhuetaVista,
  type Vista,
} from "./leituraPostural.ts";

export type PedidoLeituraDoMapa = {
  token: string;
  versao_regra: string;
  medidas: { lista: Medida[] };
  achados: Achado[];
  pontos: Partial<Record<Vista, LeituraVista>>;
  /** Com a estimativa corporal (02/12/2026): a altura, o peso e o sexo para a fórmula, que a pessoa informa. */
  silhueta: {
    altura_cm: number | null;
    peso_kg: number | null;
    sexo: "masculino" | "feminino" | null;
    por_vista: Partial<Record<Vista, SilhuetaVista>>;
  } | null;
};

export const LEITURA_SEM_FOTO = "A leitura não leva foto: só os pontos do corpo.";
export const ACHADO_FORA_DA_REGRA = "Os achados não batem com a regra da leitura.";
const FORA_DO_FORMATO = "A leitura não está no formato esperado.";

const CAMPOS = new Set(["versao_regra", "pontos", "achados", "silhueta"]);
const LOCAIS: readonly LocalSilhueta[] = ["pescoco", "cintura", "quadril", "coxa", "braco"];
const numero = (v: unknown, min: number, max: number): v is number => typeof v === "number" && Number.isFinite(v) && v >= min && v <= max;
const objeto = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);

function vistaLimpa(v: unknown): LeituraVista | null {
  if (!objeto(v) || !numero(v.largura, 1, 10_000) || !numero(v.altura, 1, 10_000) || !Array.isArray(v.pontos) || v.pontos.length !== 33) return null;
  const pontos = [];
  for (const p of v.pontos) {
    if (!objeto(p) || !numero(p.x, -1, 2) || !numero(p.y, -1, 2) || !numero(p.visibility ?? 1, 0, 1)) return null;
    pontos.push({ x: p.x, y: p.y, visibility: (p.visibility ?? 1) as number });
  }
  return { largura: Math.round(v.largura), altura: Math.round(v.altura), pontos };
}

function silhuetaLimpa(v: unknown): SilhuetaVista | null {
  if (!objeto(v) || !numero(v.alturaPx, 0, 20_000) || !(v.pxPorCm === null || numero(v.pxPorCm, 0, 1_000)) || !objeto(v.locais)) return null;
  const locais: SilhuetaVista["locais"] = {};
  for (const [local, m] of Object.entries(v.locais)) {
    if (!LOCAIS.includes(local as LocalSilhueta) || !objeto(m) || !numero(m.px, 0, 20_000) || !(m.cm === null || numero(m.cm, 0, 1_000))) return null;
    locais[local as LocalSilhueta] = { px: m.px, cm: m.cm as number | null };
  }
  return { alturaPx: v.alturaPx, pxPorCm: v.pxPorCm as number | null, locais };
}

const assinatura = (a: Record<string, unknown>) => `${a.chave}|${a.faixa}|${a.lado ?? ""}`;

export function validarLeituraDoMapa(corpo: Record<string, unknown>): { ok: true; pedido: PedidoLeituraDoMapa } | { ok: false; erro: string } {
  const token = typeof corpo.token === "string" ? corpo.token.trim().toLowerCase() : "";
  if (!/^[0-9a-f]{64}$/.test(token)) return { ok: false, erro: "O link da leitura não é válido. Envie o Mapa de novo." };
  const leitura = corpo.leitura;
  if (!objeto(leitura)) return { ok: false, erro: FORA_DO_FORMATO };
  const bruto = JSON.stringify(leitura);
  if (/data:image|base64|"(fotos?|imagem|image)[a-z_]*"\s*:/i.test(bruto) || bruto.length > 150_000) return { ok: false, erro: LEITURA_SEM_FOTO };
  if (Object.keys(leitura).some((k) => !CAMPOS.has(k))) return { ok: false, erro: LEITURA_SEM_FOTO };
  if (leitura.versao_regra !== VERSAO_REGRA) return { ok: false, erro: FORA_DO_FORMATO };

  // As quatro vistas do protocolo, só com x, y e a visibilidade de cada ponto.
  if (!objeto(leitura.pontos)) return { ok: false, erro: FORA_DO_FORMATO };
  const pontos: Partial<Record<Vista, LeituraVista>> = {};
  for (const [vista, v] of Object.entries(leitura.pontos)) {
    const limpa = VISTAS.includes(vista as Vista) ? vistaLimpa(v) : null;
    if (!limpa) return { ok: false, erro: FORA_DO_FORMATO };
    pontos[vista as Vista] = limpa;
  }
  if (VISTAS.some((v) => !pontos[v])) return { ok: false, erro: "Faltam fotos: a leitura usa as quatro." };

  let silhueta: PedidoLeituraDoMapa["silhueta"] = null;
  if (leitura.silhueta != null) {
    if (!objeto(leitura.silhueta) || !objeto(leitura.silhueta.por_vista)) return { ok: false, erro: FORA_DO_FORMATO };
    const porVista: Partial<Record<Vista, SilhuetaVista>> = {};
    for (const [vista, s] of Object.entries(leitura.silhueta.por_vista)) {
      const limpa = VISTAS.includes(vista as Vista) ? silhuetaLimpa(s) : null;
      if (!limpa) return { ok: false, erro: FORA_DO_FORMATO };
      porVista[vista as Vista] = limpa;
    }
    // Os dados da estimativa corporal: nulos ou dentro da faixa, e nada além deles.
    const { altura_cm, peso_kg, sexo } = leitura.silhueta;
    if (Object.keys(leitura.silhueta).some((k) => !["altura_cm", "peso_kg", "sexo", "por_vista"].includes(k))) return { ok: false, erro: FORA_DO_FORMATO };
    if (!(altura_cm == null || numero(altura_cm, 120, 230))) return { ok: false, erro: FORA_DO_FORMATO };
    if (!(peso_kg == null || numero(peso_kg, 30, 300))) return { ok: false, erro: FORA_DO_FORMATO };
    if (!(sexo == null || sexo === "masculino" || sexo === "feminino")) return { ok: false, erro: FORA_DO_FORMATO };
    silhueta = Object.keys(porVista).length
      ? { altura_cm: (altura_cm as number | null) ?? null, peso_kg: (peso_kg as number | null) ?? null, sexo: (sexo as "masculino" | "feminino" | null) ?? null, por_vista: porVista }
      : null;
  }

  // A regra decide: os achados da tela têm de ser os que os pontos dão.
  const medidas = medirLeitura(pontos, VERSAO_REGRA);
  const achados = achadosDaLeitura(medidas);
  if (!Array.isArray(leitura.achados) || !leitura.achados.every(objeto)) return { ok: false, erro: ACHADO_FORA_DA_REGRA };
  const daTela = (leitura.achados as Record<string, unknown>[]).map(assinatura).sort();
  const daRegra = achados.map(assinatura).sort();
  if (daTela.length !== daRegra.length || daTela.some((a, i) => a !== daRegra[i])) return { ok: false, erro: ACHADO_FORA_DA_REGRA };

  return { ok: true, pedido: { token, versao_regra: VERSAO_REGRA, medidas: { lista: medidas }, achados, pontos, silhueta } };
}
