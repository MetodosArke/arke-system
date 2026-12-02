import { CheckCircle2 } from "lucide-react";
import { GraficoPilares } from "@/components/mapa/GraficoPilares";
import { DesenhoPostural } from "@/components/postural/DesenhoPostural";
import { calcularMapa, type Respostas } from "@/lib/mapa/calculo";
import { LINHA_DO_INDICE, SEM_RESPOSTA } from "@/lib/mapa/guia";
import { EstimativaParaAPessoa } from "@/components/mapa/EstimativaParaAPessoa";
import { AVISO_AUTOLEITURA, type LeituraDoMapa } from "@/lib/mapa/autoleitura";
import { ROTULO_VISTA, VISTAS } from "@/lib/leituraPostural";

/**
 * A prévia na hora, no Mapa público (01/12/2026): o Índice de Equilíbrio, a
 * Roda e, com a autoleitura, o desenho dos pontos e os achados na linguagem
 * da pessoa. Calculada neste aparelho, das respostas que ela acabou de dar:
 * a página pública não lê nada do banco. Sem PDF: o relatório completo fica
 * com a equipe, para a conversa de retorno.
 */
export default function PreviaDoMapa({
  respostas,
  quem,
  leitura,
  estimativaVisivel = false,
}: {
  respostas: Respostas;
  quem: string;
  leitura: LeituraDoMapa | null;
  /** O interruptor da estimativa do corpo por foto, como a edge function respondeu ao enviar a leitura. */
  estimativaVisivel?: boolean;
}) {
  const m = calcularMapa(respostas);
  return (
    <div className="space-y-5">
      <p className="flex items-start gap-2 text-sm">
        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden="true" /> Obrigado! Aqui está uma prévia do seu Mapa.
      </p>
      <section className="space-y-2" aria-labelledby="previa-indice">
        <h2 id="previa-indice" className="text-sm font-semibold">
          Índice de Equilíbrio: <span className="text-2xl">{m.indice ?? SEM_RESPOSTA}</span>
        </h2>
        <p className="text-xs text-muted-foreground">{LINHA_DO_INDICE}</p>
        <div className="min-w-0 overflow-hidden [&_.recharts-wrapper]:!h-auto [&_.recharts-wrapper]:max-w-full">
          <GraficoPilares m={m} />
        </div>
      </section>
      {leitura && (
        <section className="space-y-2" aria-labelledby="previa-postura">
          <h2 id="previa-postura" className="text-sm font-semibold">
            A sua postura
          </h2>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {VISTAS.map((v) => (
              <DesenhoPostural key={v} leitura={leitura.pontos[v]} rotulo={`Os pontos do seu corpo ${ROTULO_VISTA[v]}`} />
            ))}
          </div>
          {leitura.achados.length === 0 ? (
            <p className="text-sm">Nenhuma medida ficou fora do esperado.</p>
          ) : (
            <ul className="list-disc space-y-1 pl-5 text-sm">
              {[...new Set(leitura.achados.map((a) => a.textoAluno))].map((texto) => (
                <li key={texto}>{texto}</li>
              ))}
            </ul>
          )}
          <p className="text-xs text-muted-foreground">{AVISO_AUTOLEITURA}</p>
        </section>
      )}
      {leitura && estimativaVisivel && <EstimativaParaAPessoa silhueta={leitura.silhueta} />}
      <p className="text-sm">
        O seu relatório completo, com as prioridades e o plano, chega pela equipe da {quem} na conversa de retorno.
      </p>
    </div>
  );
}
