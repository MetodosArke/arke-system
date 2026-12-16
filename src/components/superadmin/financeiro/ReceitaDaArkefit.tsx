import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ErroAoCarregar } from "@/components/ErroAoCarregar";
import { reais } from "@/lib/numeros";
import { formatarDataBR } from "@/lib/dataBrasilia";
import { receitaDaArkefit } from "@/lib/financeiroArkefit";
import { CHAVE_FINANCEIRO, useAcademiasDoFinanceiro } from "@/components/superadmin/financeiro/consultas";

const inteiro = (v: number) => Math.round(v).toLocaleString("pt-BR");

/** Só o dinheiro da ArkeFit, recebido e já sem a tarifa do Asaas, por origem. */
export function ReceitaDaArkefit() {
  const [meses, setMeses] = useState(6);
  const consulta = useQuery({
    queryKey: [CHAVE_FINANCEIRO, "receita", meses],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_superadmin_receita_historica", { _meses: meses });
      if (error) throw error;
      return receitaDaArkefit(data ?? []);
    },
  });
  const academias = useAcademiasDoFinanceiro();
  const serie = consulta.data ?? [];
  const atual = serie.at(-1);
  const maior = Math.max(...serie.map((m) => m.total), 0);
  const emAtraso = (academias.data ?? []).reduce((t, a) => t + a.emAtraso, 0);

  return (
    <section aria-labelledby="titulo-receita" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="titulo-receita" className="text-lg font-bold">
          Receita da ArkeFit
        </h2>
        <div className="flex gap-2" role="group" aria-label="Período do histórico">
          {[6, 12].map((m) => (
            <Button key={m} size="sm" variant={meses === m ? "secondary" : "outline"} aria-pressed={meses === m} onClick={() => setMeses(m)}>
              {m} meses
            </Button>
          ))}
        </div>
      </div>
      <Card>
        <CardContent className="p-4">
          {consulta.isError ? (
            <ErroAoCarregar oQue="a receita" onTentarDeNovo={() => void consulta.refetch()} tentando={consulta.isFetching} />
          ) : !atual ? (
            <p role="status" className="text-sm text-muted-foreground">
              Carregando a receita...
            </p>
          ) : (
            <div className="grid gap-6 lg:grid-cols-[18rem_minmax(0,1fr)] lg:gap-10">
              <div>
                <p className="text-sm text-muted-foreground">Recebido em {formatarDataBR(atual.mes, { month: "long" })}, até hoje</p>
                <p className="vm-numero text-3xl font-bold">{reais(atual.total)}</p>
                <dl className="mt-3 space-y-2 text-sm [&_dd]:whitespace-nowrap [&_dd]:text-right [&_dd]:tabular-nums [&_div]:flex [&_div]:justify-between [&_div]:gap-5">
                  <div>
                    <dt>Mensalidade das academias</dt>
                    <dd>{reais(atual.mensalidades)}</dd>
                  </div>
                  <div>
                    <dt>Nossa parte do Método</dt>
                    <dd>{reais(atual.metodo)}</dd>
                  </div>
                  {emAtraso > 0 && (
                    <div className="font-semibold text-destructive">
                      <dt>Em atraso</dt>
                      <dd>{reais(emAtraso)}</dd>
                    </div>
                  )}
                </dl>
                <p className="mt-3 text-xs text-muted-foreground">
                  Já sem a tarifa do Asaas. O que o aluno paga à academia não entra aqui, porque não é da ArkeFit.
                </p>
              </div>
              {maior <= 0 ? (
                <p className="self-center text-sm text-muted-foreground">
                  Nenhum pagamento confirmado neste período. O gráfico aparece com o primeiro recebimento.
                </p>
              ) : (
                <div className="min-w-0">
                  <div className="overflow-x-auto">
                    <ul className="flex h-52 items-end gap-2" aria-label="Receita por mês, em reais">
                      {serie.map((m) => (
                        <li
                          key={m.mes}
                          className="flex h-full min-w-[2.75rem] flex-1 flex-col justify-end text-center text-xs"
                          title={`Método ${reais(m.metodo)}, mensalidade das academias ${reais(m.mensalidades)}`}
                        >
                          <span className="tabular-nums">{inteiro(m.total)}</span>
                          <span className="block rounded-t bg-primary" style={{ height: `${(Math.max(m.metodo, 0) / maior) * 78}%` }} />
                          <span className="block bg-foreground/65" style={{ height: `${(Math.max(m.mensalidades, 0) / maior) * 78}%` }} />
                          <span className="pt-1 text-muted-foreground">{formatarDataBR(m.mes, { month: "short" }).replace(".", "")}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-sm bg-primary" aria-hidden="true" /> Método
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-sm bg-foreground/65" aria-hidden="true" /> Mensalidade das academias
                    </span>
                    <span>Valores em R$</span>
                  </p>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </section>
  );
}
