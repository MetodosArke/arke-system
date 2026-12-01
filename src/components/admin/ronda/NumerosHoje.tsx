import { CalendarClock } from "lucide-react";
import { ErroAoCarregar } from "@/components/ErroAoCarregar";
import { ROTULO_CANAL, contatosPorCanal, etapasDoFunil, porcento, type CanalRonda, type NumerosRondaAcademia } from "@/lib/rondaDiaria";

const CANAIS = Object.keys(ROTULO_CANAL) as CanalRonda[];

function Caixa({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section aria-label={titulo} className="min-w-0 rounded-lg border bg-card p-3">
      <h2 className="text-xs text-muted-foreground">{titulo}</h2>
      {children}
    </section>
  );
}

/** O Objetivo do dia em anel: feitos sobre o total. */
function Anel({ feitos, total }: { feitos: number; total: number }) {
  const pct = porcento(feitos, total) ?? 0;
  const raio = 26;
  const volta = 2 * Math.PI * raio;
  return (
    <div className="mt-1 flex items-center gap-3">
      <svg viewBox="0 0 64 64" className="h-16 w-16 shrink-0 -rotate-90" role="img" aria-label={`Objetivo do dia: ${feitos} de ${total} feitos, ${pct}%`}>
        <circle cx="32" cy="32" r={raio} fill="none" stroke="hsl(var(--muted))" strokeWidth="8" />
        <circle cx="32" cy="32" r={raio} fill="none" stroke="hsl(var(--success))" strokeWidth="8" strokeLinecap="round" strokeDasharray={`${(pct / 100) * volta} ${volta}`} />
      </svg>
      <div>
        <p className="text-2xl font-semibold tabular-nums text-foreground">
          {feitos}
          <span className="text-base font-normal text-muted-foreground"> de {total}</span>
        </p>
        <p className="text-xs text-muted-foreground">{total ? `${pct}% feito` : "Nada na Ronda"}</p>
      </div>
    </div>
  );
}

/** Uma barra horizontal com o rótulo e o número escritos (a barra só reforça). */
function Barra({ rotulo, valor, maximo, detalhe }: { rotulo: string; valor: number; maximo: number; detalhe?: string }) {
  return (
    <li className="space-y-0.5">
      <div className="flex justify-between gap-2 text-xs">
        <span className="text-foreground">{rotulo}</span>
        <span className="tabular-nums text-muted-foreground">
          {valor}
          {detalhe ? ` · ${detalhe}` : ""}
        </span>
      </div>
      <div className="h-1.5 rounded-full bg-muted" aria-hidden>
        <div className="h-1.5 rounded-full bg-primary" style={{ width: `${maximo ? (valor / maximo) * 100 : 0}%` }} />
      </div>
    </li>
  );
}

/**
 * Os números no topo da aba "Hoje" (01/12/2026): o Objetivo do dia, os
 * contatos do dia por canal, a conversão dos últimos 30 dias (dos números da
 * academia) e os retornos agendados para hoje e amanhã.
 */
export function NumerosHoje({
  itens,
  contatos,
  retornos,
  numeros30,
}: {
  itens: { feito_em: string | null }[];
  contatos: { canal: string }[];
  retornos: { hoje: number; amanha: number };
  numeros30: { data?: NumerosRondaAcademia; isLoading: boolean; isError: boolean; isFetching: boolean; refetch: () => unknown };
}) {
  const feitos = itens.filter((i) => i.feito_em).length;
  const porCanal = contatosPorCanal(contatos);
  const maxCanal = Math.max(...CANAIS.map((c) => porCanal[c]));
  const funil = numeros30.data ? etapasDoFunil(numeros30.data.funil) : null;
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <Caixa titulo="Objetivo do dia">
        <Anel feitos={feitos} total={itens.length} />
      </Caixa>
      <Caixa titulo={`Contatos do dia por canal: ${contatos.length}`}>
        <ul className="mt-2 space-y-1.5">
          {CANAIS.map((c) => (
            <Barra key={c} rotulo={ROTULO_CANAL[c]} valor={porCanal[c]} maximo={maxCanal} />
          ))}
        </ul>
      </Caixa>
      <Caixa titulo="Conversão dos últimos 30 dias">
        {numeros30.isLoading ? (
          <p className="mt-2 text-xs text-muted-foreground" role="status">
            Carregando…
          </p>
        ) : numeros30.isError || !funil ? (
          <ErroAoCarregar oQue="a conversão" onTentarDeNovo={() => void numeros30.refetch()} tentando={numeros30.isFetching} className="mt-2" />
        ) : (
          <ul className="mt-2 space-y-1.5">
            {funil.map((e) => (
              <Barra key={e.etapa} rotulo={e.etapa} valor={e.total} maximo={funil[0].total} detalhe={e.conversao === null ? undefined : `${e.conversao}%`} />
            ))}
          </ul>
        )}
      </Caixa>
      <Caixa titulo="Retornos agendados">
        <div className="mt-2 grid grid-cols-2 gap-2">
          <div>
            <p className="flex items-center gap-1 text-2xl font-semibold tabular-nums text-foreground">
              <CalendarClock className="h-4 w-4 text-primary" aria-hidden />
              {retornos.hoje}
            </p>
            <p className="text-xs text-muted-foreground">hoje</p>
          </div>
          <div>
            <p className="text-2xl font-semibold tabular-nums text-foreground">{retornos.amanha}</p>
            <p className="text-xs text-muted-foreground">amanhã</p>
          </div>
        </div>
      </Caixa>
    </div>
  );
}
