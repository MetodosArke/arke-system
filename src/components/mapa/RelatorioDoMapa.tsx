import { useQuery } from "@tanstack/react-query";
import { Printer } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ErroAoCarregar } from "@/components/ErroAoCarregar";
import { DesenhoPostural } from "@/components/postural/DesenhoPostural";
import { GraficoPilares } from "@/components/mapa/GraficoPilares";
import { EstimativaParaAPessoa } from "@/components/mapa/EstimativaParaAPessoa";
import { useEstimativaVisivel } from "@/hooks/useEstimativaVisivel";
import { PERGUNTAS, ROTULO_PILAR, VERSAO_MAPA } from "@/lib/mapa/conteudo";
import { calcularMapa, type Respostas } from "@/lib/mapa/calculo";
import { RODAPE_LEITURA, ROTULO_VISTA, VISTAS, type Achado, type LeituraVista, type Vista } from "@/lib/leituraPostural";
import { formatarDataBR, hojeBrasilia } from "@/lib/dataBrasilia";
import { decimal } from "@/lib/numeros";
import { compararMapas, type MapaAnterior } from "@/lib/mapa/evolucao";
import { LINHA_DO_INDICE, equilibrioDoPilar, respostasPorBloco } from "@/lib/mapa/guia";
import {
  O_QUE_TRABALHAR,
  POR_QUE_IMPORTA,
  fechoDoRelatorio,
  fraseDaCapa,
  medidasDoRelatorio,
  planoDeEvolucao,
  type ChamadaDoRelatorio,
  type MedidaDaAvaliacao,
} from "@/lib/mapa/relatorio";

/** De quem é a Leitura Postural do relatório: do aluno ou do lead do balcão. */
export type AlvoDaLeitura = { aluno_id: string } | { lead_id: string } | { lead_comercial_id: string };
type ColunaDoAlvo = "aluno_id" | "lead_id" | "lead_comercial_id";

/**
 * Só o que o desenho precisa: os pontos e os achados. Nunca a foto, nem a
 * marca de que ela existe (`leituraPostural.guarda` trava: o relatório não lê
 * o bucket das fotos).
 */
const COLUNAS_RELATORIO = "id, feita_em, achados, pontos, silhueta";

type LeituraDoRelatorio = { feita_em: string; achados: Achado[]; pontos: Partial<Record<Vista, LeituraVista>>; silhueta: unknown };

/** A última Leitura Postural da pessoa, se houver. Quem lê, o RLS decide (quem atende a saúde; no Método, o mentor). */
function useUltimaLeitura(alvo: AlvoDaLeitura | undefined) {
  // A leitura feita pela própria pessoa no link do Mapa (01/12/2026) entra aqui do mesmo jeito: é a última do lead.
  const [coluna, id] = (alvo ? Object.entries(alvo)[0] : ["", ""]) as [ColunaDoAlvo, string];
  return useQuery({
    queryKey: ["relatorio-mapa-leitura", coluna, id],
    enabled: !!alvo,
    queryFn: async (): Promise<LeituraDoRelatorio | null> => {
      const { data, error } = await supabase
        .from("leituras_posturais")
        .select(COLUNAS_RELATORIO)
        .eq(coluna, id)
        .order("feita_em", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      if (!data) return null;
      return {
        feita_em: data.feita_em,
        achados: Array.isArray(data.achados) ? (data.achados as unknown as Achado[]) : [],
        pontos: (data.pontos ?? {}) as unknown as LeituraDoRelatorio["pontos"],
        silhueta: data.silhueta,
      };
    },
  });
}

/**
 * As duas últimas avaliações físicas do aluno (o lead não tem). Quem lê, o RLS
 * de quem pede decide; sem avaliação, a seção não aparece.
 */
function useMedidas(alvo: AlvoDaLeitura | undefined) {
  const alunoId = alvo && "aluno_id" in alvo ? alvo.aluno_id : "";
  return useQuery({
    queryKey: ["relatorio-mapa-medidas", alunoId],
    enabled: !!alunoId,
    queryFn: async (): Promise<MedidaDaAvaliacao[]> => {
      const { data, error } = await supabase
        .from("avaliacoes_fisicas")
        .select("data_avaliacao, peso_kg, perim_cintura")
        .eq("aluno_id", alunoId)
        .order("data_avaliacao", { ascending: false })
        .limit(2);
      if (error) throw error;
      return data ?? [];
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

/**
 * O rodapé de toda página impressa (a data de emissão, a versão do cálculo e
 * a triagem), nas margens da folha (`@page`). Vive no próprio relatório, então
 * só vale enquanto ele está aberto. O topo vazio é de propósito: sem ele, o
 * navegador escreve ali a data e o título da aba. A capa é a primeira página,
 * sem margem nem rodapé.
 */
function estiloDoRodape() {
  const texto = `Mapa ARKE · emitido em ${formatarDataBR(hojeBrasilia())} · cálculo versão ${VERSAO_MAPA} · triagem a partir das respostas, não diagnóstico`;
  const fonte = "font-family: Montserrat, sans-serif; font-size: 7.5pt; color: #5c5a55;";
  return `@media print { @page { margin: 14mm 14mm 18mm; @top-left { content: ""; } @top-center { content: ""; } @top-right { content: ""; } @bottom-left { content: ${JSON.stringify(texto)}; ${fonte} } @bottom-right { content: counter(page) " de " counter(pages); ${fonte} } } @page :first { margin: 0; @bottom-left { content: none; } @bottom-right { content: none; } } }`;
}

const diferencaEscrita = (d: number, unidade: string) => (d === 0 ? "sem diferença" : `${d > 0 ? "+" : "−"}${decimal(Math.abs(d))} ${unidade}`);

function SecaoMedidas({ medidas }: { medidas: NonNullable<ReturnType<typeof medidasDoRelatorio>> }) {
  return (
    <section className="space-y-3" style={{ breakInside: "avoid" }}>
      <h2 className="text-2xl">Suas medidas</h2>
      <p className="text-sm text-muted-foreground">
        Da avaliação física de {formatarDataBR(medidas.data)}. Servem para acompanhar a sua evolução ao longo do tempo, junto com as conversas do plano;
        não são meta nem diagnóstico.
      </p>
      <div className="grid grid-cols-2 gap-3">
        {medidas.cartoes.map((c) => (
          <div key={c.rotulo} className="rounded-lg border bg-card p-4">
            <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">{c.rotulo}</p>
            <p className="text-3xl font-bold tabular-nums">
              {decimal(c.valor)} <span className="text-base font-medium">{c.unidade}</span>
            </p>
            {c.diferenca != null && medidas.dataAnterior && (
              <p className="text-xs text-muted-foreground">
                {diferencaEscrita(c.diferenca, c.unidade)} desde {formatarDataBR(medidas.dataAnterior)}
              </p>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}

function SecaoPostura({ leitura }: { leitura: LeituraDoRelatorio }) {
  const vistas = VISTAS.filter((v) => leitura.pontos[v]);
  return (
    <section className="space-y-3" style={{ breakInside: "avoid" }}>
      <h2 className="text-2xl">Sua postura</h2>
      <p className="text-sm text-muted-foreground">Leitura postural de {formatarDataBR(leitura.feita_em)}. Registramos só os pontos do corpo, sem guardar fotos.</p>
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

/** A página "Sua evolução", a partir do 2º Mapa: o Índice antes e agora, os pilares, os ganhos e o que ainda pede cuidado. */
function SecaoEvolucao({ anterior, respostas, respondidoEm, curto }: { anterior: MapaAnterior; respostas: Respostas; respondidoEm?: string; curto: boolean }) {
  const e = compararMapas(anterior.respostas, respostas);
  const semNumero = curto || anterior.tamanho === "essencial";
  const diferenca = e.indiceAntes != null && e.indiceAgora != null ? e.indiceAgora - e.indiceAntes : null;
  return (
    <section className="relatorio-pagina space-y-5">
      <header className="space-y-1">
        <h2 className="text-2xl">Sua evolução</h2>
        <p className="text-sm text-muted-foreground">
          Do Mapa de {formatarDataBR(anterior.respondidoEm)}
          {respondidoEm ? ` ao Mapa de ${formatarDataBR(respondidoEm)}` : ""}.
        </p>
      </header>
      <div className="flex flex-wrap items-center gap-6">
        <p className="text-center">
          <span className="block text-xs text-muted-foreground">Antes</span>
          <span className="text-5xl font-bold tabular-nums">{e.indiceAntes ?? "—"}</span>
        </p>
        <span className="text-2xl text-muted-foreground" aria-hidden="true">
          →
        </span>
        <p className="text-center">
          <span className="block text-xs text-muted-foreground">Agora</span>
          <span className="text-5xl font-bold tabular-nums text-primary">{e.indiceAgora ?? "—"}</span>
        </p>
        {diferenca != null && (
          <p className="text-sm">
            <span className="font-semibold">{diferenca > 0 ? `+${diferenca} pontos` : diferenca === 0 ? "Igual" : `${diferenca} pontos`}</span> no Índice de Equilíbrio
          </p>
        )}
      </div>
      {!semNumero && e.pilares.length > 0 && (
        <ul className="space-y-2">
          {e.pilares.map((p) => (
            <li key={p.pilar} className="grid grid-cols-[10rem_1fr_3rem] items-center gap-3 text-xs" style={{ breakInside: "avoid" }}>
              <span>{ROTULO_PILAR[p.pilar]}</span>
              <span className="relative h-3 rounded-full bg-muted" role="img" aria-label={`de ${p.antes} para ${p.agora}`}>
                <span className="absolute inset-y-0 left-0 rounded-full bg-primary" style={{ width: `${p.agora}%` }} />
                <span className="absolute inset-y-0 left-0 rounded-full bg-foreground/30" style={{ width: `${Math.min(p.antes, p.agora)}%` }} />
              </span>
              <span className={p.diferenca > 0 ? "text-success" : "text-muted-foreground"}>{p.diferenca > 0 ? `+${p.diferenca}` : p.diferenca === 0 ? "=" : p.diferenca}</span>
            </li>
          ))}
        </ul>
      )}
      {e.ganhos.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-lg">Seus maiores ganhos</h3>
          <ol className="space-y-3">
            {e.ganhos.map((g, i) => (
              <li key={g.pilar} className="space-y-1 border-l-2 border-primary pl-4" style={{ breakInside: "avoid" }}>
                <p className="font-semibold">
                  {i + 1}. {ROTULO_PILAR[g.pilar]}
                  {!semNumero && ` · +${g.diferenca}`}
                </p>
                {g.pergunta && (
                  <p className="text-sm">
                    <span className="text-muted-foreground">{g.pergunta}</span> Antes: <span className="font-semibold">{g.respostaAntes}</span> → Agora:{" "}
                    <span className="font-semibold">{g.respostaAgora}</span>
                  </p>
                )}
              </li>
            ))}
          </ol>
        </div>
      )}
      {e.paraCuidar.length > 0 && (
        <p className="rounded-lg bg-muted p-4 text-sm">
          <span className="font-semibold">Ainda pra cuidar:</span> {e.paraCuidar.map((p) => ROTULO_PILAR[p]).join(", ")}. É por aqui que o próximo ciclo começa.
        </p>
      )}
      <p className="text-xs text-muted-foreground">
        Comparação entre as respostas dos seus dois Mapas. É a sua percepção da rotina, não um exame de saúde, e não é promessa de resultado.
      </p>
    </section>
  );
}


/**
 * O Relatório do Mapa para a própria pessoa (decisões de 01/12/2026): o único
 * PDF do Mapa, a isca de venda para o lead e a entrega para o aluno. Uma ideia
 * por página na impressão: a capa (Índice, objetivo, Primeira Conquista e uma
 * frase da rotina da pessoa, sem nome de perfil), a Roda e as 3 prioridades
 * (o porquê e o primeiro passo seguro), as medidas (só com avaliação física),
 * a postura (só o desenho), o plano de 30, 60 e 90 dias (metas de processo, no
 * Check de Rota), o convite para a sessão estratégica e, no anexo, as
 * respostas da pessoa. Nunca os perfis de atendimento nem os pontos para
 * conversar, que são da equipe. No Mapa curto (Essencial), sem a Roda e sem o
 * número por pilar: com poucas perguntas, as faixas saem extremas. Impresso
 * pelo navegador (`window.print()`), sem serviço externo.
 */
export function RelatorioDoMapa({
  respostas,
  tamanho,
  academia,
  nome,
  respondidoEm,
  alvoLeitura,
  chamada,
  anterior,
  open,
  onOpenChange,
}: {
  respostas: Respostas;
  tamanho?: string;
  academia: string;
  nome?: string;
  respondidoEm?: string;
  alvoLeitura?: AlvoDaLeitura;
  /** O convite: sem, o relatório sai sem convite (quem já está no Método). */
  chamada?: ChamadaDoRelatorio;
  /** O Mapa anterior da pessoa: com ele, entra a página "Sua evolução". */
  anterior?: MapaAnterior | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const m = calcularMapa(respostas);
  const curto = tamanho === "essencial";
  const conquista = m.conquista != null ? PERGUNTAS.find((q) => q.n === 6)!.opcoes[m.conquista] : null;
  const leitura = useUltimaLeitura(alvoLeitura);
  const estimativaVisivel = useEstimativaVisivel();
  const avaliacoes = useMedidas(alvoLeitura);
  const medidas = avaliacoes.data ? medidasDoRelatorio(avaliacoes.data) : null;
  const blocos = respostasPorBloco(respostas);
  const vende = useAcademiaVendeMetodo(chamada);
  const fecho = chamada && !(chamada.tipo === "academia" && vende.isLoading) ? fechoDoRelatorio(chamada, academia, vende.data === true) : null;
  const plano = planoDeEvolucao(m.primeiroCheck, m.prioridades);
  const temCorpo = !!medidas || !!leitura.data || !!leitura.error || !!avaliacoes.error;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader className="no-print">
          <DialogTitle>Relatório para {nome ?? "a pessoa"}</DialogTitle>
        </DialogHeader>
        <article className="relatorio-mapa print-area print-area--documento min-w-0 space-y-10">
          <style>{estiloDoRodape()}</style>

          <section className="relatorio-capa space-y-8 rounded-lg bg-capa p-8 text-capa-foreground">
            <header className="space-y-2">
              <p className="text-sm font-semibold uppercase tracking-[0.35em] text-capa-destaque">Mapa ARKE</p>
              <p className="text-sm text-capa-suave">Sua rotina. Seu momento. Seu próximo passo.</p>
            </header>
            <div className="space-y-1">
              <h1 className="text-4xl">{nome ?? "O seu Mapa"}</h1>
              <p className="text-sm text-capa-suave">{academia}</p>
              {respondidoEm && <p className="text-xs text-capa-suave">Mapa respondido em {formatarDataBR(respondidoEm)}</p>}
            </div>
            <div className="flex items-center gap-6 border-y border-capa-destaque/40 py-6">
              <p className="text-7xl font-bold tabular-nums text-capa-destaque">{m.indice ?? "—"}</p>
              <div className="space-y-1">
                <h2 className="text-2xl">Índice de Equilíbrio</h2>
                <p className="text-xs text-capa-suave">De 0 a 100: quanto mais alto, mais em dia está a sua rotina. {LINHA_DO_INDICE}</p>
              </div>
            </div>
            {(m.caminho || conquista) && (
              <dl className="grid gap-4 sm:grid-cols-2">
                {m.caminho && (
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-widest text-capa-destaque">Seu objetivo:</dt>
                    <dd className="text-lg">{m.caminho}</dd>
                  </div>
                )}
                {conquista && (
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-widest text-capa-destaque">Sua primeira conquista:</dt>
                    <dd className="text-lg">{conquista}</dd>
                  </div>
                )}
              </dl>
            )}
            <blockquote className="border-l-2 border-capa-destaque pl-4 text-lg italic leading-relaxed">{fraseDaCapa(m.perfis)}</blockquote>
          </section>

          {anterior && <SecaoEvolucao anterior={anterior} respostas={respostas} respondidoEm={respondidoEm} curto={curto} />}

          <section className="relatorio-pagina space-y-4">
            {!curto && <h2 className="text-2xl">Sua Roda do Equilíbrio</h2>}
            {!curto && <GraficoPilares m={m} semTitulo />}
            <h2 className="text-2xl">Suas 3 prioridades</h2>
            {m.prioridades.length === 0 ? (
              <p className="text-sm">Nenhum pilar pede atenção agora. O foco é manter o que já está em dia.</p>
            ) : (
              <ol className="space-y-3">
                {m.prioridades.map((p, i) => (
                  <li key={p} className="space-y-1 border-l-2 border-primary pl-4" style={{ breakInside: "avoid" }}>
                    <h3 className="text-lg">
                      {i + 1}. {ROTULO_PILAR[p]}
                    </h3>
                    <p className="text-sm">
                      <span className="font-semibold">Por quê:</span>{" "}
                      {!curto && <>equilíbrio {equilibrioDoPilar(m.pilares[p].valor)} de 100. </>}
                      {POR_QUE_IMPORTA[p]}
                    </p>
                    <p className="text-sm">
                      <span className="font-semibold">Primeiro passo seguro:</span> {O_QUE_TRABALHAR[p]}
                    </p>
                  </li>
                ))}
              </ol>
            )}
            <p className="text-xs text-muted-foreground">É por aqui que o acompanhamento começa.</p>
          </section>

          {(temCorpo || avaliacoes.isLoading || leitura.isLoading) && (
            <div className="space-y-8">
              {avaliacoes.error && <ErroAoCarregar oQue="as medidas" onTentarDeNovo={() => void avaliacoes.refetch()} />}
              {medidas && <SecaoMedidas medidas={medidas} />}
              {/* A estimativa por foto, separada das medidas da avaliação física, só com o interruptor ligado. */}
              {estimativaVisivel.data === true && leitura.data && <EstimativaParaAPessoa silhueta={leitura.data.silhueta} />}
              {leitura.error && <ErroAoCarregar oQue="a leitura postural" onTentarDeNovo={() => void leitura.refetch()} />}
              {(leitura.isLoading && alvoLeitura) || avaliacoes.isLoading ? (
                <p className="text-sm text-muted-foreground" role="status">
                  Carregando...
                </p>
              ) : null}
              {leitura.data && <SecaoPostura leitura={leitura.data} />}
            </div>
          )}

          <section className="space-y-4" style={{ breakInside: "avoid" }}>
            <h2 className="text-2xl">Seu plano de evolução</h2>
            <p className="text-sm text-muted-foreground">
              Metas de processo: o que vamos fazer juntos nas conversas do acompanhamento, contadas a partir deste Mapa. Não é promessa de resultado.
            </p>
            <ol className="space-y-3">
              {plano.map((etapa) => (
                <li key={etapa.dias} className="flex gap-4" style={{ breakInside: "avoid" }}>
                  <p className="w-16 shrink-0 text-center">
                    <span className="block text-3xl font-bold tabular-nums text-primary">{etapa.dias}</span>
                    <span className="text-xs text-muted-foreground">dias</span>
                  </p>
                  <div className="space-y-0.5 border-l pl-4">
                    <h3 className="text-lg">{etapa.titulo}</h3>
                    <p className="text-sm">{etapa.texto}</p>
                  </div>
                </li>
              ))}
            </ol>
          </section>

          {fecho && (
            <section className="space-y-3 rounded-lg border-2 border-primary p-6" style={{ breakInside: "avoid" }}>
              <h2 className="text-2xl">{fecho.titulo}</h2>
              <p className="text-sm">{fecho.texto}</p>
              {fecho.itens.length > 0 && (
                <>
                  <p className="text-sm">No Método ARKE, você tem:</p>
                  <ul className="list-disc space-y-1 pl-5 text-sm">
                    {fecho.itens.map((i) => (
                      <li key={i}>{i}</li>
                    ))}
                  </ul>
                </>
              )}
              <p className="text-sm font-semibold text-primary">{fecho.convite}</p>
            </section>
          )}

          <div className="relatorio-anexo space-y-5" style={{ breakInside: "avoid" }}>
            {blocos.length > 0 && (
              <section className="space-y-3">
                <h2 className="text-2xl">Anexo: as suas respostas</h2>
                <div className="relatorio-respostas space-y-3">
                  {blocos.map((b) => (
                    <div key={b.bloco} className="space-y-1">
                      <p className="text-xs font-bold uppercase tracking-wide text-primary" style={{ breakAfter: "avoid" }}>{b.bloco}</p>
                      {b.itens.map((i) => (
                        <p key={i.n} className="text-xs">
                          <span className="text-muted-foreground">{i.texto.replace(/ Escolha (até|quant[oa]s) [^.]*\.$/, "")}</span> {i.resposta}
                        </p>
                      ))}
                    </div>
                  ))}
                </div>
              </section>
            )}

            <footer className="border-t pt-3">
              <p className="text-xs text-muted-foreground">{RODAPE_RELATORIO}</p>
            </footer>
          </div>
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
