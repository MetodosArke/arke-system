/**
 * Cobrança avulsa no Asaas: validar, emitir sem duplicar e cancelar.
 *
 * Sem Deno e sem Supabase de propósito, para `npm run sandbox:avulsa`
 * exercitar este código e não uma cópia dele — o mesmo critério do `fluxo.ts`
 * do cartão, do ciclo de assinatura e da conta da academia.
 *
 * A emissão é idempotente pelo `externalReference` (`avulsa:<id da linha>`):
 * antes de criar, pergunta ao Asaas se a cobrança daquela linha já existe. É
 * o que torna seguro repetir uma emissão cuja resposta se perdeu — sem isso,
 * "tentar de novo" mandaria ao aluno duas faturas da mesma taxa.
 */

export const TIPOS_COBRANCA_AVULSA = [
  "taxa_matricula",
  "avaliacao_fisica",
  "personal",
  "diaria",
  "produto",
  "outro",
] as const;
export type TipoCobrancaAvulsa = (typeof TIPOS_COBRANCA_AVULSA)[number];

/** Descrição sugerida quando a equipe não escreve outra. */
export const DESCRICAO_PADRAO: Record<TipoCobrancaAvulsa, string> = {
  taxa_matricula: "Taxa de matrícula",
  avaliacao_fisica: "Avaliação física",
  personal: "Aula com personal",
  diaria: "Diária",
  produto: "Produto",
  outro: "Cobrança avulsa",
};

/**
 * O Asaas recusa cobrança abaixo de R$ 5,00 quando o aluno escolhe a forma de
 * pagamento na fatura (visto no sandbox em 24/09/2026). Dizer antes poupa uma
 * ida ao gateway e uma linha para desfazer.
 */
export const VALOR_MINIMO = 5;
/**
 * Teto de sanidade, não regra de negócio: pega o "12000" digitado no lugar de
 * "120,00" antes que vire fatura na caixa do aluno.
 */
export const VALOR_MAXIMO = 10_000;
/** Vencimento no máximo um ano à frente: além disso é quase certo engano. */
export const DIAS_MAXIMOS_VENCIMENTO = 365;

export type PedidoCobranca = {
  tipo: TipoCobrancaAvulsa;
  descricao: string;
  valor: number;
  vencimento: string;
};

/** Soma dias a uma data AAAA-MM-DD sem passar por fuso nenhum. */
function somarDias(data: string, dias: number): string {
  const [a, m, d] = data.split("-").map(Number);
  const r = new Date(Date.UTC(a, m - 1, d + dias));
  const dois = (n: number) => String(n).padStart(2, "0");
  return `${r.getUTCFullYear()}-${dois(r.getUTCMonth() + 1)}-${dois(r.getUTCDate())}`;
}

/**
 * Confere e normaliza o pedido. `hoje` é a data de Brasília (injetada, para
 * ser testável): o Asaas recusa vencimento no passado, e dizer isso antes
 * poupa uma ida ao gateway e uma linha para desfazer.
 */
export function validarCobrancaAvulsa(
  entrada: { tipo?: unknown; descricao?: unknown; valor?: unknown; vencimento?: unknown },
  hoje: string,
): { ok: true; pedido: PedidoCobranca } | { ok: false; erro: string } {
  const tipo = String(entrada.tipo ?? "") as TipoCobrancaAvulsa;
  if (!TIPOS_COBRANCA_AVULSA.includes(tipo)) return { ok: false, erro: "Tipo de cobrança inválido." };

  const descricao = String(entrada.descricao ?? "").trim() || DESCRICAO_PADRAO[tipo];
  if (descricao.length < 3 || descricao.length > 120) {
    return { ok: false, erro: "A descrição precisa ter entre 3 e 120 caracteres." };
  }

  const valor = typeof entrada.valor === "number" ? entrada.valor : Number(String(entrada.valor ?? "").replace(",", "."));
  if (!Number.isFinite(valor) || valor <= 0) return { ok: false, erro: "Informe um valor maior que zero." };
  if (valor < VALOR_MINIMO) return { ok: false, erro: "O Asaas só emite cobrança a partir de R$ 5,00." };
  if (Math.abs(valor * 100 - Math.round(valor * 100)) > 1e-6) {
    return { ok: false, erro: "O valor aceita no máximo duas casas decimais." };
  }
  if (valor > VALOR_MAXIMO) {
    return { ok: false, erro: `Valor acima de R$ ${VALOR_MAXIMO.toLocaleString("pt-BR")} — confira se não sobrou um zero.` };
  }

  const vencimento = entrada.vencimento ? String(entrada.vencimento) : hoje;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(vencimento) || Number.isNaN(Date.parse(`${vencimento}T12:00:00Z`))) {
    return { ok: false, erro: "Data de vencimento inválida." };
  }
  if (vencimento < hoje) return { ok: false, erro: "O vencimento não pode ser no passado." };
  if (vencimento > somarDias(hoje, DIAS_MAXIMOS_VENCIMENTO)) {
    return { ok: false, erro: "O vencimento pode ser no máximo daqui a um ano." };
  }

  return { ok: true, pedido: { tipo, descricao, valor: Math.round(valor * 100) / 100, vencimento } };
}

// --- Asaas ---------------------------------------------------------------------
// A conversa com o Asaas mora no adaptador (`_shared/pagamentos/asaas.ts`, degrau 2
// do motor de pagamentos). Estes nomes ficam aqui, com a assinatura de antes, para
// a matrícula, a saída do aluno, os testes e os scripts de sandbox não mudarem.
export {
  cancelarCobranca,
  clientePrecisaReativar,
  cobrancaPorReferencia,
  emitirCobrancaAvulsa,
  obterOuCriarCustomer,
  type CobrancaAsaas,
  type ResultadoCancelamento,
  type ResultadoEmissao,
} from "../_shared/pagamentos/asaas.ts";
