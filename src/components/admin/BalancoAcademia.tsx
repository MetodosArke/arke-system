import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ErroAoCarregar } from "@/components/ErroAoCarregar";
import { resumoDoBalanco, type Balanco } from "@/lib/balanco";
import { decimal, reais } from "@/lib/numeros";
import { formatarDataBR, hojeBrasilia } from "@/lib/dataBrasilia";

const CAMPOS: { chave: keyof Balanco; rotulo: string; grupo: "tem" | "deve" }[] = [
  { chave: "caixa_bancos", rotulo: "Caixa e bancos", grupo: "tem" },
  { chave: "contas_a_receber", rotulo: "A receber (próximos 12 meses)", grupo: "tem" },
  { chave: "equipamentos", rotulo: "Equipamentos e reforma", grupo: "tem" },
  { chave: "outros_ativos", rotulo: "Outros bens", grupo: "tem" },
  { chave: "contas_a_pagar", rotulo: "Contas a pagar (fornecedores, aluguel)", grupo: "deve" },
  { chave: "emprestimos_curto", rotulo: "Empréstimos a vencer em 12 meses", grupo: "deve" },
  { chave: "emprestimos_longo", rotulo: "Empréstimos depois de 12 meses", grupo: "deve" },
  { chave: "outras_dividas", rotulo: "Outras dívidas", grupo: "deve" },
];

const VAZIO: Balanco = { caixa_bancos: 0, contas_a_receber: 0, equipamentos: 0, outros_ativos: 0, contas_a_pagar: 0, emprestimos_curto: 0, emprestimos_longo: 0, outras_dividas: 0 };

/** O balanço da academia: opcional, nunca trava a implantação. Só a gestão vê (RLS). */
export function BalancoAcademia({ organizationId }: { organizationId: string }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [form, setForm] = useState<Record<keyof Balanco, string>>(() => ({ ...VAZIO }) as unknown as Record<keyof Balanco, string>);

  const atual = useQuery({
    queryKey: ["balanco-academia", organizationId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("balanco_academia")
        .select("data_referencia, caixa_bancos, contas_a_receber, equipamentos, outros_ativos, contas_a_pagar, emprestimos_curto, emprestimos_longo, outras_dividas")
        .eq("organization_id", organizationId)
        .order("data_referencia", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  useEffect(() => {
    if (atual.data) setForm(Object.fromEntries(CAMPOS.map((c) => [c.chave, String(atual.data![c.chave] ?? 0)])) as Record<keyof Balanco, string>);
  }, [atual.data]);

  const numeros = Object.fromEntries(CAMPOS.map((c) => [c.chave, Math.max(0, Number(String(form[c.chave]).replace(",", ".")) || 0)])) as Balanco;
  const r = resumoDoBalanco(numeros);

  const salvar = useMutation({
    mutationFn: async (valores: Balanco) => {
      const { error } = await supabase
        .from("balanco_academia")
        .upsert({ organization_id: organizationId, data_referencia: hojeBrasilia(), ...valores, atualizado_em: new Date().toISOString() }, { onConflict: "organization_id,data_referencia" });
      if (error) throw error;
    },
    onSuccess: () => {
      toast({ title: "Balanço salvo" });
      void queryClient.invalidateQueries({ queryKey: ["balanco-academia", organizationId] });
    },
    onError: (e: Error) => toast({ title: "Não deu para salvar", description: e.message, variant: "destructive" }),
  });

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base">Balanço da academia (opcional)</CardTitle>
        <p className="text-xs text-muted-foreground">
          O que a academia tem e o que deve, hoje. Pode preencher depois, sem pressa: não trava nada.
          {atual.data && ` Último: ${formatarDataBR(atual.data.data_referencia)}.`}
        </p>
      </CardHeader>
      <CardContent className="space-y-4">
        {atual.isError ? (
          <ErroAoCarregar oQue="o balanço" onTentarDeNovo={() => void atual.refetch()} />
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              {(["tem", "deve"] as const).map((grupo) => (
                <div key={grupo} className="space-y-2">
                  <p className="text-sm font-medium">{grupo === "tem" ? "O que tem" : "O que deve"}</p>
                  {CAMPOS.filter((c) => c.grupo === grupo).map((c) => (
                    <div key={c.chave} className="space-y-1">
                      <Label htmlFor={`bal-${c.chave}`} className="text-xs">{c.rotulo} (R$)</Label>
                      <Input
                        id={`bal-${c.chave}`}
                        inputMode="decimal"
                        value={form[c.chave]}
                        onChange={(e) => setForm((f) => ({ ...f, [c.chave]: e.target.value }))}
                      />
                    </div>
                  ))}
                </div>
              ))}
            </div>
            <div className="space-y-1 rounded-md border p-3 text-sm">
              <div className="flex justify-between"><span>Tem</span><span>{reais(r.ativo)}</span></div>
              <div className="flex justify-between"><span>Deve</span><span>{reais(r.passivo)}</span></div>
              <div className="flex justify-between font-semibold">
                <span>Patrimônio</span>
                <span className={r.patrimonio < 0 ? "text-destructive" : "text-success"}>{reais(r.patrimonio)}</span>
              </div>
              {r.liquidez !== null && (
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>Liquidez (curto prazo)</span><span>{decimal(r.liquidez, 2)}</span>
                </div>
              )}
              {r.leitura.map((t) => (
                <p key={t} className="pt-1 text-xs text-muted-foreground">{t}</p>
              ))}
            </div>
            <Button size="sm" disabled={salvar.isPending} onClick={() => salvar.mutate(numeros)}>
              Salvar balanço de hoje
            </Button>
          </>
        )}
      </CardContent>
    </Card>
  );
}
