import { AVISO_ESTIMATIVA, estimarComposicao, type SilhuetaGravada } from "@/lib/composicaoCorporal";
import { decimal } from "@/lib/numeros";

/**
 * A estimativa do corpo por foto para a própria pessoa (02/12/2026): a faixa
 * de % de gordura e as massas, sempre em faixa e com o aviso. Só entra onde o
 * interruptor `estimativa_corporal_visivel` está ligado; quem chama decide.
 * Estimativa que não saiu (foto ou dado que não serve): não mostra nada.
 * Não entra no score e não compara com outras pessoas.
 */
export function EstimativaParaAPessoa({ silhueta, titulo = "Estimativa por foto" }: { silhueta: unknown; titulo?: string }) {
  const e = estimarComposicao(silhueta as SilhuetaGravada | null);
  if (!e.ok) return null;
  return (
    <section className="space-y-1" aria-label={titulo}>
      <h2 className="text-sm font-semibold">{titulo}</h2>
      <p className="text-sm">
        Gordura corporal entre {decimal(e.gordura.min, 0)}% e {decimal(e.gordura.max, 0)}%.
      </p>
      <p className="text-sm">
        Massa gorda de {decimal(e.massaGorda.min)} a {decimal(e.massaGorda.max)} kg e massa magra de {decimal(e.massaMagra.min)} a{" "}
        {decimal(e.massaMagra.max)} kg.
      </p>
      <p className="text-xs text-muted-foreground">{AVISO_ESTIMATIVA}</p>
    </section>
  );
}
