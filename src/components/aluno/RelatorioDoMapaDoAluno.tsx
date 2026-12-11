import { useState } from "react";
import { FileText } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { ErroAoCarregar } from "@/components/ErroAoCarregar";
import { RelatorioDoMapa } from "@/components/mapa/RelatorioDoMapa";
import { useMapasDoAluno, useRespostasDoMapa } from "@/components/mapa/consultasMapa";

/**
 * O botão do Relatório do Mapa (PDF) para o aluno do Método, no app. Lê o
 * último Mapa dele (o RLS deixa o aluno ler o próprio Mapa, as respostas, as
 * avaliações físicas e as leituras posturais). O fecho do relatório (a
 * sessão estratégica) é de quem ainda não está no Método, então vai sem
 * `chamada`; o cabeçalho é o da mentoria, a ArkeFit. Sem Mapa respondido, não
 * mostra nada.
 */
export function RelatorioDoMapaDoAluno({ alunoId }: { alunoId: string }) {
  const { profile } = useAuth();
  const mapas = useMapasDoAluno(alunoId);
  const ultimo = mapas.data?.[0] ?? null;
  const respostas = useRespostasDoMapa(ultimo?.id);
  const anterior = mapas.data?.[1] ?? null;
  const respostasAnteriores = useRespostasDoMapa(anterior?.id);
  const [aberto, setAberto] = useState(false);

  if (mapas.error || respostas.error) {
    return <ErroAoCarregar oQue="o relatório do seu Mapa" onTentarDeNovo={() => void (mapas.error ? mapas.refetch() : respostas.refetch())} />;
  }
  if (!ultimo || !respostas.data) return null;

  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setAberto(true)}>
        <FileText className="mr-1.5 h-4 w-4" aria-hidden="true" /> Relatório do Mapa (PDF)
      </Button>
      {aberto && (
        <RelatorioDoMapa
          respostas={respostas.data}
          tamanho={ultimo.tamanho}
          academia="ArkeFit"
          nome={profile?.full_name ?? undefined}
          respondidoEm={ultimo.respondido_em}
          alvoLeitura={{ aluno_id: alunoId }}
          anterior={anterior && respostasAnteriores.data ? { respostas: respostasAnteriores.data, respondidoEm: anterior.respondido_em, tamanho: anterior.tamanho } : null}
          open={aberto}
          onOpenChange={setAberto}
        />
      )}
    </>
  );
}
