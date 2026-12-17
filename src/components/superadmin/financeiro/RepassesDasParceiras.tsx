import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Send } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ErroAoCarregar } from "@/components/ErroAoCarregar";
import { useToast } from "@/hooks/use-toast";
import { mensagemDeErroEdge } from "@/lib/erroEdge";
import { formatarDataBR } from "@/lib/dataBrasilia";
import { decimal, reais } from "@/lib/numeros";
import { repasseConferivel, type Repasse } from "@/lib/financeiroArkefit";
import { CHAVE_FINANCEIRO, useRepassesDasParceiras } from "@/components/superadmin/financeiro/consultas";

const ROTULO_REPASSE: Record<string, string> = {
  aguardando_aprovacao: "Aguardando a conferência",
  segurado: "Segurado",
  transferindo: "Transferindo",
  pago: "Pago",
  falhou: "Falhou: confira de novo",
  saldo_devedor: "Saldo devedor",
};

/** Os repasses das parceiras (só o Sócio): nada sai sem a conferência e a autorização dele. */
export function RepassesDasParceiras() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [autorizando, setAutorizando] = useState<Repasse | null>(null);
  const [segurando, setSegurando] = useState<Repasse | null>(null);
  const [motivo, setMotivo] = useState("");
  const repasses = useRepassesDasParceiras();
  const recarregar = () => {
    void queryClient.invalidateQueries({ queryKey: ["vm-repasses-parceira"] });
    void queryClient.invalidateQueries({ queryKey: [CHAVE_FINANCEIRO, "situacao"] });
  };
  const transferir = useMutation({
    mutationFn: async (r: Repasse) => {
      const { data, error } = await supabase.functions.invoke<{ ok?: boolean; error?: string }>("parceira-repasse-transferir", {
        body: { repasse_id: r.id, valor_conferido: Number(r.valor) },
      });
      if (error) throw new Error(await mensagemDeErroEdge(error, "A transferência não saiu."));
      if (data?.error) throw new Error(data.error);
    },
    onSuccess: () => {
      toast({ title: "Transferência enviada ao Asaas", description: "Fica como paga quando o Asaas avisar que caiu." });
      setAutorizando(null);
      recarregar();
    },
    onError: (e: Error) => {
      toast({ title: "A transferência não saiu", description: e.message, variant: "destructive" });
      recarregar();
    },
  });
  const segurar = useMutation({
    mutationFn: async (v: { repasse: Repasse; motivo: string }) => {
      const { error } = await supabase.rpc("segurar_repasse_parceira", { _repasse_id: v.repasse.id, _motivo: v.motivo });
      if (error) throw error;
    },
    onSuccess: () => {
      toast({ title: "Repasse segurado", description: "A parceira vê o motivo em Ganhos." });
      setSegurando(null);
      setMotivo("");
      recarregar();
    },
    onError: (e: Error) => toast({ title: "Não foi possível segurar", description: e.message, variant: "destructive" }),
  });

  return (
    <>
      <p className="text-sm text-muted-foreground">
        Todo mês, no dia do repasse, a rotina soma as comissões de cada parceira por PIX. Nada sai sem você conferir e autorizar aqui.
      </p>
      {repasses.isLoading && (
        <p className="text-sm text-muted-foreground" role="status">
          Carregando…
        </p>
      )}
      {repasses.error && <ErroAoCarregar oQue="os repasses" onTentarDeNovo={() => void repasses.refetch()} tentando={repasses.isFetching} />}
      {!repasses.isLoading && !repasses.error && (repasses.data ?? []).length === 0 && <p className="text-sm text-muted-foreground">Nenhum repasse para conferir.</p>}
      {(repasses.data ?? []).map((r) => {
        const conferivel = repasseConferivel(r.status);
        return (
          <Card key={r.id}>
            <CardHeader className="pb-2">
              <CardTitle className="flex flex-wrap items-center justify-between gap-2 text-base">
                <span>
                  {r.parceira} · {formatarDataBR(r.periodo, { month: "long", year: "numeric" })}
                </span>
                <span className="tabular-nums">{reais(r.valor)}</span>
              </CardTitle>
              <p className="text-xs text-muted-foreground">
                {ROTULO_REPASSE[r.status] ?? r.status}
                {r.motivo_segurado ? `: ${r.motivo_segurado}` : ""}
                {r.falha_motivo ? ` (${r.falha_motivo})` : ""}
                {r.pago_em ? ` em ${formatarDataBR(r.pago_em)}` : ""}
                {r.chave_pix ? ` · PIX ${r.chave_pix_tipo}: ${r.chave_pix}` : " · sem chave PIX"}
              </p>
            </CardHeader>
            <CardContent className="space-y-2">
              <div className="divide-y rounded-md border text-xs">
                {r.itens.map((i, n) => (
                  <div key={n} className="flex justify-between gap-2 px-3 py-1.5">
                    <span>
                      {i.indicado} · {formatarDataBR(i.data)} · {reais(i.mensalidade)} a {decimal(i.percentual, 2)}%{i.estorno ? " · estorno" : ""}
                    </span>
                    <span className="tabular-nums">{reais(i.valor)}</span>
                  </div>
                ))}
                {Number(r.saldo_anterior) !== 0 && (
                  <div className="flex justify-between px-3 py-1.5">
                    <span>Saldo de meses anteriores</span>
                    <span className="tabular-nums">{reais(r.saldo_anterior)}</span>
                  </div>
                )}
              </div>
              {conferivel && (
                <div className="flex flex-wrap gap-2">
                  <Button disabled={!r.chave_pix} onClick={() => setAutorizando(r)}>
                    <Send className="mr-1.5 h-4 w-4" aria-hidden /> Autorizar transferência
                  </Button>
                  {r.status !== "segurado" && (
                    <Button variant="outline" onClick={() => setSegurando(r)}>
                      Segurar
                    </Button>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        );
      })}

      <Dialog open={!!autorizando} onOpenChange={(v) => !v && setAutorizando(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirmar a transferência</DialogTitle>
            <DialogDescription>Confira de novo: o dinheiro sai da conta da ArkeFit no Asaas.</DialogDescription>
          </DialogHeader>
          {autorizando && (
            <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
              <dt className="text-muted-foreground">Valor</dt>
              <dd className="font-semibold tabular-nums">{reais(autorizando.valor)}</dd>
              <dt className="text-muted-foreground">Para</dt>
              <dd>{autorizando.parceira}</dd>
              <dt className="text-muted-foreground">Chave PIX</dt>
              <dd className="break-all">
                {autorizando.chave_pix_tipo}: {autorizando.chave_pix}
              </dd>
            </dl>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setAutorizando(null)}>
              Voltar
            </Button>
            <Button disabled={transferir.isPending} onClick={() => autorizando && transferir.mutate(autorizando)}>
              Transferir {autorizando ? reais(autorizando.valor) : ""}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!segurando} onOpenChange={(v) => !v && setSegurando(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Segurar o repasse</DialogTitle>
            <DialogDescription>A parceira vê o motivo em Ganhos.</DialogDescription>
          </DialogHeader>
          <Label htmlFor="rep-motivo">Motivo</Label>
          <Input id="rep-motivo" value={motivo} onChange={(e) => setMotivo(e.target.value)} />
          <DialogFooter>
            <Button disabled={segurar.isPending || !motivo.trim() || !segurando} onClick={() => segurando && segurar.mutate({ repasse: segurando, motivo })}>
              Segurar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
