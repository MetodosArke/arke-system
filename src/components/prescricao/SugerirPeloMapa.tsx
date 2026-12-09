import { useState } from "react";
import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ErroAoCarregar } from "@/components/ErroAoCarregar";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useMapasDoAluno, useRespostasDoMapa } from "@/components/mapa/consultasMapa";
import { calcularMapa } from "@/lib/mapa/calculo";
import { TEXTO_PERFIL } from "@/lib/mapa/conteudo";
import { fichaParaOEditor, semanasDeTreino } from "@/lib/fichaPeloMapa";
import type { ItemDoZero } from "@/lib/treinoDoZero";
import {
  NOME_FASE,
  faseComTeto,
  faseDasSemanas,
  sugerirTreino,
  type FaseTreino,
} from "../../../supabase/functions/publicar-treino-boas-vindas/fluxo";

/**
 * O banco de fichas no editor (08/12/2026): pelo último Mapa do aluno, a ficha
 * da fase (pelo tempo de treino) e do perfil dele enche o treino do zero. O
 * professor ajusta e publica como sempre; nada sai sozinho daqui.
 */
export function SugerirPeloMapa({
  alunoId,
  primeiroTreinoEm,
  exercicios,
  onAplicar,
}: {
  alunoId: string;
  primeiroTreinoEm: string | null;
  exercicios: { id: string; nome: string }[];
  onAplicar: (itens: ItemDoZero[]) => void;
}) {
  const mapas = useMapasDoAluno(alunoId);
  const ultimo = mapas.data?.[0]?.id ?? null;
  const respostas = useRespostasDoMapa(ultimo);
  const semanas = semanasDeTreino(primeiroTreinoEm);
  const [fase, setFase] = useState<FaseTreino | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  if (mapas.isLoading || respostas.isLoading) return null;
  if (mapas.isError || respostas.isError) {
    return <ErroAoCarregar oQue="o Mapa do aluno" onTentarDeNovo={() => void (mapas.isError ? mapas.refetch() : respostas.refetch())} />;
  }
  if (!ultimo || !respostas.data) {
    return <p className="text-xs text-muted-foreground">Sem Mapa ARKE deste aluno para sugerir a ficha.</p>;
  }

  const perfil = calcularMapa(respostas.data).perfis[0] ?? null;
  const sugerida = faseComTeto(faseDasSemanas(semanas), perfil);
  const escolhida = fase ?? sugerida;

  const aplicar = () => {
    const s = sugerirTreino(respostas.data!, { fase: escolhida, perfil });
    if (s.tipo === "orientacao") {
      setAviso("O Mapa pede avaliação antes do treino (saúde ou dor forte). Monte com o aluno, depois da conversa.");
      return;
    }
    const r = fichaParaOEditor(s.itens, exercicios);
    onAplicar(r.itens);
    setAviso(r.faltando.length ? `Fora do acervo, não entraram: ${r.faltando.join(", ")}.` : null);
  };

  return (
    <div className="space-y-2 rounded-lg border border-primary/30 bg-primary/5 p-3">
      <p className="text-xs">
        <strong>Ficha pelo Mapa.</strong> Perfil {perfil ? TEXTO_PERFIL[perfil].nome : "sem perfil marcado"}, {semanas}{" "}
        {semanas === 1 ? "semana" : "semanas"} de treino: fase sugerida <strong>{NOME_FASE[sugerida]}</strong>.
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <Select value={escolhida} onValueChange={(v) => setFase(v as FaseTreino)}>
          <SelectTrigger className="h-8 w-40" aria-label="Fase da ficha">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {(Object.keys(NOME_FASE) as FaseTreino[]).map((f) => (
              <SelectItem key={f} value={f} disabled={faseComTeto(f, perfil) !== f}>
                {NOME_FASE[f]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button type="button" size="sm" variant="outline" onClick={aplicar}>
          <Sparkles className="mr-1 h-4 w-4" aria-hidden="true" />
          Sugerir pelo Mapa
        </Button>
      </div>
      {aviso && (
        <p role="status" className="text-xs text-warning">
          {aviso}
        </p>
      )}
    </div>
  );
}
