import { useQuery } from "@tanstack/react-query";
import { Printer } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ErroAoCarregar } from "@/components/ErroAoCarregar";
import { DesenhoPostural } from "@/components/postural/DesenhoPostural";
import { GraficoPilares } from "@/components/mapa/GraficoPilares";
import { PERGUNTAS, ROTULO_PILAR } from "@/lib/mapa/conteudo";
import { calcularMapa, type Respostas } from "@/lib/mapa/calculo";
import { RODAPE_LEITURA, ROTULO_VISTA, VISTAS, type Achado, type LeituraVista, type Vista } from "@/lib/leituraPostural";
import { formatarDataBR } from "@/lib/dataBrasilia";
import { LINHA_DO_INDICE, respostasPorBloco } from "@/lib/mapa/guia";
import { O_QUE_TRABALHAR, fechoDoRelatorio, type ChamadaDoRelatorio } from "@/lib/mapa/relatorio";

/** De quem é a Leitura Postural do relatório: do aluno ou do lead do balcão. */
export type AlvoDaLeitura = { aluno_id: string } | { lead_id: string };

/**
 * Só o que o desenho precisa: os pontos e os achados. Nunca a foto, nem a
 * marca de que ela existe (`leituraPostural.guarda` trava: o relatório não lê
 * o bucket das fotos).
 */
const COLUNAS_RELATORIO = "id, feita_em, achados, pontos";

type LeituraDoRelatorio = { feita_em: string; achados: Achado[]; pontos: Partial<Record<Vista, LeituraVista>> };

/** A última Leitura Postural da pessoa, se houver. Quem lê, o RLS decide (quem atende a saúde; no Método, o mentor). */
function useUltimaLeitura(alvo: AlvoDaLeitura | undefined) {
  const [coluna, id] = alvo ? ("aluno_id" in alvo ? ["aluno_id", alvo.aluno_id] : ["lead_id", alvo.lead_id]) : ["", ""];
  return useQuery({
    queryKey: ["relatorio-mapa-leitura", coluna, id],
    enabled: !!alvo,
    queryFn: async (): Promise<LeituraDoRelatorio | null> => {
      const { data, error } = await supabase
        .from("leituras_posturais")
        .select(COLUNAS_RELATORIO)
        .eq(coluna as "aluno_id" | "lead_id", id)
        .order("feita_em", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      if (!data) return null;
      return {
        feita_em: data.feita_em,
        achados: Array.isArray(data.achados) ? (data.achados as unknown as Achado[]) : [],
        pontos: (data.pontos ?? {}) as unknown as LeituraDoRelatorio["pontos"],
      };
    },
  });
}

/** A academia vende o Método? As mesmas condições da cobrança (`metodo_ofertas_academia`). */
function useAcademiaVendeMetodo(chamada: ChamadaDoRelatorio | undefined) {
  const organizationId = chamada?.tipo === "academia" ? chamada.organizationId : "";
  return useQuery({
    queryKey: ["relatorio-mapa-ofertas-metodo", organizationId],
    enabled: !!organizationId,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("metodo_ofertas_academia", { _organization_id: organizationId });
      if (error) throw error;
      return (data ?? []).length > 0;
    },
  });
}

/** O rodapé: triagem, não diagnóstico; resultado não é promessa. */
export const RODAPE_RELATORIO =
  "Este relatório é uma triagem feita a partir das suas respostas, e não um diagnóstico. Não substitui avaliação médica. Ele mostra como você está hoje e não promete resultado: o que muda daqui em diante depende do acompanhamento.";

function SecaoPostura({ leitura }: { leitura: LeituraDoRelatorio }) {
  const vistas = VISTAS.filter((v) => leitura.pontos[v]);
  return (
    <section className="space-y-3" style={{ breakInside: "avoid" }}>
      <h2 className="text-base font-bold">A sua postura</h2>
      <p className="text-xs text-muted-foreground">Leitura postural de {formatarDataBR(leitura.feita_em)}. Registramos só os pontos do corpo, sem guardar fotos.</p>
      {vistas.length > 0 && (
        <div className="grid grid-cols-4 gap-2">
          {vistas.map((v) => (
            <DesenhoPostural key={v} leitura={leitura.pontos[v]!} rotulo={`Desenho da postura ${ROTULO_VISTA[v]}`} />
          ))}
        </div>
      )}
      {leitura.achados.length === 0 ? (
        <p className="text-sm">Nenhum ponto de atenção na sua postura nesta leitura.</p>
      ) : (
        <ul className="list-disc space-y-1 pl-5 text-sm">
          {leitura.achados.map((a) => (
            <li key={a.chave}>{a.textoAluno}</li>
          ))}
        </ul>
      )}
      <p className="text-xs text-muted-foreground">{RODAPE_LEITURA}</p>
    </section>
  );
}

/**
 * O relatório do Mapa para a própria pessoa (decisão de 01/12/2026): o único
 * PDF do Mapa, completo, a isca de venda para o lead e a entrega para o aluno.
 * Mostra onde a pessoa está e o que trabalhar, e fecha com o caminho para chegar
 * lá (o Método ARKE, quando quem oferece o vende). Leva o Índice de Equilíbrio,
 * a Roda, as 3 prioridades, a Primeira Conquista e o caminho, e a postura
 * quando houver Leitura Postural, e no fim as respostas da própria pessoa, por
 * bloco (decisão de 01/12/2026: o relatório é dela e fica completo). Nunca os
 * perfis de atendimento nem os pontos para conversar, que são da equipe. No Mapa curto
 * (Essencial), só o Índice e as prioridades: com poucas perguntas, as faixas
 * por pilar saem extremas. Impresso pelo navegador (`window.print()`), sem
 * serviço externo.
 */
export function RelatorioDoMapa({
  respostas,
  tamanho,
  academia,
  nome,
  respondidoEm,
  alvoLeitura,
  chamada,
  open,
  onOpenChange,
}: {
  respostas: Respostas;
  tamanho?: string;
  academia: string;
  nome?: string;
  respondidoEm?: string;
  alvoLeitura?: AlvoDaLeitura;
  /** O fecho com o caminho: sem, o relatório sai sem convite (quem já está no Método). */
  chamada?: ChamadaDoRelatorio;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const m = calcularMapa(respostas);
  const curto = tamanho === "essencial";
  const conquista = m.conquista != null ? PERGUNTAS.find((q) => q.n === 6)!.opcoes[m.conquista] : null;
  const leitura = useUltimaLeitura(alvoLeitura);
  const blocos = respostasPorBloco(respostas);
  const vende = useAcademiaVendeMetodo(chamada);
  const fecho = chamada && !(chamada.tipo === "academia" && vende.isLoading) ? fechoDoRelatorio(chamada, academia, vende.data === true) : null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader className="no-print">
          <DialogTitle>Relatório para {nome ?? "a pessoa"}</DialogTitle>
        </DialogHeader>
        <article className="print-area print-area--documento space-y-6">
          <header className="space-y-1 border-b-2 border-primary pb-3">
            <p className="text-xs font-semibold uppercase tracking-widest text-primary">{academia} · Mapa ARKE</p>
            <h1 className="text-2xl font-bold">{nome ? `O Mapa de ${nome}` : "O seu Mapa"}</h1>
            {respondidoEm && <p className="text-xs text-muted-foreground">Mapa respondido em {formatarDataBR(respondidoEm)}</p>}
          </header>

          <section className="flex items-center gap-4 rounded-lg border p-4" style={{ breakInside: "avoid" }}>
            <p className="text-5xl font-bold tabular-nums text-primary">{m.indice ?? "—"}</p>
            <div className="space-y-0.5">
              <h2 className="text-base font-bold">Índice de Equilíbrio</h2>
              <p className="text-xs text-muted-foreground">De 0 a 100: quanto mais alto, mais em dia estão os pilares da sua rotina. {LINHA_DO_INDICE}</p>
            </div>
          </section>

          {!curto && <GraficoPilares m={m} />}

          <section className="space-y-2" style={{ breakInside: "avoid" }}>
            <h2 className="text-base font-bold">As suas prioridades</h2>
            {m.prioridades.length === 0 ? (
              <p className="text-sm">Nenhum pilar pede atenção agora. O foco é manter o que já está em dia.</p>
            ) : (
              <ol className="list-decimal space-y-2 pl-5 text-sm">
                {m.prioridades.map((p) => (
                  <li key={p}>
                    <span className="font-semibold">{ROTULO_PILAR[p]}.</span> {O_QUE_TRABALHAR[p]}
                  </li>
                ))}
              </ol>
            )}
            <p className="text-xs text-muted-foreground">É por aqui que o acompanhamento começa.</p>
          </section>

          {!curto && (conquista || m.caminho) && (
            <section className="space-y-2" style={{ breakInside: "avoid" }}>
              <h2 className="text-base font-bold">Por onde começar</h2>
              {conquista && (
                <p className="text-sm">
                  <span className="font-semibold">A sua Primeira Conquista:</span> {conquista}. É a primeira meta, pequena e possível, que vamos
                  buscar juntos.
                </p>
              )}
              {m.caminho && (
                <p className="text-sm">
                  <span className="font-semibold">O seu caminho:</span> {m.caminho}. É a direção do seu treino e da sua rotina daqui para a frente.
                </p>
              )}
            </section>
          )}

          {leitura.error && <ErroAoCarregar oQue="a leitura postural" onTentarDeNovo={() => void leitura.refetch()} />}
          {leitura.isLoading && alvoLeitura && (
            <p className="text-sm text-muted-foreground" role="status">
              Carregando a leitura postural...
            </p>
          )}
          {leitura.data && <SecaoPostura leitura={leitura.data} />}

          {fecho && (
            <section className="space-y-2 rounded-lg border-2 border-primary p-4" style={{ breakInside: "avoid" }}>
              <h2 className="text-base font-bold">{fecho.titulo}</h2>
              <p className="text-sm">{fecho.texto}</p>
              {fecho.itens.length > 0 && (
                <ul className="list-disc space-y-1 pl-5 text-sm">
                  {fecho.itens.map((i) => (
                    <li key={i}>{i}</li>
                  ))}
                </ul>
              )}
              <p className="text-sm font-semibold text-primary">{fecho.convite}</p>
            </section>
          )}

          {blocos.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-base font-bold">As suas respostas</h2>
              {blocos.map((b) => (
                <div key={b.bloco} className="space-y-1" style={{ breakInside: "avoid" }}>
                  <p className="text-xs font-bold uppercase tracking-wide text-primary">{b.bloco}</p>
                  {b.itens.map((i) => (
                    <p key={i.n} className="text-xs">
                      <span className="text-muted-foreground">{i.texto}</span> {i.resposta}
                    </p>
                  ))}
                </div>
              ))}
            </section>
          )}

          <footer className="border-t pt-3">
            <p className="text-xs text-muted-foreground">{RODAPE_RELATORIO}</p>
          </footer>
        </article>
        <DialogFooter className="no-print">
          <Button onClick={() => window.print()}>
            <Printer className="mr-1.5 h-4 w-4" aria-hidden="true" /> Imprimir ou salvar em PDF
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
