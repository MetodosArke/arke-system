import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ErroAoCarregar } from "@/components/ErroAoCarregar";
import { useEstimativaVisivel } from "@/hooks/useEstimativaVisivel";
import { AVISO_ESTIMATIVA, VERSAO_COMPOSICAO, estimarComposicao, type SilhuetaGravada } from "@/lib/composicaoCorporal";
import { mensagemDoBanco } from "@/lib/erroDoBanco";
import { exigirGravacao } from "@/lib/gravacao";
import { decimal } from "@/lib/numeros";

type Campo = "pescoco_cm" | "cintura_cm" | "quadril_cm" | "gordura_bio_pct";
type Fita = Record<Campo, number | null>;

/** Os campos da fita, com os limites que a tabela aceita (conferencias_corporais). */
const CAMPOS: { campo: Campo; rotulo: string; unidade: string; min: number; max: number; estimada?: "pescoco" | "cintura" | "quadril" }[] = [
  { campo: "pescoco_cm", rotulo: "Pescoço", unidade: "cm", min: 15, max: 80, estimada: "pescoco" },
  { campo: "cintura_cm", rotulo: "Cintura", unidade: "cm", min: 40, max: 220, estimada: "cintura" },
  { campo: "quadril_cm", rotulo: "Quadril", unidade: "cm", min: 50, max: 220, estimada: "quadril" },
  { campo: "gordura_bio_pct", rotulo: "Gordura da bioimpedância", unidade: "%", min: 2, max: 70 },
];

const SEM_FITA: Fita = { pescoco_cm: null, cintura_cm: null, quadril_cm: null, gordura_bio_pct: null };
const comoTexto = (n: number | null | undefined) => (n != null ? String(n).replace(".", ",") : "");
const comSinal = (n: number) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${decimal(Math.abs(n), 1)}`;

/** Lê os campos digitados; devolve a fita ou o motivo de não gravar. */
function lerFita(digitado: Record<Campo, string>): { fita: Fita } | { erro: string } {
  const fita = { ...SEM_FITA };
  for (const c of CAMPOS) {
    const t = digitado[c.campo].trim().replace(",", ".");
    if (!t) continue;
    const n = Number(t);
    if (!Number.isFinite(n) || n < c.min || n > c.max) {
      return { erro: `${c.rotulo}: use um valor entre ${c.min} e ${c.max} ${c.unidade}, ou deixe em branco.` };
    }
    fita[c.campo] = Math.round(n * 10) / 10;
  }
  if (Object.values(fita).every((v) => v === null)) return { erro: "Preencha ao menos uma medida." };
  return { fita };
}

/**
 * A estimativa da composição corporal por foto, só para a equipe da ArkeFit
 * (fase A, 02/12/2026): o resultado de `estimarComposicao` e, abaixo, a fita
 * métrica (e a bioimpedância) que a calibra, com a diferença entre as duas.
 * A pessoa não vê nada disto nesta fase.
 */
export function EstimativaCorporal({
  leituraId,
  organizationId,
  silhueta,
}: {
  leituraId: string;
  organizationId: string;
  silhueta: unknown;
}) {
  const queryClient = useQueryClient();
  const visivel = useEstimativaVisivel().data === true;
  const estimativa = useMemo(() => estimarComposicao(silhueta as SilhuetaGravada | null), [silhueta]);
  const [digitado, setDigitado] = useState<Record<Campo, string> | null>(null);
  const [erroForm, setErroForm] = useState<string | null>(null);

  const conferencia = useQuery({
    queryKey: ["conferencia-corporal", leituraId],
    queryFn: async (): Promise<Fita> => {
      const { data, error } = await supabase
        .from("conferencias_corporais")
        .select("pescoco_cm, cintura_cm, quadril_cm, gordura_bio_pct")
        .eq("leitura_id", leituraId)
        .limit(1);
      if (error) throw error;
      return data?.[0] ?? SEM_FITA;
    },
  });

  const gravar = useMutation({
    mutationFn: async (fita: Fita) => {
      // O que a tela estimou agora, ao lado da fita: é com isso que o banco mede o erro da regra.
      const estimadaGravada = estimativa.ok
        ? {
            estimada_pescoco_cm: estimativa.medidas.pescoco,
            estimada_cintura_cm: estimativa.medidas.cintura,
            estimada_quadril_cm: estimativa.medidas.quadril,
            estimada_gordura_pct: estimativa.gordura.central,
          }
        : { estimada_pescoco_cm: null, estimada_cintura_cm: null, estimada_quadril_cm: null, estimada_gordura_pct: null };
      try {
        await exigirGravacao(
          supabase
            .from("conferencias_corporais")
            .upsert(
              { leitura_id: leituraId, organization_id: organizationId, versao_regra: VERSAO_COMPOSICAO, ...fita, ...estimadaGravada },
              { onConflict: "leitura_id" },
            )
            .select("id"),
        );
      } catch (e) {
        throw new Error(mensagemDoBanco(e as { code?: string; message?: string }, "Não foi possível guardar as medidas da fita."));
      }
    },
    onSuccess: () => {
      setDigitado(null);
      void queryClient.invalidateQueries({ queryKey: ["conferencia-corporal", leituraId] });
    },
  });

  const fitaGravada = conferencia.data ?? SEM_FITA;
  const gravadaComoTexto = () =>
    Object.fromEntries(CAMPOS.map((c) => [c.campo, comoTexto(fitaGravada[c.campo])])) as Record<Campo, string>;
  const valor = (c: Campo) => digitado?.[c] ?? comoTexto(fitaGravada[c]);

  const salvar = () => {
    const lida = lerFita(digitado ?? gravadaComoTexto());
    if ("erro" in lida) return setErroForm(lida.erro);
    setErroForm(null);
    gravar.mutate(lida.fita);
  };

  return (
    <div className="space-y-3 rounded-lg border p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold">Estimativa do corpo por foto</p>
        <Badge variant="outline" className="text-[10px]">
          {visivel ? "Visível para a pessoa" : "Em calibração: só a equipe vê"}
        </Badge>
      </div>

      {estimativa.ok ? (
        <div className="space-y-1">
          <p className="text-sm">
            Gordura corporal: entre {decimal(estimativa.gordura.min, 0)}% e {decimal(estimativa.gordura.max, 0)}% (centro em{" "}
            {decimal(estimativa.gordura.central, 0)}%)
          </p>
          <p className="text-sm">
            Massa gorda: {decimal(estimativa.massaGorda.min)} a {decimal(estimativa.massaGorda.max)} kg
          </p>
          <p className="text-sm">
            Massa magra: {decimal(estimativa.massaMagra.min)} a {decimal(estimativa.massaMagra.max)} kg
          </p>
          <p className="text-xs text-muted-foreground">
            Medidas estimadas: pescoço {decimal(estimativa.medidas.pescoco)} cm, cintura {decimal(estimativa.medidas.cintura)} cm, quadril{" "}
            {decimal(estimativa.medidas.quadril)} cm
          </p>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">Sem estimativa nesta leitura. {"motivo" in estimativa ? estimativa.motivo : ""}</p>
      )}
      <p className="text-[11px] text-muted-foreground">{AVISO_ESTIMATIVA}</p>

      <div className="space-y-2 border-t pt-3">
        <p className="text-xs font-semibold text-muted-foreground">Medidas da fita</p>
        {conferencia.error ? (
          <ErroAoCarregar oQue="as medidas da fita" onTentarDeNovo={() => void conferencia.refetch()} tentando={conferencia.isFetching} />
        ) : (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              {CAMPOS.map((c) => {
                const id = `fita-${leituraId}-${c.campo}`;
                const fita = fitaGravada[c.campo];
                const estimada = estimativa.ok ? (c.estimada ? estimativa.medidas[c.estimada] : estimativa.gordura.central) : null;
                return (
                  <div key={c.campo} className="space-y-1">
                    <Label htmlFor={id} className="text-xs">
                      {c.rotulo} ({c.unidade})
                    </Label>
                    <Input
                      id={id}
                      inputMode="decimal"
                      className="h-8 text-sm"
                      disabled={conferencia.isLoading}
                      value={valor(c.campo)}
                      onChange={(e) => setDigitado({ ...(digitado ?? gravadaComoTexto()), [c.campo]: e.target.value })}
                    />
                    {fita != null && estimada != null && (
                      <p className="text-xs text-muted-foreground">
                        Estimativa − {c.estimada ? "fita" : "bioimpedância"}: {comSinal(estimada - fita)} {c.unidade === "%" ? "pontos" : "cm"}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
            {(erroForm || gravar.error) && (
              <p role="alert" className="text-xs text-destructive">
                {erroForm ?? (gravar.error as Error).message}
              </p>
            )}
            <Button size="sm" disabled={gravar.isPending || conferencia.isLoading} onClick={salvar}>
              {gravar.isPending ? "Guardando..." : "Guardar as medidas"}
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
