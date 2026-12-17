import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { reais } from "@/lib/numeros";
import { hojeBrasilia } from "@/lib/dataBrasilia";
import { centavosDoAjuste, rotuloConta } from "@/lib/balancete";
import { ROTULO_DESFECHO, ROTULO_PENDENCIA, type Pendencia } from "@/lib/financeiroArkefit";
import { CHAVE_FINANCEIRO } from "@/components/superadmin/financeiro/consultas";
import { useToast } from "@/hooks/use-toast";

/** Para onde vai a contrapartida do ajuste; as mesmas que razao_pendencia_fechar aceita. */
const CONTAS_DO_AJUSTE = ["taxas_provedor", "despesas_provedor", "transferencias", "ajustes_conciliacao"];

const centavosEmReais = (c: number | null | undefined) => reais((c ?? 0) / 100);

/** A pendência da conciliação: assumir com ação e prazo, e fechar com o desfecho. */
export function DialogoPendencia({ pendencia, onFechar }: { pendencia: Pendencia; onFechar: () => void }) {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [acao, setAcao] = useState(pendencia.acao ?? "");
  const [prazo, setPrazo] = useState(pendencia.prazo);
  const [desfecho, setDesfecho] = useState<string>("explicado");
  const [texto, setTexto] = useState("");
  const [ajuste, setAjuste] = useState("");
  const [conta, setConta] = useState("ajustes_conciliacao");
  const [proxima, setProxima] = useState("");
  const fechada = !!pendencia.fechada_em;

  const recarregar = () => {
    void qc.invalidateQueries({ queryKey: ["financeiro-razao-pendencias"] });
    void qc.invalidateQueries({ queryKey: [CHAVE_FINANCEIRO, "situacao"] });
  };

  const assumir = useMutation({
    mutationFn: async (d: { acao: string; prazo: string }) => {
      const { error } = await supabase.rpc("razao_pendencia_assumir", { _pendencia: pendencia.id, _acao: d.acao, _prazo: d.prazo });
      if (error) throw error;
    },
    onSuccess: () => {
      toast({ title: "Ação registrada" });
      recarregar();
      onFechar();
    },
    onError: (e: Error) => toast({ title: "Não foi possível registrar", description: e.message, variant: "destructive" }),
  });

  const fechar = useMutation({
    mutationFn: async (d: { desfecho: string; texto: string; ajuste: number | null; conta: string; proxima: string }) => {
      const { error } = await supabase.rpc("razao_pendencia_fechar", {
        _pendencia: pendencia.id,
        _desfecho: d.desfecho,
        _texto: d.texto,
        _ajuste_centavos: d.ajuste ?? undefined,
        _conta: d.conta,
        _proxima_checagem: d.proxima || undefined,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast({ title: "Pendência fechada" });
      recarregar();
      qc.invalidateQueries({ queryKey: ["financeiro-razao-saldos"] });
      onFechar();
    },
    onError: (e: Error) => toast({ title: "Não foi possível fechar", description: e.message, variant: "destructive" }),
  });

  return (
    <Dialog open onOpenChange={(o) => !o && onFechar()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{ROTULO_PENDENCIA[pendencia.tipo] ?? pendencia.tipo}</DialogTitle>
        </DialogHeader>
        <div className="space-y-1 text-sm">
          <p>{pendencia.motivo}</p>
          <p className="text-muted-foreground">
            {pendencia.referencia} · {centavosEmReais(pendencia.centavos)}
          </p>
          {fechada && (
            <p>
              <b>{ROTULO_DESFECHO[pendencia.desfecho ?? ""]}:</b> {pendencia.desfecho_texto}
            </p>
          )}
        </div>
        {!fechada && (
          <div className="space-y-4">
            <fieldset className="space-y-2">
              <legend className="text-sm font-medium">Ação e prazo</legend>
              <Input aria-label="Ação" placeholder="O que vai ser feito" value={acao} onChange={(e) => setAcao(e.target.value)} />
              <Input aria-label="Prazo" type="date" min={hojeBrasilia()} value={prazo} onChange={(e) => setPrazo(e.target.value)} />
              <Button size="sm" variant="outline" disabled={assumir.isPending || !acao.trim()} onClick={() => assumir.mutate({ acao, prazo })}>
                Assumir com esta ação
              </Button>
            </fieldset>
            <fieldset className="space-y-2">
              <legend className="text-sm font-medium">Desfecho</legend>
              <Select value={desfecho} onValueChange={setDesfecho}>
                <SelectTrigger aria-label="Desfecho">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(ROTULO_DESFECHO).map(([v, r]) => (
                    <SelectItem key={v} value={v}>
                      {r}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {desfecho === "ajustado" && (
                <>
                  <Input
                    aria-label="Valor do ajuste no saldo do Asaas (negativo diminui)"
                    placeholder="Ajuste em R$ (negativo diminui o saldo)"
                    inputMode="decimal"
                    value={ajuste}
                    onChange={(e) => setAjuste(e.target.value)}
                  />
                  <div className="text-sm">
                    <span className="mb-1 block text-muted-foreground">Lançar contra a conta</span>
                    <Select value={conta} onValueChange={setConta}>
                      <SelectTrigger aria-label="Conta do ajuste">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {CONTAS_DO_AJUSTE.map((c) => (
                          <SelectItem key={c} value={c}>
                            {c === "ajustes_conciliacao" ? "Sem classificação (ajustes de conciliação)" : rotuloConta(c)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </>
              )}
              <Textarea aria-label="Motivo do desfecho" placeholder="Por que fecha assim" value={texto} onChange={(e) => setTexto(e.target.value)} />
              <label className="block text-sm">
                <span className="mb-1 block text-muted-foreground">Próxima checagem (opcional)</span>
                <Input type="date" min={hojeBrasilia()} value={proxima} onChange={(e) => setProxima(e.target.value)} />
              </label>
            </fieldset>
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={onFechar}>
            Voltar
          </Button>
          {!fechada && (
            <Button
              disabled={fechar.isPending || !texto.trim() || (desfecho === "ajustado" && centavosDoAjuste(ajuste) === null)}
              onClick={() =>
                fechar.mutate({
                  desfecho,
                  texto,
                  ajuste: desfecho === "ajustado" ? centavosDoAjuste(ajuste) : null,
                  conta,
                  proxima,
                })
              }
            >
              Fechar pendência
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
