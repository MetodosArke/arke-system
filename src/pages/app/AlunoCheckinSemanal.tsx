import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, CheckCircle2, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ErroAoCarregar } from "@/components/ErroAoCarregar";
import { AvisoPerfilSimulado } from "@/components/AvisoPerfilSimulado";
import { usePainelScore } from "@/components/metodo/PainelScore";
import { emPerfilSimulado } from "@/lib/impersonation";
import { DIAS_DA_SEMANA, HABITOS_DO_CHECKIN, type HabitoDoCheckin } from "@/lib/checkinSemanal";

/**
 * O check-in semanal do Método: menos de um minuto. Os treinos da semana
 * contra a meta (já preenchido com o que o app viu), seis hábitos de 1 a 5 e
 * uma linha opcional para o mentor. Dor, pedido de ajuda e falta justificada
 * não tiram ponto do score: só avisam o mentor.
 *
 * Grava por `responder_checkin_semanal`, que confere o aluno, recusa o perfil
 * simulado e abre o chamado amarelo quando há sinal de alerta. A academia não
 * lê o check-in.
 */
export default function AlunoCheckinSemanal() {
  const { alunoId, planoAluno } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const simulado = emPerfilSimulado();
  const noMetodo = planoAluno === "integrado" || planoAluno === "elite";
  const { data: painel, isLoading, error, refetch, isFetching } = usePainelScore(alunoId, noMetodo);

  const [treinos, setTreinos] = useState<number | null>(null);
  const [notas, setNotas] = useState<Partial<Record<HabitoDoCheckin, number>>>({});
  const [dor, setDor] = useState(false);
  const [ajuda, setAjuda] = useState(false);
  const [justificada, setJustificada] = useState(false);
  const [comentario, setComentario] = useState("");

  useEffect(() => {
    if (painel && treinos === null) setTreinos(Math.min(painel.semana.treinos, 14));
  }, [painel, treinos]);

  const responder = useMutation({
    mutationFn: async (f: {
      treinos: number;
      notas: Record<HabitoDoCheckin, number>;
      dor: boolean;
      ajuda: boolean;
      justificada: boolean;
      comentario: string;
    }) => {
      const { error } = await supabase.rpc("responder_checkin_semanal", {
        _aluno_id: alunoId!,
        _treinos_feitos: f.treinos,
        _alimentacao: f.notas.alimentacao,
        _hidratacao: f.notas.hidratacao,
        _sono: f.notas.sono,
        _energia: f.notas.energia,
        _humor: f.notas.humor,
        _estresse: f.notas.estresse,
        _dor: f.dor,
        _precisa_ajuda: f.ajuda,
        _falta_justificada: f.justificada,
        _comentario: f.comentario || undefined,
      });
      if (error) throw new Error(error.code === "P0001" ? error.message : "Não foi possível enviar o check-in.");
    },
    onSuccess: () => {
      toast({ title: "Check-in enviado", description: "Obrigado! O seu mentor acompanha e responde pelo chat se precisar." });
      void queryClient.invalidateQueries({ queryKey: ["painel-score-metodo", alunoId] });
      navigate("/app");
    },
    onError: (e: Error) => toast({ title: "Não foi possível enviar", description: e.message, variant: "destructive" }),
  });

  const trocarDia = useMutation({
    mutationFn: async (dia: number) => {
      const { error } = await supabase.rpc("definir_dia_checkin_semanal", { _aluno_id: alunoId!, _dia: dia });
      if (error) throw new Error("Não foi possível trocar o dia.");
    },
    onSuccess: () => {
      toast({ title: "Dia do check-in trocado" });
      void queryClient.invalidateQueries({ queryKey: ["painel-score-metodo", alunoId] });
    },
    onError: (e: Error) => toast({ title: "Não foi possível trocar", description: e.message, variant: "destructive" }),
  });

  const voltar = (
    <Button variant="ghost" size="sm" onClick={() => navigate("/app")}>
      <ArrowLeft className="mr-1.5 h-4 w-4" aria-hidden="true" /> Voltar
    </Button>
  );

  if (!noMetodo) {
    return (
      <div className="mx-auto max-w-2xl space-y-3">
        {voltar}
        <Card>
          <CardContent className="pt-6 text-sm text-muted-foreground">O check-in semanal faz parte do acompanhamento do Método ARKE.</CardContent>
        </Card>
      </div>
    );
  }
  if (isLoading) {
    return (
      <div className="flex justify-center py-10" role="status">
        <Loader2 className="h-6 w-6 animate-spin text-primary" aria-label="Carregando o check-in" />
      </div>
    );
  }
  if (error || !painel) return <ErroAoCarregar oQue="o check-in semanal" onTentarDeNovo={() => void refetch()} tentando={isFetching} />;

  const seletorDoDia = (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <Label htmlFor="dia-checkin">Dia do seu check-in</Label>
      <Select value={String(painel.semana.dia_checkin)} onValueChange={(v) => trocarDia.mutate(Number(v))} disabled={trocarDia.isPending}>
        <SelectTrigger id="dia-checkin" className="w-40">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {DIAS_DA_SEMANA.map((d, i) => (
            <SelectItem key={d} value={String(i)}>
              {d}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );

  if (painel.semana.checkin) {
    return (
      <div className="mx-auto max-w-2xl space-y-3">
        {voltar}
        <Card>
          <CardContent className="space-y-3 pt-6">
            <p className="flex items-center gap-2 text-sm text-success">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> Você já respondeu o check-in desta semana. Em dia!
            </p>
            {seletorDoDia}
          </CardContent>
        </Card>
      </div>
    );
  }

  const completo = treinos !== null && HABITOS_DO_CHECKIN.every((h) => notas[h.chave] != null);

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      {voltar}
      <div>
        <h1 className="text-xl font-semibold">Como foi a sua semana?</h1>
        <p className="text-sm text-muted-foreground">Menos de um minuto. Não existe resposta errada: é para o seu mentor ajustar o caminho com você.</p>
      </div>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Treinos desta semana</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          <div className="flex items-center gap-3">
            <Button type="button" variant="outline" size="icon" aria-label="Menos um treino" onClick={() => setTreinos((t) => Math.max(0, (t ?? 0) - 1))}>
              −
            </Button>
            <p className="min-w-[6rem] text-center text-lg font-semibold" aria-live="polite">
              {treinos ?? 0} de {painel.semana.meta}
            </p>
            <Button type="button" variant="outline" size="icon" aria-label="Mais um treino" onClick={() => setTreinos((t) => Math.min(14, (t ?? 0) + 1))}>
              +
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">A sua meta é de {painel.semana.meta} dias por semana. O app contou {painel.semana.treinos} até agora.</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">De 1 a 5</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {HABITOS_DO_CHECKIN.map((h) => (
            <fieldset key={h.chave} className="space-y-1">
              <legend id={`ck-${h.chave}`} className="text-sm font-medium">
                {h.pergunta}
              </legend>
              <div className="grid grid-cols-5 gap-1.5" role="radiogroup" aria-labelledby={`ck-${h.chave}`}>
                {[1, 2, 3, 4, 5].map((v) => (
                  <Button
                    key={v}
                    type="button"
                    size="sm"
                    role="radio"
                    aria-checked={notas[h.chave] === v}
                    aria-label={`${h.pergunta}: ${v}`}
                    variant={notas[h.chave] === v ? "default" : "outline"}
                    onClick={() => setNotas((n) => ({ ...n, [h.chave]: v }))}
                  >
                    {v}
                  </Button>
                ))}
              </div>
              <p className="flex justify-between text-[11px] text-muted-foreground">
                <span>{h.baixo}</span>
                <span>{h.alto}</span>
              </p>
            </fieldset>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-3 pt-6">
          <label className="flex items-start gap-2 text-sm">
            <Checkbox checked={dor} onCheckedChange={(v) => setDor(v === true)} className="mt-0.5" />
            Senti dor ou desconforto nesta semana
          </label>
          <label className="flex items-start gap-2 text-sm">
            <Checkbox checked={ajuda} onCheckedChange={(v) => setAjuda(v === true)} className="mt-0.5" />
            Preciso de ajuda do meu mentor
          </label>
          <label className="flex items-start gap-2 text-sm">
            <Checkbox checked={justificada} onCheckedChange={(v) => setJustificada(v === true)} className="mt-0.5" />
            Tive um motivo para treinar menos (viagem, doença, trabalho)
          </label>
          <p className="text-xs text-muted-foreground">Nada disso tira ponto do seu score: só avisa o seu mentor.</p>
          <div className="space-y-1.5">
            <Label htmlFor="ck-comentario">Algo que o seu mentor precisa saber? (opcional)</Label>
            <Input id="ck-comentario" maxLength={500} value={comentario} onChange={(e) => setComentario(e.target.value)} />
          </div>
        </CardContent>
      </Card>

      {seletorDoDia}
      {simulado && <AvisoPerfilSimulado />}
      <Button
        className="w-full"
        size="lg"
        disabled={!completo || simulado || responder.isPending}
        onClick={() =>
          responder.mutate({
            treinos: treinos ?? 0,
            notas: notas as Record<HabitoDoCheckin, number>,
            dor,
            ajuda,
            justificada,
            comentario: comentario.trim(),
          })
        }
      >
        {responder.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />}
        Enviar o check-in
      </Button>
    </div>
  );
}
