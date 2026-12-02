import {
  VERSAO_REGRA,
  VISTAS,
  achadosDaLeitura,
  medirLeitura,
  medirSilhueta,
  pontosParaGuardar,
  type Achado,
  type LeituraVista,
  type Mascara,
  type SilhuetaVista,
  type Vista,
} from "@/lib/leituraPostural";
import type { SexoFormula } from "@/lib/composicaoCorporal";

/**
 * A autoleitura postural do Mapa público (01/12/2026): o que sai do aparelho.
 * Só os pontos arredondados de cada vista, os achados e a silhueta (números);
 * nunca a foto. As medidas saem dos pontos já arredondados, os mesmos que a
 * edge function recebe: assim ela recalcula e chega aos mesmos achados.
 */
export type LeituraDoMapa = {
  versao_regra: string;
  pontos: Record<Vista, LeituraVista>;
  achados: Achado[];
  /** Com a altura, o peso e o sexo da estimativa corporal (02/12/2026), quando informados. */
  silhueta: (DadosDoCorpo & { por_vista: Partial<Record<Vista, SilhuetaVista>> }) | null;
};

/** O que a pessoa informa para a estimativa corporal (src/lib/composicaoCorporal.ts). */
export type DadosDoCorpo = { altura_cm: number | null; peso_kg: number | null; sexo: SexoFormula | null };
const SEM_DADOS: DadosDoCorpo = { altura_cm: null, peso_kg: null, sexo: null };

export function montarLeituraDoMapa(
  fotos: Record<Vista, { leitura: LeituraVista; mascara: Mascara | null }>,
  corpo: DadosDoCorpo = SEM_DADOS,
): LeituraDoMapa {
  const pontos = Object.fromEntries(VISTAS.map((v) => [v, pontosParaGuardar(fotos[v].leitura)])) as Record<Vista, LeituraVista>;
  const porVista: Partial<Record<Vista, SilhuetaVista>> = {};
  for (const v of VISTAS) {
    const m = fotos[v].mascara;
    const s = m ? medirSilhueta(v, pontos[v], m, corpo.altura_cm) : null;
    if (s) porVista[v] = s;
  }
  return {
    versao_regra: VERSAO_REGRA,
    pontos,
    achados: achadosDaLeitura(medirLeitura(pontos)),
    silhueta: Object.keys(porVista).length ? { ...corpo, por_vista: porVista } : null,
  };
}

/** O aviso de triagem da autoleitura: a equipe confere na conversa de retorno. */
export const AVISO_AUTOLEITURA =
  "É uma triagem feita por foto, sem diagnóstico: a equipe confere com você na conversa de retorno. Não substitui avaliação médica ou fisioterapêutica.";

/** Quem fala com a pessoa depois: a academia, ou a ArkeFit (Método direto e dia de avaliações). */
export function quemRetorna(academia: string, noDia: boolean): string {
  return noDia || /^arkefit\b/i.test(academia.trim()) ? "ArkeFit" : academia;
}
