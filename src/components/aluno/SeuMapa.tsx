import { Link } from "react-router-dom";
import { Compass } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ErroAoCarregar } from "@/components/ErroAoCarregar";
import { RelatorioDoMapaDoAluno } from "@/components/aluno/RelatorioDoMapaDoAluno";
import { LeituraPosturalDoAluno } from "@/components/aluno/LeituraPosturalDoAluno";
import { HabitosDoMapa } from "@/components/aluno/HabitosDoMapa";
import { useAuth } from "@/contexts/AuthContext";
import { temRelatorioDoMapaNoApp } from "@/lib/planoAluno";
import { useMapasDoAluno, useRespostasDoMapa } from "@/components/mapa/consultasMapa";
import { PERGUNTAS, ROTULO_PILAR } from "@/lib/mapa/conteudo";
import { calcularMapa, mapaParaOAluno } from "@/lib/mapa/calculo";
import { formatarDataBR } from "@/lib/dataBrasilia";

/**
 * "Seu Mapa", em Evolução: os pilares fortes e os para fortalecer, sem número
 * de gravidade, e o sinal que o aluno escolheu notar primeiro. No Método, soma
 * o Relatório do Mapa (PDF) e a leitura postural no celular, para quem pulou
 * no acolhimento. O Free fica como está.
 */
export default function SeuMapa({ alunoId }: { alunoId: string }) {
  const mapas = useMapasDoAluno(alunoId);
  const ultimo = mapas.data?.[0] ?? null;
  const respostas = useRespostasDoMapa(ultimo?.id);
  const { planoAluno, organization } = useAuth();
  const noMetodo = temRelatorioDoMapaNoApp(planoAluno);

  if (mapas.isLoading || (ultimo && respostas.isLoading)) return null;
  if (mapas.error || respostas.error) {
    return <ErroAoCarregar oQue="o seu Mapa" onTentarDeNovo={() => void (mapas.error ? mapas.refetch() : respostas.refetch())} />;
  }

  const conteudo = (() => {
    if (!ultimo || !respostas.data) {
      return (
        <p className="text-sm text-muted-foreground">
          Você ainda não fez o seu Mapa ARKE.{" "}
          <Link to="/app/mapa" className="text-primary underline underline-offset-2">
            Fazer agora
          </Link>
        </p>
      );
    }
    const resultado = calcularMapa(respostas.data);
    const { fortes, fortalecer } = mapaParaOAluno(resultado);
    const sinal = resultado.conquista != null ? PERGUNTAS.find((q) => q.n === 6)!.opcoes[resultado.conquista] : null;
    return (
      <div className="space-y-2 text-sm">
        {fortes.length > 0 && <p>Seus pontos fortes: {fortes.map((p) => ROTULO_PILAR[p]).join(", ")}.</p>}
        {fortalecer.length > 0 && <p>Para fortalecer: {fortalecer.map((p) => ROTULO_PILAR[p]).join(", ")}.</p>}
        {sinal && <p>O sinal que você quer notar primeiro: {sinal.toLowerCase()}.</p>}
        {organization && <HabitosDoMapa alunoId={alunoId} organizationId={organization.id} prioridades={fortalecer} />}
        <p className="text-xs text-muted-foreground">Mapa de {formatarDataBR(ultimo.respondido_em)}. A equipe usa as suas respostas para montar o acompanhamento.</p>
        {noMetodo && (
          <div className="space-y-3 border-t pt-3">
            <RelatorioDoMapaDoAluno alunoId={alunoId} />
            <LeituraPosturalDoAluno />
          </div>
        )}
      </div>
    );
  })();

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-base">
          <Compass className="h-4 w-4 text-primary" aria-hidden="true" /> Seu Mapa
        </CardTitle>
      </CardHeader>
      <CardContent>{conteudo}</CardContent>
    </Card>
  );
}
