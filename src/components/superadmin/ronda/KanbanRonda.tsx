import { FASES_RONDA_ARKEFIT, GRUPOS_RONDA_ARKEFIT, escolherRoteiro, grupoDaFase, montarRoteiro } from "@/lib/rondaArkefit";
import { CartaoRonda } from "./CartaoRonda";
import type { ItemRondaArkefit } from "./tipos";

type Roteiro = { fase: string; frente: string | null; texto: string };

/**
 * O kanban da Ronda da ArkeFit: Vendas, Clientes e Retornos. Em cada coluna,
 * os itens por fase (na ordem da lista de fases) e os feitos por último.
 */
export function KanbanRonda({
  itens,
  roteiros,
  aoAbrir,
}: {
  itens: ItemRondaArkefit[];
  roteiros: Roteiro[];
  aoAbrir: (item: ItemRondaArkefit, registrar: boolean) => void;
}) {
  const ordem = (i: ItemRondaArkefit) => (i.feito_em ? 100 : 0) + FASES_RONDA_ARKEFIT.indexOf(i.fase);
  return (
    <div className="grid gap-4 md:grid-cols-3">
      {GRUPOS_RONDA_ARKEFIT.map((g) => {
        const daColuna = itens.filter((i) => grupoDaFase(i.fase) === g.id).sort((a, b) => ordem(a) - ordem(b));
        const feitos = daColuna.filter((i) => i.feito_em).length;
        return (
          <section key={g.id} aria-label={g.titulo} className="min-w-0 space-y-2 rounded-2xl bg-foreground/[0.035] p-2.5">
            <h2 className="flex items-center justify-between px-1 text-sm font-semibold text-foreground">
              {g.titulo}
              <span className="text-xs font-normal tabular-nums text-muted-foreground">
                {feitos} de {daColuna.length}
              </span>
            </h2>
            {daColuna.length === 0 ? (
              <p className="px-1 py-4 text-center text-xs text-muted-foreground">Nada aqui hoje.</p>
            ) : (
              daColuna.map((i) => (
                <CartaoRonda
                  key={i.id}
                  item={i}
                  roteiro={montarRoteiro(escolherRoteiro(roteiros, i.fase, i.frente), { nome: i.nome, negocio: i.negocio })}
                  aoAbrir={() => aoAbrir(i, false)}
                  aoRegistrar={() => aoAbrir(i, true)}
                />
              ))
            )}
          </section>
        );
      })}
    </div>
  );
}
