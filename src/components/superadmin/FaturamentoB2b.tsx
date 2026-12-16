import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Copy, CreditCard, ExternalLink, QrCode, Receipt } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { CHAVE_FINANCEIRO } from "@/components/superadmin/financeiro/consultas";
import { mensagemDeErroEdge } from "@/lib/erroEdge";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";

type CobrancaB2b = Tables<"cobrancas_b2b">;
type DadosDaCobranca = { valor: string; descricao: string; formaPagamento: "PIX" | "CREDIT_CARD" };

const FORMA_PAGAMENTO_LABEL: Record<"PIX" | "CREDIT_CARD", string> = {
  PIX: "PIX",
  CREDIT_CARD: "Cartão de Crédito",
};

const formatarMoeda = (valor: number) => valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

/** A cobrança avulsa da ArkeFit à academia: a Visão Geral e o Financeiro usam a mesma. */
export function FaturamentoB2b({
  organizationId,
  cnpjCpf,
  telefone,
  avisoDoCadastro,
}: {
  organizationId: string;
  cnpjCpf: string;
  telefone: string;
  /** O que fazer quando falta o documento ou o telefone, que o Asaas exige. */
  avisoDoCadastro: string;
}) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [cobranca, setCobranca] = useState<DadosDaCobranca>({ valor: "", descricao: "", formaPagamento: "PIX" });
  const [cobrancaGerada, setCobrancaGerada] = useState<CobrancaB2b | null>(null);

  const emitirCobranca = useMutation({
    mutationFn: async (cobranca: DadosDaCobranca) => {
      const valorNumerico = Number(cobranca.valor.replace(",", "."));
      if (!Number.isFinite(valorNumerico) || valorNumerico <= 0) {
        throw new Error("Informe um valor válido, maior que zero.");
      }
      const { data, error } = await supabase.functions.invoke("asaas-emitir-cobranca-b2b", {
        body: {
          organization_id: organizationId,
          valor: valorNumerico,
          descricao: cobranca.descricao.trim(),
          forma_pagamento: cobranca.formaPagamento,
        },
      });
      if (error) throw new Error(await mensagemDeErroEdge(error, "Não foi possível emitir a cobrança."));
      if (data?.error) throw new Error(data.error);
      return data.cobranca as CobrancaB2b;
    },
    onSuccess: (data) => {
      toast({ title: "Cobrança gerada no Asaas!" });
      setCobrancaGerada(data);
      void queryClient.invalidateQueries({ queryKey: [CHAVE_FINANCEIRO] });
    },
    onError: (error: Error) =>
      toast({ title: "Não foi possível gerar a cobrança", description: error.message, variant: "destructive" }),
  });

  const copiarPixCopiaCola = async () => {
    if (!cobrancaGerada?.pix_copia_cola) return;
    try {
      await navigator.clipboard.writeText(cobrancaGerada.pix_copia_cola);
      toast({ title: "Código PIX copiado!" });
    } catch {
      toast({ title: "Não foi possível copiar", description: "Copie manualmente o código abaixo.", variant: "destructive" });
    }
  };

  return (
    <div className="space-y-3">
      {(!cnpjCpf.trim() || !telefone.trim()) && (
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-warning">{avisoDoCadastro}</div>
      )}

      <div className="space-y-1">
        <Label htmlFor="cobranca-valor">Valor (R$)</Label>
        <Input
          id="cobranca-valor"
          type="text"
          inputMode="decimal"
          value={cobranca.valor}
          onChange={(e) => setCobranca((s) => ({ ...s, valor: e.target.value }))}
          placeholder="290.00"
        />
      </div>
      <div className="space-y-1">
        <Label htmlFor="cobranca-descricao">Descrição / Motivo da Cobrança</Label>
        <Input
          id="cobranca-descricao"
          value={cobranca.descricao}
          onChange={(e) => setCobranca((s) => ({ ...s, descricao: e.target.value }))}
          placeholder="Ex.: Mensalidade SaaS, Taxa de Implantação"
        />
      </div>
      <div className="space-y-1">
        <Label>Forma de Pagamento</Label>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setCobranca((s) => ({ ...s, formaPagamento: "PIX" }))}
            className={cn(
              "flex items-center justify-center gap-1.5 rounded-lg border-2 border-border py-2 text-sm font-medium transition-colors hover:border-primary hover:bg-primary/5",
              cobranca.formaPagamento === "PIX" && "border-primary bg-primary/5"
            )}
          >
            <QrCode className="h-4 w-4 text-primary" /> PIX
          </button>
          <button
            type="button"
            onClick={() => setCobranca((s) => ({ ...s, formaPagamento: "CREDIT_CARD" }))}
            className={cn(
              "flex items-center justify-center gap-1.5 rounded-lg border-2 border-border py-2 text-sm font-medium transition-colors hover:border-primary hover:bg-primary/5",
              cobranca.formaPagamento === "CREDIT_CARD" && "border-primary bg-primary/5"
            )}
          >
            <CreditCard className="h-4 w-4 text-primary" /> Cartão de Crédito
          </button>
        </div>
      </div>

      <Button
        className="w-full"
        disabled={
          emitirCobranca.isPending ||
          !cnpjCpf.trim() ||
          !telefone.trim() ||
          !cobranca.valor.trim() ||
          !cobranca.descricao.trim()
        }
        onClick={() => emitirCobranca.mutate(cobranca)}
      >
        <Receipt className="h-4 w-4 mr-1.5" />
        {emitirCobranca.isPending ? "Gerando..." : "Gerar Cobrança no Asaas"}
      </Button>

      {cobrancaGerada && (
        <div className="space-y-3 rounded-lg border border-border p-3">
          <p className="text-sm font-medium">
            Cobrança de {formatarMoeda(Number(cobrancaGerada.valor))} gerada —{" "}
            {FORMA_PAGAMENTO_LABEL[cobrancaGerada.forma_pagamento as "PIX" | "CREDIT_CARD"]}
          </p>

          {cobrancaGerada.pix_qr_code_base64 && (
            <div className="flex justify-center">
              <img
                src={`data:image/png;base64,${cobrancaGerada.pix_qr_code_base64}`}
                alt="QR Code PIX"
                className="h-40 w-40 rounded-md border border-border"
              />
            </div>
          )}

          {cobrancaGerada.pix_copia_cola && (
            <div className="space-y-1">
              <Label>PIX Copia e Cola</Label>
              <div className="flex items-start gap-2">
                <Textarea readOnly rows={3} value={cobrancaGerada.pix_copia_cola} className="text-xs font-mono" />
                <Button aria-label="Copiar o Pix copia e cola" type="button" size="icon" variant="outline" className="shrink-0" onClick={() => void copiarPixCopiaCola()}>
                  <Copy className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          )}

          {cobrancaGerada.invoice_url && (
            <Button variant="outline" className="w-full" asChild>
              <a href={cobrancaGerada.invoice_url} target="_blank" rel="noopener noreferrer">
                <ExternalLink className="h-3.5 w-3.5 mr-1.5" /> Abrir link de pagamento do Asaas
              </a>
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
