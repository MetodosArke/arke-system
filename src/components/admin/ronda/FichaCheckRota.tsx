import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { UserPlus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ErroAoCarregar } from "@/components/ErroAoCarregar";
import { useMapasDoAluno, useRespostasDoMapa } from "@/components/mapa/consultasMapa";
import { calcularMapa } from "@/lib/mapa/calculo";
import {
  RELACOES,
  ROTEIRO_INDICACAO,
  ROTULO_RELACAO,
  desfechoDaMedia,
  itensDaNota,
  mediaDasNotas,
  roteiroCheckRota,
  type Desfecho,
  type Relacao,
} from "@/lib/mapa/checkRota";
import { ROTULO_CANAL, invalidarRonda, type CanalRonda } from "@/lib/rondaDiaria";
import { decimal } from "@/lib/numeros";
import { mensagemDoBanco } from "@/lib/erroDoBanco";
import type { ItemRonda } from "@/pages/admin/AdminRonda";

const ROTULO_DESFECHO: Record<Desfecho, string> = {
  ajuste: "Nota baixa: abre a tarefa de ajuste do plano para o professor de referência.",
  segue: "Segue o plano: a nota fica no histórico.",
  indicacao: "Nota alta: convide para indicar alguém.",
};

type Registro = { notas: Record<string, number>; comentario: string; canal: CanalRonda; conversaEm: string };

/**
 * A ficha do Check de Rota na Ronda (Mapa ARKE): o roteiro pronto (o nome, o
 * que move, a Primeira Conquista, as prioridades e, nas de 60 e 90, a nota
 * anterior), as notas de 0 a 10, o desfecho pela média, a conversa marcada
 * (nota baixa) e a indicação (nota alta). Grava só por `registrar_check_rota`;
 * só o professor de referência e a gestão chegam aqui (a recepção não vê a
 * fase).
 */
export function FichaCheckRota({ item, somenteLeitura, organizationId }: { item: ItemRonda; somenteLeitura: boolean; organizationId: string }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const mapas = useMapasDoAluno(item.aluno_id);
  const ultimo = mapas.data?.[0] ?? null;
  const respostas = useRespostasDoMapa(ultimo?.id);
  const anterior = useQuery({
    queryKey: ["ronda-check-rota-anterior", ultimo?.id],
    enabled: !!ultimo,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("mapa_check_rota")
        .select("media, marco, created_at")
        .eq("mapa_id", ultimo!.id)
        .order("created_at", { ascending: false })
        .limit(1);
      if (error) throw error;
      return data?.[0] ?? null;
    },
  });
  const [form, setForm] = useState<Registro>({ notas: {}, comentario: "", canal: "pessoal", conversaEm: "" });
  const [resultado, setResultado] = useState<Desfecho | null>(null);
  const [indicacao, setIndicacao] = useState<{ nome: string; telefone: string; relacao: Relacao }>({ nome: "", telefone: "", relacao: "amigo" });

  const registrar = useMutation({
    mutationFn: async (r: Registro) => {
      const { data, error } = await supabase.rpc("registrar_check_rota", {
        _item_id: item.id,
        _notas: r.notas,
        _comentario: r.comentario,
        _canal: r.canal,
        // datetime-local vem na hora do aparelho; o Date a converte para o instante certo.
        _conversa_em: r.conversaEm ? new Date(r.conversaEm).toISOString() : (undefined as unknown as string),
      });
      if (error) throw new Error(mensagemDoBanco(error, "Não foi possível registrar a conversa."));
      return (data as { desfecho: Desfecho }).desfecho;
    },
    onSuccess: (desfecho) => {
      setResultado(desfecho);
      toast({ title: "Conversa registrada", description: ROTULO_DESFECHO[desfecho] });
      invalidarRonda(queryClient);
    },
    onError: (e: Error) => toast({ title: "Conversa não registrada", description: e.message, variant: "destructive" }),
  });

  const indicar = useMutation({
    mutationFn: async (d: { nome: string; telefone: string; relacao: Relacao }) => {
      const { error } = await supabase.from("leads").insert({
        organization_id: organizationId,
        nome: d.nome.trim(),
        telefone: d.telefone.replace(/\D/g, "") || null,
        origem: "Indicação",
        etapa: "novo",
        indicado_por_aluno_id: item.aluno_id,
        relacao: d.relacao,
      });
      if (error) throw new Error(mensagemDoBanco(error, "Não foi possível criar a indicação."));
    },
    onSuccess: () => {
      toast({ title: "Indicação criada no Funil" });
      setIndicacao({ nome: "", telefone: "", relacao: "amigo" });
    },
    onError: (e: Error) => toast({ title: "Indicação não criada", description: e.message, variant: "destructive" }),
  });

  if (mapas.isLoading || respostas.isLoading) {
    return (
      <p className="p-3 text-sm text-muted-foreground" role="status">
        Carregando...
      </p>
    );
  }
  if (mapas.error || respostas.error || anterior.error) {
    return <ErroAoCarregar oQue="o Mapa do aluno" onTentarDeNovo={() => void (mapas.error ? mapas.refetch() : respostas.error ? respostas.refetch() : anterior.refetch())} />;
  }

  const calculado = respostas.data ? calcularMapa(respostas.data) : null;
  const marco = Number(/(\d+) dias/.exec(item.motivo)?.[1] ?? 30);
  const move = Array.isArray(respostas.data?.["37"]) ? (respostas.data!["37"] as number[])[0] : null;
  const roteiro = roteiroCheckRota({
    nome: item.nome,
    marco,
    move,
    conquista: calculado?.conquista ?? null,
    prioridades: calculado?.prioridades ?? [],
    notaAnterior: anterior.data ? Number(anterior.data.media) : null,
  });
  const itens = itensDaNota(calculado?.conquista ?? null, calculado?.prioridades ?? []);
  const media = mediaDasNotas(form.notas);
  const previsto = media == null ? null : desfechoDaMedia(media);
  const feito = !!item.feito_em || !!resultado;

  return (
    <div className="space-y-4 rounded-lg border border-border p-4">
      <div>
        <p className="text-lg font-semibold text-foreground">{item.nome}</p>
        <p className="text-sm text-muted-foreground">Check de Rota · {item.motivo}</p>
      </div>

      <div className="space-y-1 rounded-md bg-muted/50 p-3">
        <p className="text-xs font-semibold text-muted-foreground">Roteiro</p>
        {roteiro.map((l) => (
          <p key={l} className="text-sm">
            {l}
          </p>
        ))}
      </div>

      {!somenteLeitura && !feito && (
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            registrar.mutate(form);
          }}
        >
          {itens.length === 0 && <p className="text-xs text-muted-foreground">O Mapa não tem prioridades: dê a nota geral.</p>}
          {(itens.length ? itens : [{ chave: "geral", rotulo: "Como está seguir o plano" }]).map((i) => (
            <div key={i.chave} className="flex items-center justify-between gap-2">
              <Label className="text-sm">{i.rotulo}</Label>
              <Select
                value={form.notas[i.chave] != null ? String(form.notas[i.chave]) : ""}
                onValueChange={(v) => setForm((f) => ({ ...f, notas: { ...f.notas, [i.chave]: Number(v) } }))}
              >
                <SelectTrigger className="h-8 w-20" aria-label={`Nota de 0 a 10: ${i.rotulo}`}>
                  <SelectValue placeholder="0–10" />
                </SelectTrigger>
                <SelectContent>
                  {Array.from({ length: 11 }, (_, n) => (
                    <SelectItem key={n} value={String(n)}>
                      {n}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ))}
          {media != null && previsto && (
            <p className="text-sm">
              Média {decimal(media, 1)}: {ROTULO_DESFECHO[previsto]}
            </p>
          )}
          {previsto === "ajuste" && (
            <div className="space-y-1">
              <Label htmlFor="check-conversa" className="text-xs">
                Marcar conversa (opcional): vira um retorno na Ronda do dia
              </Label>
              <Input
                id="check-conversa"
                type="datetime-local"
                value={form.conversaEm}
                onChange={(e) => setForm((f) => ({ ...f, conversaEm: e.target.value }))}
              />
            </div>
          )}
          <Select value={form.canal} onValueChange={(v) => setForm((f) => ({ ...f, canal: v as CanalRonda }))}>
            <SelectTrigger className="h-8" aria-label="Canal da conversa">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {(Object.keys(ROTULO_CANAL) as CanalRonda[]).map((c) => (
                <SelectItem key={c} value={c}>
                  {ROTULO_CANAL[c]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Textarea
            aria-label="Comentário da conversa"
            placeholder="Comentário (opcional)"
            maxLength={2000}
            value={form.comentario}
            onChange={(e) => setForm((f) => ({ ...f, comentario: e.target.value }))}
          />
          <Button type="submit" disabled={registrar.isPending || media == null}>
            {registrar.isPending ? "Registrando..." : "Registrar a conversa"}
          </Button>
        </form>
      )}

      {feito && !resultado && <p className="text-sm text-muted-foreground">Conversa já registrada.</p>}

      {resultado === "indicacao" && (
        <div className="space-y-2 rounded-md border p-3">
          <p className="text-sm">{ROTEIRO_INDICACAO}</p>
          <div className="grid gap-2 sm:grid-cols-3">
            <Input aria-label="Nome de quem foi indicado" placeholder="Nome" value={indicacao.nome} onChange={(e) => setIndicacao((i) => ({ ...i, nome: e.target.value }))} />
            <Input
              aria-label="Telefone de quem foi indicado"
              placeholder="Telefone"
              type="tel"
              value={indicacao.telefone}
              onChange={(e) => setIndicacao((i) => ({ ...i, telefone: e.target.value }))}
            />
            <Select value={indicacao.relacao} onValueChange={(v) => setIndicacao((i) => ({ ...i, relacao: v as Relacao }))}>
              <SelectTrigger aria-label="Relação com o aluno">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {RELACOES.map((r) => (
                  <SelectItem key={r} value={r}>
                    {ROTULO_RELACAO[r]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Button size="sm" disabled={indicacao.nome.trim().length < 2 || indicar.isPending} onClick={() => indicar.mutate(indicacao)}>
            <UserPlus className="mr-1.5 h-4 w-4" aria-hidden="true" /> Criar a indicação no Funil
          </Button>
        </div>
      )}
    </div>
  );
}
