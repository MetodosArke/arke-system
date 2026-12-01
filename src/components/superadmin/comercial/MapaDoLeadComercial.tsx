import { ErroAoCarregar } from "@/components/ErroAoCarregar";
import { ResultadoMapa } from "@/components/mapa/ResultadoMapa";
import { useMapaDoLeadComercial, useRespostasDoMapa } from "@/components/mapa/consultasMapa";
import { formatarDataBR } from "@/lib/dataBrasilia";

/** O Mapa ARKE da pessoa física que respondeu pelo link do Método direto. */
export function MapaDoLeadComercial({ leadId, nome }: { leadId: string; nome?: string }) {
  const mapa = useMapaDoLeadComercial(leadId);
  const respostas = useRespostasDoMapa(mapa.data?.id);
  if (mapa.isLoading || respostas.isLoading) {
    return (
      <p className="text-sm text-muted-foreground" role="status">
        Carregando...
      </p>
    );
  }
  if (mapa.error) return <ErroAoCarregar oQue="o Mapa ARKE" onTentarDeNovo={() => void mapa.refetch()} />;
  if (!mapa.data) return <p className="text-sm text-muted-foreground">Sem Mapa ARKE.</p>;
  if (respostas.error) return <ErroAoCarregar oQue="as respostas do Mapa" onTentarDeNovo={() => void respostas.refetch()} />;
  return (
    <div className="space-y-2">
      <p className="text-sm">Mapa feito em {formatarDataBR(mapa.data.respondido_em)}</p>
      {respostas.data && <ResultadoMapa respostas={respostas.data} nome={nome} respondidoEm={mapa.data.respondido_em} tamanho={mapa.data.tamanho} alvoLeitura={{ lead_comercial_id: leadId }} chamada={{ tipo: "direto" }} />}
    </div>
  );
}
