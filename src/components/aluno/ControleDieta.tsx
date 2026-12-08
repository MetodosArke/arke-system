import { useMemo, useState, type ReactNode } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import { CalendarDays, ChevronLeft, ChevronRight, Droplets, TrendingUp, Candy, Wine, PartyPopper } from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import {
  format,
  startOfMonth,
  endOfMonth,
  eachDayOfInterval,
  getDay,
  addMonths,
  subMonths,
  parseISO,
} from "date-fns";
import { ptBR } from "date-fns/locale";
import { cn } from "@/lib/utils";
import { hojeBrasilia, semanaBrasilia } from "@/lib/dataBrasilia";
import { ErroAoCarregar } from "@/components/ErroAoCarregar";
import {
  faixaDeAdesao,
  marcacoesDoPlano,
  percentualAdesao,
  respondidas,
  type FaixaAdesao,
  type Marcacoes,
  type RefeicaoPlano,
} from "@/lib/adesaoDieta";

const INCREMENTOS_AGUA_ML = [200, 300, 500];

interface DietaAdesao {
  id: string;
  data: string;
  adesao_percentual: number;
  consumiu_doce: boolean;
  consumiu_alcool: boolean;
  agua_ml: number;
  nivel_saciedade: string | null;
  fome_manha: boolean;
  fome_tarde: boolean;
  fome_noite: boolean;
  observacoes: string | null;
  refeicoes_marcadas: Marcacoes | null;
}

const SACIEDADE_OPTIONS = [
  { value: "sem_fome", label: "Bem saciado, sem fome", emoji: "😊" },
  { value: "fome_leve", label: "Fome leve, controlável", emoji: "😐" },
  { value: "fome_moderada", label: "Fome moderada", emoji: "😕" },
  { value: "muita_fome", label: "Muita fome", emoji: "😫" },
];

// Só tokens: o fundo é a cor clara da faixa e o número lê o `--*-texto`, que
// tem 4,5:1 nos dois temas. Antes era branco sobre verde, laranja e vermelho
// fixos (abaixo de 3:1 no texto de 10px).
const CORES_DA_FAIXA: Record<FaixaAdesao, { dia: string; legenda: string; rotulo: string }> = {
  otima: { dia: "bg-success/15 text-success ring-1 ring-inset ring-success/50", legenda: "bg-success", rotulo: "≥80%" },
  boa: { dia: "bg-primary/15 text-primary ring-1 ring-inset ring-primary/50", legenda: "bg-primary", rotulo: "≥50%" },
  atencao: { dia: "bg-warning/15 text-warning ring-1 ring-inset ring-warning/50", legenda: "bg-warning", rotulo: "≥30%" },
  baixa: { dia: "bg-destructive/15 text-destructive ring-1 ring-inset ring-destructive/50", legenda: "bg-destructive", rotulo: "<30%" },
};

export default function ControleDieta({
  dietaId,
  refeicoes = [],
  depoisDoCalendario,
  aguaDeHojeMl,
}: {
  dietaId: string;
  /** A água de hoje já registrada no cartão "Água de hoje". */
  aguaDeHojeMl?: number;
  refeicoes?: RefeicaoPlano[];
  /** O que vai entre o calendário (no topo, em destaque) e os resumos da semana e do mês. */
  depoisDoCalendario?: ReactNode;
}) {
  const { alunoId, organization } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [currentMonth, setCurrentMonth] = useState(() => parseISO(hojeBrasilia()));
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);

  const [adesaoPercentual, setAdesaoPercentual] = useState(50);
  const [marcacoes, setMarcacoes] = useState<Marcacoes>({});
  // Com refeições no plano, o percentual sai das marcações; sem elas (dieta só
  // em PDF), vale o informado na régua.
  const porRefeicao = refeicoes.length > 0;
  const percentualCalculado = porRefeicao ? percentualAdesao(refeicoes, marcacoes) ?? 0 : adesaoPercentual;
  const [consumiuDoce, setConsumiuDoce] = useState(false);
  const [consumiuAlcool, setConsumiuAlcool] = useState(false);
  const [aguaMl, setAguaMl] = useState(0);
  const [nivelSaciedade, setNivelSaciedade] = useState("");
  const [fomeManha, setFomeManha] = useState(false);
  const [fomeTarde, setFomeTarde] = useState(false);
  const [fomeNoite, setFomeNoite] = useState(false);
  const [observacoes, setObservacoes] = useState("");

  const monthStart = format(startOfMonth(currentMonth), "yyyy-MM-dd");
  const monthEnd = format(endOfMonth(currentMonth), "yyyy-MM-dd");

  const { data: metaAguaMl = 2000 } = useQuery({
    queryKey: ["aluno-meta-agua", alunoId],
    queryFn: async () => {
      const { data, error } = await supabase.from("alunos").select("meta_agua_ml").eq("id", alunoId!).single();
      if (error) throw error;
      return data.meta_agua_ml;
    },
    enabled: !!alunoId,
  });

  const {
    data: adesoes = [],
    error: erroAdesoes,
    refetch: recarregarAdesoes,
    isFetching: recarregandoAdesoes,
  } = useQuery({
    queryKey: ["dieta-adesao", alunoId, monthStart, monthEnd],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("dieta_adesao")
        .select("id, data, adesao_percentual, consumiu_doce, consumiu_alcool, agua_ml, nivel_saciedade, fome_manha, fome_tarde, fome_noite, observacoes, refeicoes_marcadas")
        .eq("aluno_id", alunoId!)
        .gte("data", monthStart)
        .lte("data", monthEnd);
      if (error) throw error;
      return (data ?? []) as unknown as DietaAdesao[];
    },
    enabled: !!alunoId,
  });

  // `data` é data pura: comparada como texto com a semana de Brasília. Lida
  // como Date, virava meia-noite em UTC (21h da véspera) e o domingo saía do
  // resumo.
  const semana = semanaBrasilia();
  const hoje = hojeBrasilia();
  const weekAdesoes = adesoes.filter((a) => a.data >= semana.inicio && a.data <= semana.fim);

  const weekDoces = weekAdesoes.filter((a) => a.consumiu_doce).length;
  const weekAlcool = weekAdesoes.filter((a) => a.consumiu_alcool).length;
  const weekAguaMedia = weekAdesoes.length > 0 ? Math.round(weekAdesoes.reduce((s, a) => s + a.agua_ml, 0) / weekAdesoes.length) : 0;
  const weekSaciedadeOk = weekAdesoes.filter((a) => a.nivel_saciedade === "sem_fome").length;
  const weekSaciedadeLeve = weekAdesoes.filter((a) => a.nivel_saciedade === "fome_leve").length;
  const weekSaciedadeModerada = weekAdesoes.filter((a) => a.nivel_saciedade === "fome_moderada").length;
  const weekSaciedadeMuita = weekAdesoes.filter((a) => a.nivel_saciedade === "muita_fome").length;

  const monthMedia = adesoes.length > 0 ? Math.round(adesoes.reduce((s, a) => s + a.adesao_percentual, 0) / adesoes.length) : 0;
  const monthDiasRegistrados = adesoes.length;
  const monthDias100 = adesoes.filter((a) => a.adesao_percentual === 100).length;
  const monthDoces = adesoes.filter((a) => a.consumiu_doce).length;
  const monthAlcool = adesoes.filter((a) => a.consumiu_alcool).length;
  const monthAguaMedia = adesoes.length > 0 ? Math.round(adesoes.reduce((s, a) => s + a.agua_ml, 0) / adesoes.length) : 0;

  const calendarDays = useMemo(() => {
    const start = startOfMonth(currentMonth);
    const end = endOfMonth(currentMonth);
    return { days: eachDayOfInterval({ start, end }), startPadding: getDay(start) };
  }, [currentMonth]);

  const getAdesaoForDate = (date: Date) => adesoes.find((a) => a.data === format(date, "yyyy-MM-dd"));

  const openAdesaoDialog = (date: Date) => {
    setSelectedDate(date);
    const existing = getAdesaoForDate(date);
    setAdesaoPercentual(existing?.adesao_percentual ?? 50);
    setMarcacoes(marcacoesDoPlano(refeicoes, existing?.refeicoes_marcadas));
    setConsumiuDoce(existing?.consumiu_doce ?? false);
    setConsumiuAlcool(existing?.consumiu_alcool ?? false);
    // A água de hoje também vem do cartão "Água de hoje": o maior valor, para
    // salvar o dia não apagar o que foi registrado lá.
    const eHoje = format(date, "yyyy-MM-dd") === hojeBrasilia();
    setAguaMl(Math.max(existing?.agua_ml ?? 0, eHoje ? aguaDeHojeMl ?? 0 : 0));
    setNivelSaciedade(existing?.nivel_saciedade ?? "");
    setFomeManha(existing?.fome_manha ?? false);
    setFomeTarde(existing?.fome_tarde ?? false);
    setFomeNoite(existing?.fome_noite ?? false);
    setObservacoes(existing?.observacoes ?? "");
    setDialogOpen(true);
  };

  const saveAdesao = useMutation({
    mutationFn: async () => {
      if (!alunoId || !organization || !selectedDate) throw new Error("Cadastro de aluno não encontrado");
      const { error } = await supabase.from("dieta_adesao").upsert(
        {
          organization_id: organization.id,
          aluno_id: alunoId,
          dieta_id: dietaId,
          data: format(selectedDate, "yyyy-MM-dd"),
          adesao_percentual: percentualCalculado,
          refeicoes_marcadas: porRefeicao ? marcacoesDoPlano(refeicoes, marcacoes) : {},
          consumiu_doce: consumiuDoce,
          consumiu_alcool: consumiuAlcool,
          agua_ml: aguaMl,
          nivel_saciedade: nivelSaciedade || null,
          fome_manha: fomeManha,
          fome_tarde: fomeTarde,
          fome_noite: fomeNoite,
          observacoes: observacoes || null,
        },
        { onConflict: "aluno_id,data" }
      );
      if (error) throw error;

      // A água também vai para `registro_habito`, que é de onde a pontuação de
      // engajamento e o card "Próxima Ação" da home leem a hidratação.
      //
      // Antes existiam duas águas: a da home gravava aqui e a da dieta gravava
      // só em `dieta_adesao`, que não alimenta métrica nenhuma. Ao tirar o
      // card da home, manter só o registro da dieta zeraria a hidratação na
      // pontuação de todo mundo — em silêncio, que é o pior jeito de quebrar.
      // Agora a dieta é a única tela que registra água, e ela escreve nos dois
      // lugares: `dieta_adesao` para o histórico da própria tela e
      // `registro_habito` como fonte de verdade das métricas.
      const { error: erroHabito } = await supabase.from("registro_habito").upsert(
        {
          organization_id: organization.id,
          aluno_id: alunoId,
          data: format(selectedDate, "yyyy-MM-dd"),
          agua_ml: aguaMl,
        },
        { onConflict: "aluno_id,data" }
      );
      if (erroHabito) throw erroHabito;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["dieta-adesao"] });
      // A home lê a água do dia por estas duas chaves; sem invalidar, o card
      // "Próxima Ação" continuaria pedindo água já registrada.
      void queryClient.invalidateQueries({ queryKey: ["aluno-habito-hoje"] });
      void queryClient.invalidateQueries({ queryKey: ["aluno-meta-agua"] });
      toast({ title: "Adesão registrada!" });
      setDialogOpen(false);
    },
    onError: (error: Error) => toast({ title: "Erro ao salvar", description: error.message, variant: "destructive" }),
  });


  return (
    <div className="space-y-4">
      {/* O calendário é o destaque da tela (pedido de 10/10/2026): vem
          primeiro, com borda da marca, e diz no título como vai o mês. */}
      <Card className="border-2 border-primary/50 shadow-md">
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <CardTitle className="flex items-center gap-2 text-lg">
                <CalendarDays className="h-5 w-5 text-primary" aria-hidden="true" />
                Calendário de Adesão
              </CardTitle>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {monthDiasRegistrados > 0
                  ? `${monthDiasRegistrados} ${monthDiasRegistrados === 1 ? "dia registrado" : "dias registrados"} no mês, média de ${monthMedia}%`
                  : "Toque num dia para contar como foi."}
              </p>
            </div>
            <div className="flex items-center gap-1">
              <Button aria-label="Mês anterior" variant="ghost" size="icon" className="h-8 w-8" onClick={() => setCurrentMonth(subMonths(currentMonth, 1))}>
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <span className="text-sm font-medium min-w-[110px] text-center capitalize">{format(currentMonth, "MMMM yyyy", { locale: ptBR })}</span>
              <Button aria-label="Próximo mês" variant="ghost" size="icon" className="h-8 w-8" onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}>
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {erroAdesoes && (
            <ErroAoCarregar
              oQue="os dias registrados"
              onTentarDeNovo={() => void recarregarAdesoes()}
              tentando={recarregandoAdesoes}
              className="p-3"
            />
          )}
          <div className="grid grid-cols-7 gap-1 mb-1">
            {["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"].map((d) => (
              <div key={d} className="text-center text-xs font-medium text-muted-foreground py-1">
                {d}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {Array.from({ length: calendarDays.startPadding }).map((_, i) => (
              <div key={`pad-${i}`} />
            ))}
            {calendarDays.days.map((day) => {
              const adesao = getAdesaoForDate(day);
              // Data pura comparada como texto com o hoje de Brasília.
              const dia = format(day, "yyyy-MM-dd");
              const today = dia === hoje;
              const future = dia > hoje;
              const rotuloDia = format(day, "d 'de' MMMM", { locale: ptBR });
              return (
                <button
                  key={dia}
                  type="button"
                  onClick={() => !future && openAdesaoDialog(day)}
                  disabled={future}
                  aria-current={today ? "date" : undefined}
                  aria-label={
                    adesao
                      ? `${rotuloDia}: ${adesao.adesao_percentual}% de adesão`
                      : future
                        ? rotuloDia
                        : `${rotuloDia}: registrar adesão`
                  }
                  className={cn(
                    "relative flex flex-col items-center justify-center rounded-lg p-1 min-h-[44px] text-xs transition-all",
                    today && "ring-2 ring-primary",
                    future ? "opacity-30 cursor-default" : "hover:bg-muted/50 cursor-pointer",
                    adesao && CORES_DA_FAIXA[faixaDeAdesao(adesao.adesao_percentual)].dia
                  )}
                >
                  <span className="font-medium">{format(day, "d")}</span>
                  {adesao && <span className="text-[10px] leading-none font-bold">{adesao.adesao_percentual}%</span>}
                </button>
              );
            })}
          </div>
          <div className="flex items-center gap-3 mt-3 text-xs text-muted-foreground justify-center flex-wrap">
            {Object.values(CORES_DA_FAIXA).map((f) => (
              <div key={f.rotulo} className="flex items-center gap-1">
                <div className={cn("h-3 w-3 rounded", f.legenda)} aria-hidden="true" /> <span>{f.rotulo}</span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {depoisDoCalendario}

      <Card className="border-0 shadow-sm">
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <TrendingUp className="h-5 w-5 text-primary" />
            Esta Semana
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid grid-cols-3 gap-3">
            <div className="flex flex-col items-center rounded-lg bg-muted/40 p-3">
              <Candy className="h-5 w-5 text-warning mb-1" />
              <span className="text-xs text-muted-foreground">Doces</span>
              <span className="text-lg font-bold text-foreground">{weekDoces}x</span>
            </div>
            <div className="flex flex-col items-center rounded-lg bg-muted/40 p-3">
              <Wine className="h-5 w-5 text-destructive mb-1" />
              <span className="text-xs text-muted-foreground">Álcool</span>
              <span className="text-lg font-bold text-foreground">{weekAlcool}x</span>
            </div>
            <div className="flex flex-col items-center rounded-lg bg-muted/40 p-3">
              <Droplets className="h-5 w-5 text-info mb-1" />
              <span className="text-xs text-muted-foreground">Água (média)</span>
              <span className="text-lg font-bold text-foreground">{weekAguaMedia > 0 ? `${weekAguaMedia}ml` : "—"}</span>
            </div>
          </div>

          {weekAdesoes.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-medium text-muted-foreground">Saciedade</p>
              <div className="grid grid-cols-2 gap-2">
                <div className="flex items-center justify-between rounded-lg bg-success/10 px-3 py-2">
                  <span className="text-xs">😊 Saciado</span>
                  <span className="text-sm font-bold text-success">{weekSaciedadeOk}d</span>
                </div>
                <div className="flex items-center justify-between rounded-lg bg-info/10 px-3 py-2">
                  <span className="text-xs">😐 Fome leve</span>
                  <span className="text-sm font-bold text-foreground">{weekSaciedadeLeve}d</span>
                </div>
                <div className="flex items-center justify-between rounded-lg bg-warning/10 px-3 py-2">
                  <span className="text-xs">😕 Moderada</span>
                  <span className="text-sm font-bold text-warning">{weekSaciedadeModerada}d</span>
                </div>
                <div className="flex items-center justify-between rounded-lg bg-destructive/10 px-3 py-2">
                  <span className="text-xs">😫 Muita fome</span>
                  <span className="text-sm font-bold text-destructive">{weekSaciedadeMuita}d</span>
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="border-0 shadow-sm">
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <TrendingUp className="h-5 w-5 text-success" />
            Este Mês
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid grid-cols-3 gap-3">
            <div className="flex flex-col items-center rounded-lg bg-muted/40 p-3">
              <span className="text-2xl font-bold text-primary">{monthMedia}%</span>
              <span className="text-xs text-muted-foreground">Média</span>
            </div>
            <div className="flex flex-col items-center rounded-lg bg-muted/40 p-3">
              <span className="text-2xl font-bold text-foreground">{monthDiasRegistrados}</span>
              <span className="text-xs text-muted-foreground">Dias Registrados</span>
            </div>
            <div className="flex flex-col items-center rounded-lg bg-muted/40 p-3">
              <span className="text-2xl font-bold text-success">{monthDias100}</span>
              <span className="text-xs text-muted-foreground">Dias 100%</span>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="flex flex-col items-center rounded-lg bg-muted/40 p-3">
              <Candy className="h-5 w-5 text-warning mb-1" />
              <span className="text-xs text-muted-foreground">Doces</span>
              <span className="text-lg font-bold text-foreground">{monthDoces}x</span>
            </div>
            <div className="flex flex-col items-center rounded-lg bg-muted/40 p-3">
              <Wine className="h-5 w-5 text-destructive mb-1" />
              <span className="text-xs text-muted-foreground">Álcool</span>
              <span className="text-lg font-bold text-foreground">{monthAlcool}x</span>
            </div>
            <div className="flex flex-col items-center rounded-lg bg-muted/40 p-3">
              <Droplets className="h-5 w-5 text-info mb-1" />
              <span className="text-xs text-muted-foreground">Água (média)</span>
              <span className="text-lg font-bold text-foreground">{monthAguaMedia > 0 ? `${monthAguaMedia}ml` : "—"}</span>
            </div>
          </div>
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Registrar Adesão{selectedDate && ` - ${format(selectedDate, "dd/MM/yyyy", { locale: ptBR })}`}</DialogTitle>
          </DialogHeader>

          <div className="space-y-5 py-2">
            {porRefeicao ? (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label>Seguiu cada refeição?</Label>
                  <span
                    className={cn(
                      "text-lg font-bold",
                      percentualCalculado >= 80 ? "text-success" : percentualCalculado >= 50 ? "text-primary" : "text-warning"
                    )}
                  >
                    {percentualCalculado}%
                  </span>
                </div>
                <div className="space-y-1.5">
                  {refeicoes.map((r) => {
                    const chave = String(r.ordem);
                    const valor = marcacoes[chave];
                    return (
                      <div key={chave} className="flex items-center justify-between gap-2 rounded-lg border border-border px-3 py-2">
                        <span className="text-sm min-w-0 truncate">
                          {r.nome}
                          {r.horario && <span className="text-xs text-muted-foreground ml-1">{r.horario.slice(0, 5)}</span>}
                        </span>
                        <div className="flex gap-1.5 shrink-0" role="group" aria-label={`Seguiu ${r.nome}?`}>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className={cn("h-8 px-3", valor === true && "border-success bg-success/15 text-success hover:bg-success/15 hover:text-success")}
                            aria-pressed={valor === true}
                            onClick={() => setMarcacoes((m) => ({ ...m, [chave]: true }))}
                          >
                            Sim
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className={cn("h-8 px-3", valor === false && "border-warning bg-warning/15 text-warning hover:bg-warning/15 hover:text-warning")}
                            aria-pressed={valor === false}
                            onClick={() => setMarcacoes((m) => ({ ...m, [chave]: false }))}
                          >
                            Não
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
                <p className="text-xs text-muted-foreground">
                  {respondidas(refeicoes, marcacoes)} de {refeicoes.length} respondidas — refeição sem resposta conta como não seguida.
                </p>
              </div>
            ) : (
            <div className="space-y-3">
              <Label>Quanto você seguiu a dieta hoje?</Label>
              <div className="flex items-center gap-3">
                <Slider value={[adesaoPercentual]} onValueChange={(v) => setAdesaoPercentual(v[0])} min={0} max={100} step={10} className="flex-1" />
                <span
                  className={cn(
                    "text-lg font-bold min-w-[52px] text-right",
                    adesaoPercentual >= 80 ? "text-success" : adesaoPercentual >= 50 ? "text-primary" : "text-warning"
                  )}
                >
                  {adesaoPercentual}%
                </span>
              </div>
            </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <label className="flex items-center gap-2 rounded-lg border border-border p-3 cursor-pointer hover:bg-muted/30 transition-colors">
                <Checkbox checked={consumiuDoce} onCheckedChange={(v) => setConsumiuDoce(v === true)} />
                <span className="text-sm">🍰 Consumiu doce?</span>
              </label>
              <label className="flex items-center gap-2 rounded-lg border border-border p-3 cursor-pointer hover:bg-muted/30 transition-colors">
                <Checkbox checked={consumiuAlcool} onCheckedChange={(v) => setConsumiuAlcool(v === true)} />
                <span className="text-sm">🍷 Consumiu álcool?</span>
              </label>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Consumo de Água</Label>
                <span className="text-sm font-semibold text-foreground">
                  {aguaMl}ml <span className="text-muted-foreground font-normal">/ {metaAguaMl}ml</span>
                </span>
              </div>
              <Progress value={Math.min(100, (aguaMl / metaAguaMl) * 100)} className="h-2" />
              {aguaMl >= metaAguaMl ? (
                <p className="flex items-center gap-1 text-xs font-medium text-success">
                  <PartyPopper className="h-3.5 w-3.5" /> Meta batida! Ainda dá pra registrar um pouco mais, se beber.
                </p>
              ) : (
                <p className="text-xs text-muted-foreground">💡 Meta de hoje: {metaAguaMl}ml — ajuste em Perfil.</p>
              )}
              <div className="flex flex-wrap items-center gap-2">
                <Droplets className="h-5 w-5 text-info shrink-0" />
                {INCREMENTOS_AGUA_ML.map((incremento) => {
                  // Limite de incremento: além de 150% da meta, os botões somem —
                  // evita um contador sem sentido (e qualquer futuro uso em
                  // pontuação/gamificação não vira alvo de "farm" de cliques).
                  const limite = metaAguaMl * 1.5;
                  const desabilitado = aguaMl >= limite;
                  return (
                    <Button
                      key={incremento}
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={desabilitado}
                      onClick={() => setAguaMl((v) => Math.min(limite, v + incremento))}
                    >
                      +{incremento}ml
                    </Button>
                  );
                })}
                {aguaMl > 0 && (
                  <Button type="button" variant="ghost" size="sm" className="text-muted-foreground" onClick={() => setAguaMl(0)}>
                    Zerar
                  </Button>
                )}
              </div>
            </div>

            <div className="space-y-2">
              <Label>Nível de Saciedade</Label>
              <Select value={nivelSaciedade} onValueChange={setNivelSaciedade}>
                <SelectTrigger>
                  <SelectValue placeholder="Selecione..." />
                </SelectTrigger>
                <SelectContent>
                  {SACIEDADE_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.emoji} {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Observações (opcional)</Label>
              <Textarea placeholder="Como foi seu dia? Alguma dificuldade?" value={observacoes} onChange={(e) => setObservacoes(e.target.value)} rows={3} />
            </div>
          </div>

          <DialogFooter className="flex-row gap-2">
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Cancelar
            </Button>
            <Button onClick={() => saveAdesao.mutate()} disabled={saveAdesao.isPending}>
              {saveAdesao.isPending ? "Salvando..." : "Salvar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
