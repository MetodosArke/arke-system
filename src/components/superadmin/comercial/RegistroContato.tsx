import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CANAIS_COMERCIAIS, RESULTADOS_COMERCIAIS, invalidarCrm, type CanalComercial, type ResultadoComercial } from "@/lib/rondaArkefit";

type Registro = { canal: CanalComercial; resultado: ResultadoComercial; comentario: string; objecao: string; quando: string };
const VAZIO: Registro = { canal: "whatsapp", resultado: "registro", comentario: "", objecao: "", quando: "" };

/**
 * O registro de um contato da equipe ArkeFit, só por `registrar_contato_comercial`:
 * pelo item da Ronda de hoje ou pelo lead (a ficha do Pipeline). "Apresentação
 * marcada" só com lead aberto: o banco grava a data e move o lead.
 */
export function RegistroContato({
  alvo,
  comApresentacao,
  aoRegistrar,
}: {
  alvo: { itemId: string } | { leadId: string };
  /** O alvo é um lead aberto: oferece "Apresentação marcada". */
  comApresentacao: boolean;
  aoRegistrar?: () => void;
}) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [form, setForm] = useState<Registro>(VAZIO);
  const resultados = RESULTADOS_COMERCIAIS.filter((r) => comApresentacao || r.id !== "apresentacao_marcada");

  const registrar = useMutation({
    mutationFn: async (r: Registro) => {
      // datetime-local vem na hora do aparelho; o Date o converte para o instante certo.
      const quando = r.quando ? new Date(r.quando).toISOString() : null;
      const { error } = await supabase.rpc("registrar_contato_comercial", {
        _item_id: "itemId" in alvo ? alvo.itemId : (null as unknown as string),
        _lead_id: "leadId" in alvo ? alvo.leadId : undefined,
        _canal: r.canal,
        _resultado: r.resultado,
        _comentario: r.comentario,
        _objecao: r.resultado === "objecao" ? r.objecao : undefined,
        _agendado_para: r.resultado === "agendado" && quando ? quando : undefined,
        _apresentacao_em: r.resultado === "apresentacao_marcada" && quando ? quando : undefined,
      });
      if (error) throw new Error(error.code === "P0001" ? error.message : "Não foi possível registrar o contato.");
    },
    onSuccess: (_d, r) => {
      toast({ title: r.resultado === "apresentacao_marcada" ? "Apresentação marcada" : "Contato registrado" });
      setForm(VAZIO);
      invalidarCrm(queryClient);
      aoRegistrar?.();
    },
    onError: (e: Error) => toast({ title: "Contato não registrado", description: e.message, variant: "destructive" }),
  });

  const pedeData = form.resultado === "agendado" || form.resultado === "apresentacao_marcada";
  return (
    <form
      className="space-y-2"
      onSubmit={(e) => {
        e.preventDefault();
        registrar.mutate(form);
      }}
    >
      <div className="grid gap-2 sm:grid-cols-2">
        <Select value={form.canal} onValueChange={(v) => setForm((f) => ({ ...f, canal: v as CanalComercial }))}>
          <SelectTrigger aria-label="Canal">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {CANAIS_COMERCIAIS.map((c) => (
              <SelectItem key={c.id} value={c.id}>
                {c.rotulo}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={form.resultado} onValueChange={(v) => setForm((f) => ({ ...f, resultado: v as ResultadoComercial }))}>
          <SelectTrigger aria-label="Resultado">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {resultados.map((r) => (
              <SelectItem key={r.id} value={r.id}>
                {r.rotulo}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {form.resultado === "objecao" && (
        <Input placeholder="Qual foi a objeção?" value={form.objecao} onChange={(e) => setForm((f) => ({ ...f, objecao: e.target.value }))} aria-label="Objeção" maxLength={300} />
      )}
      {pedeData && (
        <Input
          type="datetime-local"
          value={form.quando}
          onChange={(e) => setForm((f) => ({ ...f, quando: e.target.value }))}
          aria-label={form.resultado === "agendado" ? "Data e hora do retorno" : "Data e hora da apresentação"}
        />
      )}
      <Textarea
        placeholder="Comentário sobre o contato"
        value={form.comentario}
        onChange={(e) => setForm((f) => ({ ...f, comentario: e.target.value }))}
        aria-label="Comentário"
        maxLength={2000}
        rows={3}
      />
      <Button
        type="submit"
        size="sm"
        disabled={registrar.isPending || !form.comentario.trim() || (form.resultado === "objecao" && !form.objecao.trim()) || (pedeData && !form.quando)}
      >
        {registrar.isPending ? "Registrando…" : "Registrar contato"}
      </Button>
    </form>
  );
}
