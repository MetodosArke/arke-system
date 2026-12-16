import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { ErroAoCarregar } from "@/components/ErroAoCarregar";
import { reais } from "@/lib/numeros";
import { todasAsLinhas } from "@/lib/paginar";
import { rotuloConta, saldoParaLeitura } from "@/lib/balancete";
import { separarSaldos, type LinhaDeSaldo } from "@/lib/financeiroArkefit";

const emReais = (c: number) => reais(c / 100);

function Contas({ contas }: { contas: LinhaDeSaldo[] }) {
  return (
    <ul className="divide-y text-sm">
      {contas.map((c) => (
        <li key={c.conta_id} className="flex justify-between gap-3 py-1.5">
          {rotuloConta(c.tipo ?? "")}
          <span className="whitespace-nowrap tabular-nums">{emReais(saldoParaLeitura(c.tipo ?? "", c.saldo_centavos ?? 0))}</span>
        </li>
      ))}
    </ul>
  );
}

/** O que está no Asaas agora: o dinheiro da ArkeFit separado do das academias. */
export function Saldos() {
  const consulta = useQuery({
    queryKey: ["financeiro-razao-saldos"],
    queryFn: () =>
      todasAsLinhas((de, ate) =>
        supabase
          .from("razao_saldos")
          .select("conta_id, organization_id, organizacao, tipo, recurso, saldo_centavos")
          .order("conta_id")
          .range(de, ate),
      ),
  });
  if (consulta.isError) return <ErroAoCarregar oQue="os saldos" onTentarDeNovo={() => void consulta.refetch()} tentando={consulta.isFetching} />;
  if (consulta.isLoading)
    return (
      <p role="status" className="text-sm text-muted-foreground">
        Carregando os saldos...
      </p>
    );
  const { arkefit, academias, totalArkefit, totalAcademias } = separarSaldos(consulta.data ?? []);

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Card>
        <CardContent className="p-4">
          <h3 className="text-sm font-semibold">Dinheiro da ArkeFit no Asaas</h3>
          <p className="vm-numero my-1 text-2xl font-bold">{emReais(totalArkefit)}</p>
          {arkefit.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhum movimento ainda.</p>
          ) : (
            <Contas contas={arkefit.filter((c) => c.tipo !== "saldo_provedor")} />
          )}
        </CardContent>
      </Card>
      <Card>
        <CardContent className="p-4">
          <h3 className="text-sm font-semibold">Dinheiro das academias no Asaas</h3>
          <p className="vm-numero my-1 text-2xl font-bold">{emReais(totalAcademias)}</p>
          {academias.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhum movimento ainda.</p>
          ) : (
            <ul className="divide-y text-sm">
              {academias.map((a) => (
                <li key={a.id}>
                  <details>
                    <summary className="cursor-pointer py-1.5">
                      {a.nome} <span className="float-right whitespace-nowrap tabular-nums">{emReais(a.saldo)}</span>
                    </summary>
                    <div className="pl-4 text-muted-foreground">
                      <Contas contas={a.contas} />
                    </div>
                  </details>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
