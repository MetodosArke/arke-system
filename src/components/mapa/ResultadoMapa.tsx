import { useState } from "react";
import { PolarAngleAxis, PolarGrid, PolarRadiusAxis, Radar, RadarChart } from "recharts";
import { FileDown, Printer } from "lucide-react";
import { PERGUNTAS, PILARES, ROTULO_PILAR, TEXTO_PERFIL } from "@/lib/mapa/conteudo";
import { ROTULO_FAIXA, calcularMapa, type Faixa, type Respostas, type ResultadoMapa as Resultado } from "@/lib/mapa/calculo";
import { NOME_GRAFICO_MAPA, ROTULO_CURTO_PILAR, respostasPorBloco } from "@/lib/mapa/guia";
import { formatarDataBR } from "@/lib/dataBrasilia";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

const COR_FAIXA: Record<Faixa, string> = {
  em_dia: "bg-success",
  atencao: "bg-primary",
  prioridade: "bg-warning",
  cuidado: "bg-destructive",
};

const opcoesDe = (n: number, r: Respostas) => {
  const v = r[String(n)];
  const p = PERGUNTAS.find((q) => q.n === n)!;
  return Array.isArray(v) ? v.map((i) => p.opcoes[i]).filter(Boolean) : [];
};

/**
 * O gráfico de círculo dos 8 Pilares. O pilar mede atenção (quanto maior,
 * mais pede cuidado); o gráfico mostra o contrário, o equilíbrio (100 menos o
 * valor), para a borda ser o "em dia". Tamanho fixo: sai igual na impressão.
 */
function GraficoPilares({ m }: { m: Resultado }) {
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

/** O resultado inteiro: o mesmo na ficha e no guia impresso. */
function CorpoDoResultado({ respostas, indiceAnterior }: { respostas: Respostas; indiceAnterior?: number | null }) {
  const m = calcularMapa(respostas);
  const conquista = m.conquista != null ? PERGUNTAS.find((q) => q.n === 6)!.opcoes[m.conquista] : null;
  const assuntos = [...opcoesDe(38, respostas), ...opcoesDe(39, respostas), ...opcoesDe(40, respostas)];
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <p className="text-sm">
          Índice de Equilíbrio: <span className="text-lg font-semibold">{m.indice ?? "sem dado"}</span>
          {indiceAnterior != null && m.indice != null && (
            <span className="ml-2 text-xs text-muted-foreground">(antes: {indiceAnterior})</span>
          )}
        </p>
        {m.caminho && <p className="text-sm">Caminho: {m.caminho}</p>}
        {conquista && <p className="text-sm">Primeira Conquista: {conquista}</p>}
      </div>
      <GraficoPilares m={m} />
      <ul className="space-y-1.5">
        {PILARES.map((p) => {
          const { valor, faixa } = m.pilares[p];
          return (
            <li key={p} className="text-xs">
              <div className="flex justify-between">
                <span>{ROTULO_PILAR[p]}</span>
                <span className="text-muted-foreground">{faixa ? `${ROTULO_FAIXA[faixa]} (${valor})` : "sem dado"}</span>
              </div>
              <div className="h-1.5 rounded-full bg-muted" aria-hidden="true">
                {faixa && <div className={cn("h-1.5 rounded-full", COR_FAIXA[faixa])} style={{ width: `${Math.max(valor ?? 0, 3)}%` }} />}
              </div>
            </li>
          );
        })}
      </ul>
      {m.prioridades.length > 0 && (
        <p className="text-sm">Prioridades: {m.prioridades.map((p) => ROTULO_PILAR[p]).join(", ")}</p>
      )}
      {m.perfis.map((p) => {
        const t = TEXTO_PERFIL[p];
        return (
          <div key={p} className="space-y-0.5 rounded-md border p-2 text-xs" style={{ breakInside: "avoid" }}>
            <p className="text-sm font-semibold">Perfil {t.nome}</p>
            <p>{t.quem}</p>
            <p>
              <span className="font-medium">Como acolher:</span> {t.acolher}
            </p>
            <p>
              <span className="font-medium">O que evitar:</span> {t.evitar}
            </p>
            <p>
              <span className="font-medium">Primeiras semanas:</span> {t.ritmo}
            </p>
          </div>
        );
      })}
      {m.pontos.length > 0 && (
        <div className="space-y-1">
          <p className="text-xs font-semibold text-muted-foreground">Pontos para conversar</p>
          {m.pontos.map((t) => (
            <p key={t} className="text-xs">
              {t}
            </p>
          ))}
        </div>
      )}
      {assuntos.length > 0 && <p className="text-xs text-muted-foreground">Assuntos para puxar conversa: {assuntos.join(", ")}</p>}
    </div>
  );
}

/**
 * O guia de atendimento: o resultado inteiro mais as respostas por bloco, para
 * imprimir ou salvar em PDF pelo navegador (`window.print()`, a mesma área
 * imprimível do treino e da Central). Gerado no aparelho; nada sai para
 * serviço externo.
 */
function GuiaDoMapa({
  respostas,
  indiceAnterior,
  nome,
  respondidoEm,
  open,
  onOpenChange,
}: {
  respostas: Respostas;
  indiceAnterior?: number | null;
  nome?: string;
  respondidoEm?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const blocos = respostasPorBloco(respostas);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader className="no-print">
          <DialogTitle>Guia de atendimento{nome ? ` — ${nome}` : ""}</DialogTitle>
        </DialogHeader>
        <div className="print-area print-area--documento space-y-5">
          <div className="border-b pb-2">
            <p className="text-xs text-muted-foreground">ArkeFit · Mapa ARKE · uso interno da equipe (contém dados de saúde)</p>
            <p className="text-lg font-bold">Guia de atendimento{nome ? `: ${nome}` : ""}</p>
            {respondidoEm && <p className="text-xs text-muted-foreground">Mapa feito em {formatarDataBR(respondidoEm)}</p>}
          </div>
          <CorpoDoResultado respostas={respostas} indiceAnterior={indiceAnterior} />
          {blocos.length > 0 && (
            <div className="space-y-3">
              <p className="text-sm font-semibold">As respostas, por bloco</p>
              {blocos.map((b) => (
                <div key={b.bloco} className="space-y-1" style={{ breakInside: "avoid" }}>
                  <p className="text-xs font-bold uppercase tracking-wide">{b.bloco}</p>
                  {b.itens.map((i) => (
                    <p key={i.n} className="text-xs">
                      <span className="text-muted-foreground">{i.texto}</span> {i.resposta}
                    </p>
                  ))}
                </div>
              ))}
            </div>
          )}
        </div>
        <DialogFooter className="no-print">
          <Button onClick={() => window.print()}>
            <Printer className="mr-1.5 h-4 w-4" /> Imprimir ou salvar em PDF
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/**
 * O resultado do Mapa para a equipe que atende a saúde: o Índice de
 * Equilíbrio, o gráfico e os 8 Pilares com a faixa, as prioridades, os perfis
 * com o texto, os pontos para conversar, o caminho, a Primeira Conquista e os
 * assuntos (38 a 40), com o botão do guia. Calculado na leitura, pela regra pura.
 */
export function ResultadoMapa({
  respostas,
  indiceAnterior,
  nome,
  respondidoEm,
}: {
  respostas: Respostas;
  indiceAnterior?: number | null;
  nome?: string;
  respondidoEm?: string;
}) {
  const [guiaAberto, setGuiaAberto] = useState(false);
  return (
    <div className="space-y-3">
      <CorpoDoResultado respostas={respostas} indiceAnterior={indiceAnterior} />
      <Button variant="outline" size="sm" onClick={() => setGuiaAberto(true)}>
        <FileDown className="mr-1.5 h-4 w-4" /> Exportar guia (PDF)
      </Button>
      {guiaAberto && (
        <GuiaDoMapa
          respostas={respostas}
          indiceAnterior={indiceAnterior}
          nome={nome}
          respondidoEm={respondidoEm}
          open={guiaAberto}
          onOpenChange={setGuiaAberto}
        />
      )}
    </div>
  );
}
