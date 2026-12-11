import { useState } from "react";
import { FileText } from "lucide-react";
import { PERGUNTAS, PILARES, ROTULO_PILAR, TEXTO_PERFIL } from "@/lib/mapa/conteudo";
import { ROTULO_FAIXA, calcularMapa, type Faixa, type Respostas } from "@/lib/mapa/calculo";
import { GraficoPilares } from "@/components/mapa/GraficoPilares";
import { FAIXAS_DO_EQUILIBRIO, LINHA_DO_INDICE, SEM_RESPOSTA, equilibrioDoPilar } from "@/lib/mapa/guia";
import { RelatorioDoMapa, type AlvoDaLeitura } from "@/components/mapa/RelatorioDoMapa";
import type { MapaAnterior } from "@/lib/mapa/evolucao";
import type { ChamadaDoRelatorio } from "@/lib/mapa/relatorio";
import { Button } from "@/components/ui/button";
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

/** O resultado inteiro: o mesmo na ficha e no guia impresso. */
function CorpoDoResultado({ respostas, indiceAnterior }: { respostas: Respostas; indiceAnterior?: number | null }) {
  const m = calcularMapa(respostas);
  const conquista = m.conquista != null ? PERGUNTAS.find((q) => q.n === 6)!.opcoes[m.conquista] : null;
  const assuntos = [...opcoesDe(38, respostas), ...opcoesDe(39, respostas), ...opcoesDe(40, respostas)];
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <p className="text-sm">
          Índice de Equilíbrio: <span className="text-lg font-semibold">{m.indice ?? SEM_RESPOSTA}</span>
          {indiceAnterior != null && m.indice != null && (
            <span className="ml-2 text-xs text-muted-foreground">(antes: {indiceAnterior})</span>
          )}
        </p>
        {m.caminho && <p className="text-sm">Caminho: {m.caminho}</p>}
        {conquista && <p className="text-sm">Primeira Conquista: {conquista}</p>}
      </div>
      <p className="text-xs text-muted-foreground">{LINHA_DO_INDICE}</p>
      <GraficoPilares m={m} />
      <ul className="space-y-1.5">
        {PILARES.map((p) => {
          const { valor, faixa } = m.pilares[p];
          const equilibrio = equilibrioDoPilar(valor);
          return (
            <li key={p} className="text-xs">
              <div className="flex justify-between">
                <span>{ROTULO_PILAR[p]}</span>
                <span className="text-muted-foreground">{faixa ? `${ROTULO_FAIXA[faixa]} (${equilibrio})` : SEM_RESPOSTA}</span>
              </div>
              <div className="h-1.5 rounded-full bg-muted" aria-hidden="true">
                {faixa && <div className={cn("h-1.5 rounded-full", COR_FAIXA[faixa])} style={{ width: `${Math.max(equilibrio ?? 0, 3)}%` }} />}
              </div>
            </li>
          );
        })}
      </ul>
      <p className="text-xs text-muted-foreground">Equilíbrio por pilar, de 0 a 100, mais alto é mais em dia: {FAIXAS_DO_EQUILIBRIO}</p>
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
 * O resultado do Mapa para a equipe que atende a saúde: o Índice de
 * Equilíbrio, o gráfico e os 8 Pilares com a faixa, as prioridades, os perfis
 * com o texto, os pontos para conversar, o caminho, a Primeira Conquista e os
 * assuntos (38 a 40), com o botão do relatório para a própria pessoa (o único
 * PDF do Mapa; os perfis e os pontos para conversar ficam só aqui, na tela).
 * Calculado na leitura, pela regra pura.
 */
export function ResultadoMapa({
  respostas,
  indiceAnterior,
  nome,
  respondidoEm,
  tamanho,
  academia = "ArkeFit",
  alvoLeitura,
  chamada,
  anterior,
}: {
  respostas: Respostas;
  indiceAnterior?: number | null;
  nome?: string;
  respondidoEm?: string;
  /** O tamanho do Mapa: o Essencial sai no relatório só com o Índice e as prioridades. */
  tamanho?: string;
  /** O nome no cabeçalho do relatório: a academia, ou a ArkeFit (lead comercial e mentoria). */
  academia?: string;
  /** De quem buscar a última Leitura Postural para o relatório (sem, o relatório sai sem postura). */
  alvoLeitura?: AlvoDaLeitura;
  /** O fecho do relatório: o Método pela academia, o direto da ArkeFit, ou nenhum (quem já está no Método). */
  chamada?: ChamadaDoRelatorio;
  /** O Mapa anterior, para a página de evolução do relatório. */
  anterior?: MapaAnterior | null;
}) {
  const [relatorioAberto, setRelatorioAberto] = useState(false);
  return (
    <div className="space-y-3">
      <CorpoDoResultado respostas={respostas} indiceAnterior={indiceAnterior} />
      <Button variant="outline" size="sm" onClick={() => setRelatorioAberto(true)}>
        <FileText className="mr-1.5 h-4 w-4" aria-hidden="true" /> Relatório do Mapa (PDF)
      </Button>
      {relatorioAberto && (
        <RelatorioDoMapa
          respostas={respostas}
          tamanho={tamanho}
          academia={academia}
          nome={nome}
          respondidoEm={respondidoEm}
          alvoLeitura={alvoLeitura}
          chamada={chamada}
          anterior={anterior}
          open={relatorioAberto}
          onOpenChange={setRelatorioAberto}
        />
      )}
    </div>
  );
}
