import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, Download, Lock } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ErroAoCarregar } from "@/components/ErroAoCarregar";
import { reais } from "@/lib/numeros";
import { hojeBrasilia, inicioDoMesBrasilia } from "@/lib/dataBrasilia";
import { conferirBalancete, linhasDoBalancete, rotuloConta, separarPorDono, type LinhaBalancete } from "@/lib/balancete";
import { useToast } from "@/hooks/use-toast";
import { baixarCsv } from "@/lib/exportarPlanilha";

const centavosEmReais = (c: number | null | undefined) => reais((c ?? 0) / 100);

/** O fechamento do mês e o CSV do contador, com o balancete recolhido. */
export function FechamentoDoMes() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [confirmando, setConfirmando] = useState(false);
  const [mes, setMes] = useState(inicioDoMesBrasilia().slice(0, 7));
  const consulta = useQuery({
    queryKey: ["financeiro-razao-balancete", mes],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("razao_balancete", { _mes: `${mes}-01` });
      if (error) throw error;
      return (data ?? []) as LinhaBalancete[];
    },
  });
  const situacao = useQuery({
    queryKey: ["financeiro-razao-fechamentos"],
    queryFn: async () => {
      const [ultimo, abertas] = await Promise.all([
        supabase.from("razao_fechamentos").select("mes, fechado_em, pendencias_abertas").order("mes", { ascending: false }).limit(1),
        supabase.from("razao_pendencias").select("id", { count: "exact", head: true }).is("fechada_em", null),
      ]);
      if (ultimo.error) throw ultimo.error;
      if (abertas.error) throw abertas.error;
      return { ultimo: ultimo.data[0] ?? null, abertas: abertas.count ?? 0 };
    },
  });
  const fecharMes = useMutation({
    mutationFn: async (m: string) => {
      const { error } = await supabase.rpc("razao_fechar_mes", { _mes: `${m}-01`, _ciente: true });
      if (error) throw error;
    },
    onSuccess: () => {
      toast({ title: "Mês fechado", description: "O que chegar depois entra no mês aberto." });
      setConfirmando(false);
      qc.invalidateQueries({ queryKey: ["financeiro-razao-fechamentos"] });
      qc.invalidateQueries({ queryKey: ["financeiro-razao-balancete"] });
    },
    onError: (e: Error) => toast({ title: "Não foi possível fechar o mês", description: e.message, variant: "destructive" }),
  });
  const linhas = consulta.data ?? [];
  const erros = conferirBalancete(linhas);
  const { arkefit, academias } = separarPorDono(linhas);
  const ultimoFechado = situacao.data?.ultimo?.mes.slice(0, 7) ?? "";
  const fechado = !!ultimoFechado && mes <= ultimoFechado;
  const terminou = !!mes && mes < hojeBrasilia().slice(0, 7);
  const abertas = situacao.data?.abertas ?? 0;

  const baixar = (nome: string, parte: LinhaBalancete[]) => baixarCsv(`${nome}-${mes}.csv`, linhasDoBalancete(`${mes}-01`, parte));

  return (
    <Card>
      <CardContent className="space-y-3 p-4">
        <div className="flex flex-wrap items-end gap-2">
          <label className="text-sm">
            <span className="mb-1 block font-medium">Competência</span>
            <Input type="month" value={mes} onChange={(e) => setMes(e.target.value)} className="w-52" />
          </label>
          <Button size="sm" variant="outline" onClick={() => baixar("arkefit-balancete", arkefit)} disabled={arkefit.length === 0 || erros.length > 0}>
            <Download className="mr-1.5 h-4 w-4" aria-hidden="true" /> CSV da ArkeFit (contador)
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => baixar("academias-balancete", academias)}
            disabled={academias.length === 0 || erros.length > 0}
          >
            <Download className="mr-1.5 h-4 w-4" aria-hidden="true" /> CSV das academias (conferência)
          </Button>
          {situacao.data && terminou && !fechado && (
            <Button size="sm" disabled={!consulta.isSuccess || erros.length > 0} onClick={() => setConfirmando(true)}>
              <Lock className="mr-1.5 h-4 w-4" aria-hidden="true" /> Fechar o mês
            </Button>
          )}
        </div>
        {situacao.isError ? (
          <ErroAoCarregar oQue="a situação do fechamento" onTentarDeNovo={() => situacao.refetch()} tentando={situacao.isFetching} />
        ) : (
          situacao.data && (
            <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
              {fechado && <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />}
              {fechado
                ? "Mês fechado: estes números não mudam mais. O que chegou depois entrou no mês aberto."
                : terminou
                  ? "Mês aberto: um lançamento atrasado ainda pode mudar estes números."
                  : "Mês em andamento: só dá para fechar depois que ele terminar."}
            </p>
          )
        )}
        {confirmando && (
          <Dialog open onOpenChange={(o) => !o && setConfirmando(false)}>
            <DialogContent className="max-w-md">
              <DialogHeader>
                <DialogTitle>Fechar {mes.split("-").reverse().join("/")}?</DialogTitle>
              </DialogHeader>
              <p className="text-sm">
                O fechamento não se desfaz e vale também para os meses anteriores. Estorno, taxa ou ajuste que chegar depois entra no
                mês aberto.
              </p>
              {abertas > 0 && (
                <p role="alert" className="flex items-start gap-1.5 text-sm text-warning">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  {abertas === 1 ? "Há 1 pendência aberta" : `Há ${abertas} pendências abertas`}. O ideal é resolver antes de mandar ao
                  contador.
                </p>
              )}
              <DialogFooter>
                <Button variant="outline" onClick={() => setConfirmando(false)}>
                  Voltar
                </Button>
                <Button disabled={fecharMes.isPending} onClick={() => fecharMes.mutate(mes)}>
                  {abertas > 0 ? "Fechar mesmo assim" : "Fechar o mês"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        )}
        {consulta.isError ? (
          <ErroAoCarregar oQue="o balancete" onTentarDeNovo={() => consulta.refetch()} tentando={consulta.isFetching} />
        ) : consulta.isLoading ? (
          <p role="status" className="text-sm text-muted-foreground">Carregando o balancete...</p>
        ) : linhas.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nenhum lançamento até esta competência.</p>
        ) : (
          <>
            {erros.length > 0 && (
              <p role="alert" className="text-sm text-destructive">
                O balancete não fecha: {erros.join("; ")}. Abra as pendências antes de mandar ao contador.
              </p>
            )}
            <details>
            <summary className="cursor-pointer py-1 text-sm font-medium">Ver o balancete</summary>
            <div className="overflow-x-auto">
              <table className="w-full whitespace-nowrap text-sm tabular-nums [&_td]:pr-4 [&_th]:pr-4">
                <thead>
                  <tr className="border-b text-left text-muted-foreground">
                    <th className="py-1.5">Dono</th>
                    <th>Conta</th>
                    <th className="text-right">Saldo inicial</th>
                    <th className="text-right">Débitos</th>
                    <th className="text-right">Créditos</th>
                    <th className="text-right">Saldo final</th>
                  </tr>
                </thead>
                <tbody>
                  {linhas.map((l) => (
                    <tr key={l.conta_id} className="border-b last:border-0">
                      <td className="py-1.5">{l.organization_id ? l.organizacao : "ArkeFit"}</td>
                      <td>{rotuloConta(l.tipo)}</td>
                      <td className="text-right">{centavosEmReais(l.saldo_inicial)}</td>
                      <td className="text-right">{centavosEmReais(l.debitos)}</td>
                      <td className="text-right">{centavosEmReais(l.creditos)}</td>
                      <td className="text-right">{centavosEmReais(l.saldo_final)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-xs text-muted-foreground">
              Sinal contábil: positivo é saldo devedor (o que se tem ou se gastou); negativo é saldo credor, como a receita.
            </p>
            </details>
          </>
        )}
      </CardContent>
    </Card>
  );
}
