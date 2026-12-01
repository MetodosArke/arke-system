import { HandCoins } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ErroAoCarregar } from "@/components/ErroAoCarregar";
import { PrestadorPagamentos } from "@/components/pagamento/PrestadorPagamentos";
import { useGanhosDaParceira } from "@/hooks/useParceira";
import { contaNoTotal, ganhosPorMes, nomeDoMes, situacaoDoGanho } from "@/lib/parceira";
import { formatarDataBR } from "@/lib/dataBrasilia";
import { decimal, reais } from "@/lib/numeros";

/**
 * Os ganhos da academia parceira (Módulo Parceiro, 01/12/2026): o mês atual e
 * os anteriores, cada comissão (indicado, mensalidade, porcentagem, valor,
 * data e situação) e o total. Na parceira por split, o Asaas paga direto na
 * conta dela; na por repasse, a ArkeFit transfere por PIX depois de conferir.
 */
export default function ParceiraGanhos() {
  const ganhos = useGanhosDaParceira();
  const meses = ganhosPorMes(ganhos.data ?? []);
  const total = Math.round((ganhos.data ?? []).filter(contaNoTotal).reduce((s, g) => s + Number(g.valor) * 100, 0)) / 100;

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <div className="space-y-1">
        <h1 className="flex items-center gap-2 text-xl font-bold">
          <HandCoins className="h-5 w-5 text-primary" aria-hidden /> Ganhos
        </h1>
        <p className="text-sm text-muted-foreground">
          A comissão de cada mensalidade do Método ARKE paga pelos seus indicados. Total até hoje: <b className="text-foreground">{reais(total)}</b>.
        </p>
      </div>

      {ganhos.isLoading && (
        <p className="text-sm text-muted-foreground" role="status">
          Carregando…
        </p>
      )}
      {ganhos.error && <ErroAoCarregar oQue="os ganhos" onTentarDeNovo={() => void ganhos.refetch()} tentando={ganhos.isFetching} />}
      {!ganhos.isLoading && !ganhos.error && meses.length === 0 && (
        <Card>
          <CardContent className="py-8 text-center text-sm text-muted-foreground">
            Ainda não há ganhos. Quando um indicado aderir ao Método e pagar a mensalidade, a comissão aparece aqui.
          </CardContent>
        </Card>
      )}
      {meses.map((m) => (
        <Card key={m.mes}>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center justify-between text-base">
              <span className="capitalize">{nomeDoMes(m.mes)}</span>
              <span className="tabular-nums">{reais(m.total)}</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="divide-y p-0">
            {m.itens.map((g) => (
              <div key={g.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{g.indicado}</p>
                  <p className="text-xs text-muted-foreground">
                    {g.valor_mensalidade !== null
                      ? `Mensalidade de ${reais(g.valor_mensalidade)} · ${decimal(g.percentual, 2)}% · ${formatarDataBR(g.data_pagamento)}`
                      : formatarDataBR(g.data_pagamento)}
                  </p>
                </div>
                <div className="text-right">
                  <p className={`text-sm tabular-nums ${g.status === "estornada" ? "text-muted-foreground line-through" : ""}`}>{reais(g.valor)}</p>
                  <p className={`text-xs ${g.situacao === "segurado" || g.situacao === "saldo_devedor" ? "text-warning" : "text-muted-foreground"}`}>
                    {situacaoDoGanho(g)}
                  </p>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      ))}

      <p className="text-xs text-muted-foreground">
        A comissão é receita da sua academia: emita a nota fiscal (ou o recibo, se for pessoa física) da indicação no seu CNPJ. A
        ArkeFit não emite nota por você.
      </p>
      <PrestadorPagamentos />
    </div>
  );
}
