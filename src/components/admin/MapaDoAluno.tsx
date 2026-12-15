import type { ChamadaDoRelatorio } from "@/lib/mapa/relatorio";
import { ErroAoCarregar } from "@/components/ErroAoCarregar";
import { ResultadoMapa } from "@/components/mapa/ResultadoMapa";
import { useMapasDoAluno, useRespostasDoMapa } from "@/components/mapa/consultasMapa";
import { calcularMapa } from "@/lib/mapa/calculo";
import { formatarDataBR } from "@/lib/dataBrasilia";

/**
 * O Mapa ARKE na ficha do aluno. Quem atende a saúde vê o resultado inteiro
 * (e a evolução do Índice de Equilíbrio); a recepção vê só "Mapa feito em
 * dd/mm" e o caminho, que estão na ficha sem resposta de saúde.
 *
 * O Mapa que a pessoa respondeu como lead (link ou balcão) fica no lead: é
 * isca de venda e não acompanha a matrícula (decisão de 01/12/2026). O aluno
 * faz o Mapa dele pelo app.
 */
export function MapaDoAluno({
  alunoId,
  veSaude,
  nome,
  academia,
  chamada,
}: {
  alunoId: string;
  veSaude: boolean;
  nome?: string;
  /** O cabeçalho do relatório para o aluno; sem, sai "ArkeFit" (a mentoria). */
  academia?: string;
  /** O fecho do relatório com o Método (sem, quem já está no Método). */
  chamada?: ChamadaDoRelatorio;
}) {
  const mapas = useMapasDoAluno(alunoId);
  const ultimo = mapas.data?.[0] ?? null;
  const anterior = mapas.data?.[1] ?? null;
  // A recepção nem pede as respostas (o RLS devolveria vazio).
  const respostas = useRespostasDoMapa(ultimo?.id, veSaude);
  const respostasAnteriores = useRespostasDoMapa(anterior?.id, veSaude);

  if (mapas.isLoading) {
    return (
      <p className="text-sm text-muted-foreground" role="status">
        Carregando...
      </p>
    );
  }
  if (mapas.error) return <ErroAoCarregar oQue="o Mapa do aluno" onTentarDeNovo={() => void mapas.refetch()} />;

  if (!ultimo) {
    return <p className="text-sm text-muted-foreground">Ainda sem Mapa. O aluno faz pelo app (é a Próxima Ação dele).</p>;
  }

  const resumo = (
    <p className="text-sm">
      Mapa feito em {formatarDataBR(ultimo.respondido_em)}
      {ultimo.caminho && !veSaude ? ` · Caminho: ${ultimo.caminho}` : ""}
    </p>
  );
  if (!veSaude) return resumo;
  if (respostas.isLoading) {
    return (
      <p className="text-sm text-muted-foreground" role="status">
        Carregando...
      </p>
    );
  }
  if (respostas.error) return <ErroAoCarregar oQue="as respostas do Mapa" onTentarDeNovo={() => void respostas.refetch()} />;
  return (
    <div className="space-y-2">
      {resumo}
      {respostas.data && (
        <ResultadoMapa
          respostas={respostas.data}
          nome={nome}
          respondidoEm={ultimo.respondido_em}
          tamanho={ultimo.tamanho}
          academia={academia}
          alvoLeitura={{ aluno_id: alunoId }}
          chamada={chamada}
          anterior={anterior && respostasAnteriores.data ? { respostas: respostasAnteriores.data, respondidoEm: anterior.respondido_em, tamanho: anterior.tamanho } : null}
          indiceAnterior={respostasAnteriores.data ? calcularMapa(respostasAnteriores.data).indice : null}
        />
      )}
    </div>
  );
}
