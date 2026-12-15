import { useEffect, useState } from "react";
import { AtacadoMetodo, CanaisSuporte, EmailComercial, PrecosPlanosB2b } from "@/components/superadmin/ConfiguracoesComerciais";
import { VersaoMinimaGateway } from "@/components/superadmin/VersaoMinimaGateway";
import { SubcontasBaas } from "@/components/superadmin/SubcontasBaas";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { exigirGravacao } from "@/lib/gravacao";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { Database, Settings } from "lucide-react";
import { useCapacidadeBanco } from "@/lib/rotinas";
import type { Tables } from "@/integrations/supabase/types";
import { lerReais } from "@/lib/numeros";
import { ErroAoCarregar } from "@/components/ErroAoCarregar";

type ConfigRow = Tables<"plataforma_config">;

const CHAVES = ["limite_banco_mb", "taxa_implantacao_referencia"] as const;

export default function SuperAdminConfiguracoes() {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [valores, setValores] = useState<Record<string, string>>({});
  const { data: capacidade } = useCapacidadeBanco();

  const {
    data: config = [],
    error: erroConfig,
    refetch: recarregarConfig,
    isFetching: recarregandoConfig,
  } = useQuery({
    queryKey: ["plataforma-config"],
    queryFn: async () => {
      const { data, error } = await supabase.from("plataforma_config").select("*").in("chave", CHAVES);
      if (error) throw error;
      return data as ConfigRow[];
    },
  });

  useEffect(() => {
    if (config.length === 0) return;
    setValores((prev) => {
      const novo = { ...prev };
      for (const row of config) {
        if (novo[row.chave] === undefined) novo[row.chave] = String(row.valor);
      }
      return novo;
    });
  }, [config]);

  const salvar = useMutation({
    mutationFn: async () => {
      for (const chave of CHAVES) {
        const bruto = valores[chave];
        if (bruto === undefined) continue;
        const valor = lerReais(bruto);
        if (!Number.isFinite(valor) || valor < 0) throw new Error(`Valor inválido para ${chave}.`);
        await exigirGravacao(supabase
          .from("plataforma_config")
          .update({ valor, updated_by: user?.id })
          .eq("chave", chave).select("id"));
      }
    },
    onSuccess: () => {
      toast({ title: "Configuração salva" });
      void queryClient.invalidateQueries({ queryKey: ["plataforma-config"] });
      void queryClient.invalidateQueries({ queryKey: ["superadmin-capacidade"] });
    },
    onError: (error: Error) => toast({ title: "Erro ao salvar", description: error.message, variant: "destructive" }),
  });

  return (
    <div className="space-y-4 max-w-2xl">
      <div className="flex items-center gap-2">
        <Settings className="h-5 w-5 text-primary" />
        <h1 className="text-xl font-bold">Configurações da Plataforma</h1>
      </div>
      {/* Sem a leitura, os campos viriam vazios: parece configuração zerada. */}
      {erroConfig && (
        <ErroAoCarregar oQue="a configuração" onTentarDeNovo={() => void recarregarConfig()} tentando={recarregandoConfig} />
      )}

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <Database className="h-4 w-4" /> Capacidade do banco
          </CardTitle>
          <CardDescription>
            O alerta avisa por e-mail e na faixa da Visão Master quando o banco passa de 70% e de 85% deste limite. No
            plano gratuito do Supabase o limite é 500 MB, e acima dele o banco fica somente leitura — nenhuma academia
            grava nada. Depois do upgrade, informe aqui o disco contratado: o aviso passa a ser de custo, não de parada.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="space-y-1.5 max-w-xs">
            <Label htmlFor="limite-banco">Limite (MB)</Label>
            <Input
              id="limite-banco"
              inputMode="numeric"
              value={valores.limite_banco_mb ?? ""}
              onChange={(e) => setValores((v) => ({ ...v, limite_banco_mb: e.target.value }))}
            />
          </div>
          <p className="text-xs text-muted-foreground">
            Em uso agora: {capacidade ? capacidade.detalhe : "—"}.
          </p>
          <Button onClick={() => salvar.mutate()} disabled={salvar.isPending}>
            {salvar.isPending ? "Salvando..." : "Salvar"}
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Taxa de implantação de referência</CardTitle>
          <CardDescription>
            Valor sugerido ao emitir a taxa de implantação na ficha da organização. O valor e o parcelamento de cada contrato
            são livres.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="space-y-1.5 max-w-xs">
            <Label htmlFor="taxa-implantacao">Valor (R$)</Label>
            <Input
              id="taxa-implantacao"
              inputMode="decimal"
              value={valores.taxa_implantacao_referencia ?? ""}
              onChange={(e) => setValores((v) => ({ ...v, taxa_implantacao_referencia: e.target.value }))}
            />
          </div>
          <Button onClick={() => salvar.mutate()} disabled={salvar.isPending}>
            {salvar.isPending ? "Salvando..." : "Salvar"}
          </Button>
        </CardContent>
      </Card>

      <PrecosPlanosB2b />
      <AtacadoMetodo />
      <SubcontasBaas />

      <CanaisSuporte />
      <EmailComercial />
      <VersaoMinimaGateway />
    </div>
  );
}
