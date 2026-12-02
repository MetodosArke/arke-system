import type { SilhuetaVista, Vista } from "@/lib/leituraPostural";

/**
 * A estimativa da composição do corpo por foto (decisão do responsável em
 * 02/12/2026; especificação `docs/superpowers/specs/2026-12-02-composicao-corporal-por-foto-design.md`).
 *
 * Parte da silhueta que toda leitura já grava (a largura de frente e a
 * profundidade de perfil, em pixels, no pescoço, na cintura e no quadril, mais
 * a altura do corpo em pixels) e de três dados que a pessoa informa: altura,
 * peso e o sexo para a fórmula. Tudo no aparelho; a foto não sai dele.
 *
 * O caminho: pixel → centímetro pela altura informada; largura e profundidade
 * → circunferência por elipse (Ramanujan); circunferências → % de gordura pela
 * fórmula da Marinha americana; % e peso → massa gorda e massa magra. Sempre em
 * faixa: é estimativa, e a margem da versão é ajustada pela calibração contra
 * a fita e a bioimpedância (conferencias_corporais).
 *
 * Foto que não serve não estima: a resposta diz o motivo, e a tela pede outra.
 */

export const VERSAO_COMPOSICAO = "1";

/** A margem da faixa, em pontos percentuais de gordura, por versão. */
export const MARGEM_GORDURA: Record<string, number> = { "1": 3 };

export type SexoFormula = "masculino" | "feminino";
export const ROTULO_SEXO_FORMULA: Record<SexoFormula, string> = { masculino: "Masculino", feminino: "Feminino" };

/** O que fica em `leituras_posturais.silhueta`: a silhueta por vista e os dados da pessoa. */
export type SilhuetaGravada = {
  altura_cm?: number | null;
  peso_kg?: number | null;
  sexo?: SexoFormula | null;
  por_vista?: Partial<Record<Vista, SilhuetaVista>>;
};

export type Faixa = { min: number; max: number };

export type Estimativa =
  | {
      ok: true;
      versao: string;
      /** Circunferências estimadas, em cm, com uma casa. */
      medidas: { pescoco: number; cintura: number; quadril: number };
      /** % de gordura: o valor central e a faixa, inteiros. */
      gordura: { central: number } & Faixa;
      /** Em kg, com uma casa. */
      massaGorda: Faixa;
      massaMagra: Faixa;
    }
  | { ok: false; motivo: string };

const recusa = (motivo: string): Estimativa => ({ ok: false, motivo });
const umaCasa = (n: number) => Math.round(n * 10) / 10;

/** Perímetro da elipse pelos dois diâmetros (aproximação de Ramanujan). */
export function perimetroElipse(diametroA: number, diametroB: number): number {
  const a = diametroA / 2;
  const b = diametroB / 2;
  return Math.PI * (3 * (a + b) - Math.sqrt((3 * a + b) * (a + 3 * b)));
}

/** % de gordura pela fórmula da Marinha americana, com as medidas em cm. */
export function gorduraMarinha(sexo: SexoFormula, alturaCm: number, pescoco: number, cintura: number, quadril: number): number {
  if (sexo === "masculino") {
    return 495 / (1.0324 - 0.19077 * Math.log10(cintura - pescoco) + 0.15456 * Math.log10(alturaCm)) - 450;
  }
  return 495 / (1.29579 - 0.35004 * Math.log10(cintura + quadril - pescoco) + 0.221 * Math.log10(alturaCm)) - 450;
}

type Local = "pescoco" | "cintura" | "quadril";
const LOCAIS: readonly Local[] = ["pescoco", "cintura", "quadril"];
const NOME_LOCAL: Record<Local, string> = { pescoco: "o pescoço", cintura: "a cintura", quadril: "o quadril" };

/** Centímetros de um local numa vista: pela altura informada sobre a altura do corpo na foto. */
function cmNaVista(v: SilhuetaVista, local: Local, alturaCm: number): number | null {
  const px = v.locais?.[local]?.px;
  if (!px || !v.alturaPx || v.alturaPx <= 0) return null;
  return (px * alturaCm) / v.alturaPx;
}

export function estimarComposicao(s: SilhuetaGravada | null | undefined): Estimativa {
  const altura = Number(s?.altura_cm);
  const peso = Number(s?.peso_kg);
  const sexo = s?.sexo;
  if (!(altura >= 120 && altura <= 230)) return recusa("Informe a altura, em centímetros.");
  if (!(peso >= 30 && peso <= 300)) return recusa("Informe o peso, em quilos.");
  if (sexo !== "masculino" && sexo !== "feminino") return recusa("Informe o sexo para a fórmula.");

  const frente = s?.por_vista?.frente;
  const perfil = s?.por_vista?.perfil_direito ?? s?.por_vista?.perfil_esquerdo;
  if (!frente) return recusa("Falta a foto de frente.");
  if (!perfil) return recusa("Falta a foto de perfil.");

  const medidas = {} as Record<Local, number>;
  for (const local of LOCAIS) {
    const largura = cmNaVista(frente, local, altura);
    const profundidade = cmNaVista(perfil, local, altura);
    if (largura == null) return recusa(`Na foto de frente, não deu para medir ${NOME_LOCAL[local]}. Tire de novo, com o corpo inteiro e os braços levemente afastados.`);
    if (profundidade == null) return recusa(`Na foto de perfil, não deu para medir ${NOME_LOCAL[local]}. Tire de novo, de lado e com o corpo inteiro.`);
    // Perfil que não é perfil: de lado, o corpo é mais fino que de frente.
    const razao = profundidade / largura;
    if (local !== "pescoco" && (razao < 0.4 || razao > 1.15)) {
      return recusa("A foto de perfil não parece de lado. Tire de novo, virado de lado para o celular.");
    }
    medidas[local] = perimetroElipse(largura, profundidade);
  }

  const { pescoco, cintura, quadril } = medidas;
  if (pescoco < 20 || pescoco > 70 || cintura < 45 || cintura > 200 || quadril < 60 || quadril > 200 || cintura <= pescoco) {
    return recusa("As medidas saíram fora do esperado. Tire as fotos de novo, com roupa justa e o fundo liso.");
  }
  const central = gorduraMarinha(sexo, altura, pescoco, cintura, quadril);
  if (!Number.isFinite(central) || central < 3 || central > 60) {
    return recusa("A estimativa saiu fora do esperado. Tire as fotos de novo, com roupa justa e o fundo liso.");
  }

  const margem = MARGEM_GORDURA[VERSAO_COMPOSICAO];
  const min = Math.max(3, Math.round(central - margem));
  const max = Math.min(60, Math.round(central + margem));
  return {
    ok: true,
    versao: VERSAO_COMPOSICAO,
    medidas: { pescoco: umaCasa(pescoco), cintura: umaCasa(cintura), quadril: umaCasa(quadril) },
    gordura: { central: Math.round(central), min, max },
    massaGorda: { min: umaCasa((peso * min) / 100), max: umaCasa((peso * max) / 100) },
    massaMagra: { min: umaCasa(peso - (peso * max) / 100), max: umaCasa(peso - (peso * min) / 100) },
  };
}

/** A frase de sempre, junto de qualquer número desta estimativa. */
export const AVISO_ESTIMATIVA =
  "Estimativa por foto, calculada no aparelho. Não substitui a avaliação física.";
