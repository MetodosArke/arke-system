import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  ComposedChart,
  Bar,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import { TrendingUp, TrendingDown, Minus } from "lucide-react";
import { decimal } from "@/lib/numeros";

type PontoHistorico = {
  mes: string;
  receita_metodo_arke: number;
  receita_mensalidades: number;
  receita_b2b: number;
  receita_total: number;
  repasse_arke: number;
  mrr_contratado: number | null;
  arr_contratado: number | null;
};

const PERIODOS = [
  { valor: 6, label: "6 meses" },
  { valor: 12, label: "12 meses" },
  { valor: 24, label: "24 meses" },
] as const;

const formatarMoeda = (valor: number) =>
  valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

const formatarMoedaCompacta = (valor: number) =>
  valor >= 1000 ? `R$ ${decimal(valor / 1000, valor >= 10000 ? 0 : 1)}k` : `R$ ${decimal(valor, 0)}`;

const formatarMesCurto = (mes: string) => {
  // mes vem como 'YYYY-MM-DD' (primeiro dia). Monta a data em UTC para não
  // cair no mês anterior por causa do fuso de Brasília.
  const [ano, mesNum] = mes.split("-");
  const data = new Date(Number(ano), Number(mesNum) - 1, 1);
  return data.toLocaleDateString("pt-BR", { month: "short", year: "2-digit" }).replace(".", "");
};

function VariacaoBadge({ atual, anterior }: { atual: number; anterior: number | null }) {
  if (anterior === null || anterior === 0) {
    return <span className="text-xs text-muted-foreground">sem base de comparação</span>;
  }
  const variacao = ((atual - anterior) / anterior) * 100;
  const Icon = variacao > 0 ? TrendingUp : variacao < 0 ? TrendingDown : Minus;
  const cor = variacao > 0 ? "text-success" : variacao < 0 ? "text-destructive" : "text-muted-foreground";
  return (
    <span className={`text-xs font-medium flex items-center gap-1 ${cor}`}>
      <Icon className="h-3 w-3" />
      {variacao > 0 ? "+" : ""}
      {decimal(variacao, 1)}% vs. mês anterior
    </span>
  );
}

export function ReceitaHistoricoCard() {
  const [meses, setMeses] = useState<number>(12);

  const { data: serieCompleta = [], isLoading, error } = useQuery({
    queryKey: ["superadmin-receita-historica", meses],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_superadmin_receita_historica", { _meses: meses });
      if (error) throw error;
      return (data ?? []) as PontoHistorico[];
    },
  });

  // O gráfico começa no primeiro mês com dado (a foto diária do MRR ou receita
  // recebida): os meses vazios do começo, em R$ 0, desenhavam uma queda que
  // não aconteceu.
  const serie = useMemo(() => {
    const inicio = serieCompleta.findIndex((p) => p.mrr_contratado !== null || Number(p.receita_total) > 0);
    return inicio === -1 ? serieCompleta.slice(-1) : serieCompleta.slice(inicio);
  }, [serieCompleta]);

  const dadosGrafico = useMemo(
    () =>
      serie.map((p) => ({
        mes: formatarMesCurto(p.mes),
        "Método ARKE": Number(p.receita_metodo_arke),
        Mensalidades: Number(p.receita_mensalidades),
        "Assinatura B2B": Number(p.receita_b2b),
        "Repasse ARKE (líquido)": Number(p.repasse_arke),
        "MRR contratado": p.mrr_contratado === null ? null : Number(p.mrr_contratado),
      })),
    [serie]
  );

  const ultimo = serie.length > 0 ? serie[serie.length - 1] : null;
  const penultimo = serie.length > 1 ? serie[serie.length - 2] : null;

  const semMovimento = serie.every(
    (p) => Number(p.receita_total) === 0 && (p.mrr_contratado === null || Number(p.mrr_contratado) === 0)
  );

  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <CardTitle className="text-base">Evolução de Receita e MRR</CardTitle>
            <p className="text-xs text-muted-foreground">
              Barras: receita efetivamente recebida no mês, por origem. Área dourada: MRR contratado (assinaturas e
              matrículas ativas no fechamento do mês).
            </p>
          </div>
          <Tabs value={String(meses)} onValueChange={(v) => setMeses(Number(v))} className="shrink-0">
            <TabsList>
              {PERIODOS.map((p) => (
                <TabsTrigger key={p.valor} value={String(p.valor)} className="text-xs">
                  {p.label}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {error && (
          <p className="text-sm text-destructive py-6 text-center">
            Não foi possível carregar o histórico: {(error as Error).message}
          </p>
        )}

        {!error && isLoading && <p className="text-sm text-muted-foreground py-6 text-center">Carregando...</p>}

        {!error && !isLoading && (
          <>
            {ultimo && (
              <div className="grid grid-cols-2 lg:grid-cols-4 rounded-xl bg-background/60 divide-border/60 lg:divide-x [&>div]:p-4">
                <div>
                  <p className="text-xs font-medium text-muted-foreground">Receita do mês</p>
                  <p className="vm-numero mt-1 text-2xl font-bold">{formatarMoeda(Number(ultimo.receita_total))}</p>
                  <VariacaoBadge
                    atual={Number(ultimo.receita_total)}
                    anterior={penultimo ? Number(penultimo.receita_total) : null}
                  />
                </div>
                <div>
                  <p className="text-xs font-medium text-muted-foreground">Repasse ARKE líquido no mês</p>
                  <p className="vm-numero mt-1 text-2xl font-bold">{formatarMoeda(Number(ultimo.repasse_arke))}</p>
                  <VariacaoBadge
                    atual={Number(ultimo.repasse_arke)}
                    anterior={penultimo ? Number(penultimo.repasse_arke) : null}
                  />
                </div>
                <div>
                  <p className="text-xs font-medium text-muted-foreground">MRR contratado</p>
                  <p className="vm-numero mt-1 text-2xl font-bold">
                    {ultimo.mrr_contratado === null ? "—" : formatarMoeda(Number(ultimo.mrr_contratado))}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-medium text-muted-foreground">ARR projetado</p>
                  <p className="vm-numero mt-1 text-2xl font-bold">
                    {ultimo.arr_contratado === null ? "—" : formatarMoeda(Number(ultimo.arr_contratado))}
                  </p>
                </div>
              </div>
            )}

            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={dadosGrafico} margin={{ top: 8, right: 8, bottom: 0, left: 8 }}>
                  <defs>
                    <linearGradient id="degrade-mrr" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity={0.28} />
                      <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="2 4" stroke="hsl(var(--border))" vertical={false} />
                  <XAxis dataKey="mes" fontSize={11} tickLine={false} axisLine={false} />
                  <YAxis fontSize={11} tickLine={false} axisLine={false} tickFormatter={formatarMoedaCompacta} />
                  <Tooltip
                    formatter={(valor: number | null) => (valor === null ? "—" : formatarMoeda(Number(valor)))}
                    contentStyle={{
                      backgroundColor: "hsl(var(--card))",
                      border: "1px solid hsl(var(--border))",
                      borderRadius: "0.5rem",
                      fontSize: "12px",
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: "11px" }} />
                  <Area
                    type="monotone"
                    dataKey="MRR contratado"
                    stroke="hsl(var(--primary))"
                    strokeWidth={2.5}
                    strokeLinecap="round"
                    fill="url(#degrade-mrr)"
                    dot={false}
                    activeDot={{ r: 4, strokeWidth: 0 }}
                    connectNulls
                  />
                  <Bar dataKey="Método ARKE" stackId="receita" fill="hsl(var(--foreground) / 0.72)" maxBarSize={28} />
                  <Bar dataKey="Mensalidades" stackId="receita" fill="hsl(var(--foreground) / 0.4)" maxBarSize={28} />
                  <Bar dataKey="Assinatura B2B" stackId="receita" fill="hsl(var(--foreground) / 0.18)" radius={[6, 6, 0, 0]} maxBarSize={28} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>

            {semMovimento && (
              <p className="text-xs text-muted-foreground">
                Ainda não há pagamentos confirmados nem assinaturas ativas na plataforma — o gráfico passa a
                preencher sozinho conforme as cobranças forem liquidadas.
              </p>
            )}

            <p className="text-[11px] text-muted-foreground">
              O gráfico começa no primeiro mês com dado. Contas de demonstração e de teste ficam
              fora destes números.
            </p>
          </>
        )}
      </CardContent>
    </Card>
  );
}
