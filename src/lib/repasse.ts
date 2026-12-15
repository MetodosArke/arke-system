import { reais } from "./numeros";

/**
 * Divisão de uma cobrança do Método ARKE entre ArkeFit e academia.
 *
 * Quanto a ArkeFit retém é negociado **por academia** desde 23/09/2026
 * (`organizations.repasse_tipo` / `repasse_valor`), em valor fixo por aluno ou
 * em percentual do que for cobrado dele. Antes vinha de um custo por nível
 * igual para todo mundo, o que não permitia contrato a contrato.
 *
 * A tarifa do Asaas sai da parte da ArkeFit, porque a cobrança mora na conta
 * dela: `repasse_valor` é o bruto dela. Até 15/12/2026 uma taxa de
 * processamento era somada por cima; saiu porque o contrato BaaS proíbe cobrar
 * do cliente final pelo serviço financeiro. O custo entra no preço do Método.
 *
 * Mesma conta de `public.repasse_arke` no banco e de `asaas-create-subscription`.
 * Se uma mudar, as três mudam juntas — o teste confere esta contra os mesmos
 * números que a do banco produz.
 */

/**
 * O que foi negociado com a academia. `valor` nulo = ainda não negociado.
 * `direto`: a organização da ArkeFit para o aluno do Método sem academia
 * (`organizations.metodo_direto`, 11/11/2026), onde a ArkeFit fica com o valor inteiro.
 */
export type RepasseConfig = { tipo: "fixo" | "percentual"; valor: number | null; direto?: boolean };

const centavos = (v: number) => Math.round(v * 100) / 100;

/**
 * Quanto a ArkeFit retém de uma cobrança do Método.
 * Devolve `null` quando a academia não tem repasse negociado — cair num valor
 * padrão cobraria o aluno com uma divisão que ninguém acordou.
 */
export function repasseArke(valor: number, config: RepasseConfig): number | null {
  // Sem academia, sem split: a ArkeFit fica com tudo.
  if (config.direto) return centavos(valor);
  if (config.valor === null || config.valor === undefined) return null;
  return config.tipo === "percentual" ? centavos((valor * config.valor) / 100) : centavos(config.valor);
}

/**
 * Qual configuração vale para um nível: a exceção dele, se houver, senão a
 * negociada com a academia.
 *
 * Existe porque a decisão foi manter dois níveis (Integrado e Elite), e eles
 * custam coisas diferentes de servir — Elite entrega acolhimento expandido,
 * encontros periódicos e fila prioritária, que no Mentor Centralizado é tempo
 * de gente. Um repasse só para os dois seria um retrocesso: antes eles já
 * diferiam (R$ 45 e R$ 85).
 *
 * Espelha `public.repasse_arke`. Exceção sem valor não suprime o padrão.
 */
export function resolverRepasse(padrao: RepasseConfig, excecao?: RepasseConfig | null): RepasseConfig {
  if (padrao.direto) return padrao;
  if (excecao && excecao.valor !== null && excecao.valor !== undefined) return excecao;
  return padrao;
}

/**
 * A exceção de um nível, lida da linha de `organization_planos_precificacao`.
 * Linha sem valor não é exceção: vale o negociado com a academia. Quem
 * calcula a divisão de um nível passa por aqui e por `resolverRepasse`, senão
 * a tela mostra o padrão onde o Elite tem repasse próprio.
 */
export function excecaoDoNivel(
  linha?: { repasse_tipo: string | null; repasse_valor: number | string | null } | null
): RepasseConfig | null {
  if (!linha || linha.repasse_valor === null || linha.repasse_valor === undefined) return null;
  return { tipo: linha.repasse_tipo === "percentual" ? "percentual" : "fixo", valor: Number(linha.repasse_valor) };
}

/**
 * Confere uma linha da tabela de atacado de referência (Visão Master →
 * Configurações). Devolve o problema em texto, ou `null` quando está boa. O
 * varejo sugerido precisa cobrir a referência: sugestão que não
 * cobre seria recusada na primeira cobrança da academia que a seguisse.
 */
export function conferirAtacado(referencia: number, varejoSugerido: number): string | null {
  if (!(referencia > 0)) return "Informe o repasse de referência.";
  if (!(varejoSugerido > 0)) return "Informe o varejo sugerido.";
  const divisao = dividirCobranca(varejoSugerido, { tipo: "fixo", valor: referencia });
  if (!divisao.cobreORepasse) {
    return `O varejo sugerido não cobre o repasse de ${reais(divisao.repasseArke)}.`;
  }
  return null;
}

/**
 * A prévia do Método para a gestão (13/10/2026). O Método é serviço da
 * ArkeFit ao aluno, cobrado na conta dela: o que fica com a ArkeFit aparece
 * como preço do acompanhamento, e não como taxa
 * sobre o pagamento, que é serviço do Asaas.
 */
export function previaDoMetodo(valor: number, divisao: ReturnType<typeof dividirCobranca>): string {
  if (divisao.semRepasseNegociado) return "Repasse do Método ainda não definido no contrato desta academia.";
  return `Aluno paga ${reais(valor)} pelo Método ARKE, serviço da ArkeFit · a academia recebe ${reais(divisao.liquidoAcademia)} pela entrega presencial · a ArkeFit fica com ${reais(divisao.repasseArke)} pelo acompanhamento`;
}

export function dividirCobranca(valor: number, config: RepasseConfig) {
  const repasse = repasseArke(valor, config);
  if (repasse === null) {
    return {
      repasseArke: null,
      liquidoAcademia: null,
      cobreORepasse: false,
      semRepasseNegociado: true as const,
    };
  }
  const liquidoAcademia = centavos(valor - repasse);
  return {
    repasseArke: repasse,
    liquidoAcademia,
    cobreORepasse: liquidoAcademia >= 0,
    semRepasseNegociado: false as const,
  };
}
