import { PolarAngleAxis, PolarGrid, PolarRadiusAxis, Radar, RadarChart } from "recharts";
import { PILARES } from "@/lib/mapa/conteudo";
import type { ResultadoMapa as Resultado } from "@/lib/mapa/calculo";
import { NOME_GRAFICO_MAPA, ROTULO_CURTO_PILAR } from "@/lib/mapa/guia";

/**
 * O gráfico de círculo dos 8 Pilares. O pilar mede atenção (quanto maior,
 * mais pede cuidado); o gráfico mostra o contrário, o equilíbrio (100 menos o
 * valor), para a borda ser o "em dia". Tamanho fixo: sai igual na impressão.
 * Usado no resultado da equipe, no guia e no relatório para a pessoa.
 */
export function GraficoPilares({ m }: { m: Resultado }) {
  const dados = PILARES.map((p) => ({
    pilar: ROTULO_CURTO_PILAR[p],
    equilibrio: m.pilares[p].valor == null ? 0 : 100 - m.pilares[p].valor!,
  }));
  return (
    <figure className="space-y-1">
      <figcaption className="text-sm font-semibold">{NOME_GRAFICO_MAPA}</figcaption>
      <div role="img" aria-label={`${NOME_GRAFICO_MAPA}: ${dados.map((d) => `${d.pilar} ${d.equilibrio}`).join(", ")}`}>
        <RadarChart width={320} height={260} data={dados} outerRadius={90} className="mx-auto max-w-full">
          <PolarGrid stroke="hsl(var(--border))" />
          <PolarAngleAxis dataKey="pilar" tick={{ fontSize: 11, fill: "hsl(var(--foreground))" }} />
          <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} />
          <Radar dataKey="equilibrio" stroke="hsl(var(--primary))" fill="hsl(var(--primary))" fillOpacity={0.3} isAnimationActive={false} />
        </RadarChart>
      </div>
      <p className="text-xs text-muted-foreground">Quanto mais perto da borda, mais em dia o pilar. Pilar sem resposta fica no centro.</p>
    </figure>
  );
}
