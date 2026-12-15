import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, AlertTriangle, Landmark } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ErroAoCarregar } from "@/components/ErroAoCarregar";
import { reais } from "@/lib/numeros";
import { formatarDataBR } from "@/lib/dataBrasilia";
import { todasAsLinhas } from "@/lib/paginar";
import { PrestadorPagamentos } from "@/components/pagamento/PrestadorPagamentos";
import { rotuloConta, saldoParaLeitura } from "@/lib/balancete";

/**
 * O extrato conciliado da academia (razão, degraus 1 e 3): o saldo de cada conta
 * dela no razão e a situação da última conferência com o Asaas. Só a gestão vê
 * (RLS de razao_contas); para quem não é gestão, a consulta volta vazia e o
 * cartão não aparece.
 */
export function ExtratoConciliado({ organizationId }: { organizationId: string }) {
  const consulta = useQuery({
    queryKey: ["extrato-conciliado", organizationId],
    queryFn: () =>
      todasAsLinhas((de, ate) =>
        supabase
          .from("razao_extrato_academia")
          .select("tipo, saldo_centavos, ultima_conciliacao, situacao")
          .eq("organization_id", organizationId)
          .range(de, ate),
      ),
  });

  if (consulta.isError) {
    return (
      <Card>
        <ErroAoCarregar oQue="o extrato conciliado" onTentarDeNovo={() => consulta.refetch()} tentando={consulta.isFetching} />
      </Card>
    );
  }
  const linhas = consulta.data ?? [];
  // Academia sem cobrança pelo sistema ainda não tem razão: não há o que mostrar.
  if (consulta.isLoading || linhas.length === 0) return null;

  const ultima = linhas[0];
  const ok = ultima.situacao === "ok";
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-base">
          <Landmark className="h-4 w-4 text-primary" aria-hidden="true" /> Extrato conciliado
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <table className="w-full text-sm tabular-nums">
          <tbody>
            {linhas.map((l) => (
              <tr key={l.tipo} className="border-b last:border-0">
                <td className="py-1.5">{rotuloConta(l.tipo ?? "")}</td>
                <td className="py-1.5 text-right">{reais(saldoParaLeitura(l.tipo ?? "", l.saldo_centavos ?? 0) / 100)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {ultima.ultima_conciliacao ? (
          <p className={`flex items-center gap-1.5 text-xs ${ok ? "text-success" : "text-warning"}`}>
            {ok ? <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> : <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />}
            {ok
              ? `Conferido com o Asaas em ${formatarDataBR(ultima.ultima_conciliacao)}: bate.`
              : `Conferência de ${formatarDataBR(ultima.ultima_conciliacao)} com diferença: a equipe ArkeFit já está olhando.`}
          </p>
        ) : (
          <p className="text-xs text-muted-foreground">A primeira conferência com o Asaas sai amanhã cedo.</p>
        )}
        <PrestadorPagamentos />
      </CardContent>
    </Card>
  );
}
