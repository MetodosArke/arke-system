import { PolarAngleAxis, PolarGrid, PolarRadiusAxis, Radar, RadarChart } from "recharts";
import type { ResultadoMapa as Resultado } from "@/lib/mapa/calculo";
import { LEGENDA_EQUILIBRIO, NOME_GRAFICO_MAPA, SEM_RESPOSTA, dadosDaRoda } from "@/lib/mapa/guia";

type PropsDoRotulo = { x: number; y: number; textAnchor: "start" | "middle" | "end" | "inherit"; payload: { value: string } };

/**
 * A Roda do Equilíbrio dos 8 Pilares, na escala do equilíbrio (0 a 100, mais
 * alto é mais em dia; a borda é o "em dia"). O pilar sem resposta não é zero:
 * fica fora da área preenchida (o polígono liga os vizinhos), sem ponto, e o
 * rótulo diz "sem resposta". Tamanho fixo: sai igual na impressão. Usado no
 * resultado da equipe e no relatório para a pessoa.
 */
export function GraficoPilares({ m, semTitulo }: { m: Resultado; semTitulo?: boolean }) {
  const dados = dadosDaRoda(m);
  const semResposta = new Set(dados.filter((d) => d.equilibrio == null).map((d) => d.pilar));
  const Rotulo = ({ x, y, textAnchor, payload }: PropsDoRotulo) => (
    <text x={x} y={y} textAnchor={textAnchor} fontSize={11} fill="hsl(var(--foreground))">
      <tspan x={x} dy={semResposta.has(payload.value) ? -4 : 4}>
        {payload.value}
      </tspan>
      {semResposta.has(payload.value) && (
        <tspan x={x} dy={13} fontSize={10} fontStyle="italic" fill="hsl(var(--muted-foreground))">
          {SEM_RESPOSTA}
        </tspan>
      )}
    </text>
  );
  return (
    <figure className="space-y-1">
      {!semTitulo && <figcaption className="text-sm font-semibold">{NOME_GRAFICO_MAPA}</figcaption>}
      <div className="[&_svg]:h-auto [&_svg]:max-w-full" role="img" aria-label={`${NOME_GRAFICO_MAPA}: ${dados.map((d) => `${d.pilar} ${d.equilibrio ?? SEM_RESPOSTA}`).join(", ")}`}>
        <RadarChart width={400} height={280} data={dados} outerRadius={90} className="mx-auto max-w-full">
          <PolarGrid stroke="hsl(var(--border))" />
          <PolarAngleAxis dataKey="pilar" tick={(p: PropsDoRotulo) => <Rotulo {...p} />} />
          <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} />
          <Radar
            dataKey="equilibrio"
            connectNulls
            stroke="hsl(var(--primary))"
            fill="hsl(var(--primary))"
            fillOpacity={0.3}
            isAnimationActive={false}
            dot={(p: { cx: number; cy: number; index: number; payload: { value: number | null } }) =>
              p.payload.value == null ? <g key={p.index} /> : <circle key={p.index} cx={p.cx} cy={p.cy} r={3} fill="hsl(var(--primary))" />
            }
          />
        </RadarChart>
      </div>
      <p className="text-xs text-muted-foreground">{LEGENDA_EQUILIBRIO} Perto da borda, mais em dia; o pilar sem resposta não entra no desenho.</p>
    </figure>
  );
}
