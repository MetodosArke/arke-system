import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Minus, ScanLine, TrendingDown } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ErroAoCarregar } from "@/components/ErroAoCarregar";
import { DesenhoPostural } from "@/components/postural/DesenhoPostural";
import { useFotosPosturais } from "@/components/postural/useFotosPosturais";
import { formatarDataBR } from "@/lib/dataBrasilia";
import {
  COLUNAS_LEITURA_GRAVADA,
  RODAPE_LEITURA,
  ROTULO_VISTA,
  VISTAS,
  compararLeituras,
  deLinha,
  type LeituraGravada,
} from "@/lib/leituraPostural";

/**
 * Do que a comparação mostra ao aluno: só o que melhorou e o que ficou igual,
 * e só nas medidas que tinham achado. O que piorou fica com a equipe, que
 * conversa com ele.
 */
export function comparacaoParaOAluno(atual: LeituraGravada, anterior: LeituraGravada | null) {
  if (!anterior) return [];
  return compararLeituras(anterior.medidas, atual.medidas).filter((c) => c.relevante && (c.situacao === "igual" || c.situacao === "melhorou") && c.textoAluno);
}

export function LeituraParaOAluno({ leitura, anterior }: { leitura: LeituraGravada; anterior: LeituraGravada | null }) {
  const { data: fotos = {} } = useFotosPosturais(leitura);
  const comparacao = comparacaoParaOAluno(leitura, anterior);
  return (
    <div className="space-y-3">
      <p className="text-xs text-muted-foreground">Leitura de {formatarDataBR(leitura.feita_em)}</p>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {VISTAS.filter((v) => leitura.pontos[v]).map((v) => (
          <DesenhoPostural key={v} leitura={leitura.pontos[v]!} imagem={fotos[v] ?? null} rotulo={`Sua postura ${ROTULO_VISTA[v]}`} />
        ))}
      </div>
      {leitura.achados.length === 0 ? (
        <p className="text-sm">Nenhum ponto de atenção na sua postura nesta leitura. Continue com o treino.</p>
      ) : (
        <ul className="space-y-1.5">
          {leitura.achados.map((a) => (
            <li key={a.chave} className="text-sm">
              {a.textoAluno}
            </li>
          ))}
        </ul>
      )}
      {comparacao.length > 0 && (
        <div className="space-y-1">
          <p className="text-xs font-semibold text-muted-foreground">Desde a leitura de {formatarDataBR(anterior!.feita_em)}</p>
          {comparacao.map((c) => (
            <p key={c.chave} className={`flex items-start gap-1.5 text-sm ${c.situacao === "melhorou" ? "text-success" : ""}`}>
              {c.situacao === "melhorou" ? (
                <TrendingDown className="mt-1 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              ) : (
                <Minus className="mt-1 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              )}
              {c.textoAluno}
            </p>
          ))}
        </div>
      )}
      <p className="text-[11px] text-muted-foreground">{RODAPE_LEITURA}</p>
    </div>
  );
}

/** O cartão da Leitura Postural em Evolução: aparece quando há leitura. */
export default function LeituraPosturalAluno({ alunoId }: { alunoId: string }) {
  const {
    data: leituras = [],
    error,
    refetch,
    isFetching,
  } = useQuery({
    queryKey: ["aluno-leituras-posturais", alunoId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("leituras_posturais")
        .select(COLUNAS_LEITURA_GRAVADA)
        .eq("aluno_id", alunoId)
        .order("feita_em", { ascending: false })
        .limit(2);
      if (error) throw error;
      return (data ?? []).map(deLinha);
    },
  });

  if (error && leituras.length === 0) {
    return <ErroAoCarregar oQue="a sua leitura postural" onTentarDeNovo={() => void refetch()} tentando={isFetching} />;
  }
  if (leituras.length === 0) return null;

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-base">
          <ScanLine className="h-4 w-4 text-primary" aria-hidden="true" /> Leitura postural
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        <LeituraParaOAluno leitura={leituras[0]} anterior={leituras[1] ?? null} />
        {!leituras[0].fotos_guardadas && (
          <p className="text-[11px] text-muted-foreground">
            As fotos não ficaram guardadas, só os pontos do corpo. Para guardar as próximas e comparar o antes e o depois, autorize em{" "}
            <Link to="/app/perfil" className="text-primary underline underline-offset-2">
              Perfil → Privacidade
            </Link>
            .
          </p>
        )}
      </CardContent>
    </Card>
  );
}
