import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import type { Pergunta } from "@/lib/mapa/conteudo";
import type { Respostas } from "@/lib/mapa/calculo";
import { linhaDoAceite } from "@/lib/consentimentoMapa";
import { useRascunho } from "@/hooks/useRascunho";
import { descreverQuandoSalvou } from "@/lib/rascunho";

/** A pergunta respondida: a 32 (texto livre) é opcional; as outras pedem ao menos uma marca. */
export function perguntaRespondida(p: Pergunta, r: Respostas): boolean {
  if (p.livre) return true;
  const v = r[String(p.n)];
  return Array.isArray(v) && v.length > 0;
}

/**
 * Perguntas que só aparecem conforme outra: a 24 ("Onde?") some quando a 23
 * ("Você sente alguma dor?") é "Não". Sem isso, quem não sente dor era obrigado
 * a marcar uma região e gravava um dado de saúde falso. A 42 (acessórios) só
 * aparece para quem marcou "Em casa, com acessórios" na 41.
 */
export function perguntaVisivel(p: Pergunta, r: Respostas): boolean {
  if (p.n === 42) {
    const onde = r["41"];
    return Array.isArray(onde) && onde.includes(2);
  }
  if (p.n === 24) {
    const dor = r["23"];
    return !(Array.isArray(dor) && dor.length === 1 && dor[0] === 0);
  }
  return true;
}

/** As respostas sem as perguntas escondidas (o que vai ao banco). */
export function semEscondidas(perguntas: Pergunta[], r: Respostas): Respostas {
  const fora = perguntas.filter((p) => !perguntaVisivel(p, r)).map((p) => String(p.n));
  return Object.fromEntries(Object.entries(r).filter(([k]) => !fora.includes(k)));
}

/** Marca ou desmarca uma opção, na ordem do clique (a primeira escolha da 4 dá o caminho). */
export function marcar(p: Pergunta, atual: number[], opcao: number): number[] {
  if (!p.multipla) return [opcao];
  if (atual.includes(opcao)) return atual.filter((o) => o !== opcao);
  if (p.maximo && atual.length >= p.maximo) return atual;
  return [...atual, opcao];
}

/**
 * O questionário do Mapa ARKE: a primeira tela é o aceite pelo botão
 * "Começar" (a linha logo acima do botão; sem tela nem caixa de aceite, decisão
 * de 25/11/2026), e depois as perguntas. Serve ao app do aluno, ao balcão e ao
 * link público; quem usa decide o que fazer com as respostas.
 *
 * Com `chaveRascunho` (o app do aluno), as respostas ficam num rascunho da
 * sessão (`useRascunho`, sessionStorage) enquanto ele responde. O rascunho nunca
 * volta sozinho: depois do "Começar" (o aceite de novo), a tela pergunta se ele
 * quer continuar de onde parou. Enviar descarta o rascunho.
 */
export function QuestionarioMapa({
  perguntas,
  academia,
  iniciais = {},
  antesDeComecar,
  podeComecar = true,
  enviando,
  erro,
  rotuloEnviar = "Enviar o Mapa",
  onEnviar,
  depoisDasPerguntas,
  chaveRascunho = null,
  linhaAceite,
}: {
  perguntas: Pergunta[];
  academia: string;
  iniciais?: Respostas;
  /** Campos da primeira tela (nome e telefone, no link e no balcão). */
  antesDeComecar?: ReactNode;
  podeComecar?: boolean;
  enviando: boolean;
  erro?: string | null;
  rotuloEnviar?: string;
  onEnviar: (respostas: Respostas) => void;
  /** O captcha, no link. */
  depoisDasPerguntas?: ReactNode;
  /** Guarda as respostas num rascunho da sessão (o app do aluno). */
  chaveRascunho?: string | null;
  /** A linha do aceite no lugar da de sempre (o dia de avaliações numa academia parceira). */
  linhaAceite?: string;
}) {
  const [comecou, setComecou] = useState(false);
  const [respostas, setRespostas] = useState<Respostas>(iniciais);
  const rascunho = useRascunho<Respostas>(chaveRascunho, respostas, { ativo: comecou });
  const visiveis = perguntas.filter((p) => perguntaVisivel(p, respostas));
  const faltam = visiveis.filter((p) => !perguntaRespondida(p, respostas)).length;

  if (!comecou) {
    return (
      <div className="space-y-4">
        {antesDeComecar}
        <p className="text-xs text-muted-foreground">{linhaAceite ?? linhaDoAceite(academia)}</p>
        <Button className="w-full" disabled={!podeComecar} onClick={() => setComecou(true)}>
          Começar
        </Button>
      </div>
    );
  }

  let blocoAnterior = "";
  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        if (faltam) return;
        rascunho.descartar();
        onEnviar(semEscondidas(perguntas, respostas));
      }}
    >
      {rascunho.rascunhoDisponivel && (
        <div className="flex flex-col gap-3 rounded-md border border-primary/40 bg-primary/5 p-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm">
            Você começou a responder antes ({descreverQuandoSalvou(rascunho.rascunhoDisponivel.salvoEm)}). Quer continuar de onde parou?
          </p>
          <div className="flex gap-2">
            <Button
              type="button"
              size="sm"
              onClick={() => {
                setRespostas({ ...iniciais, ...rascunho.rascunhoDisponivel!.dados });
                rascunho.descartar();
              }}
            >
              Continuar
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={rascunho.descartar}>
              Começar do zero
            </Button>
          </div>
        </div>
      )}
      {visiveis.map((p) => {
        const titulo = p.bloco !== blocoAnterior ? p.bloco : null;
        blocoAnterior = p.bloco;
        const marcadas = (respostas[String(p.n)] as number[] | undefined) ?? [];
        return (
          <fieldset key={p.n} className="space-y-2">
            {titulo && <p className="text-xs font-semibold uppercase tracking-wide text-primary">{titulo}</p>}
            <legend className="text-sm font-medium text-foreground">{p.texto}</legend>
            {p.livre ? (
              <Textarea
                aria-label={p.texto}
                maxLength={300}
                value={typeof respostas[String(p.n)] === "string" ? (respostas[String(p.n)] as string) : ""}
                onChange={(e) => setRespostas((r) => ({ ...r, [String(p.n)]: e.target.value }))}
                placeholder="Opcional"
              />
            ) : (
              <div className="flex flex-wrap gap-2">
                {p.opcoes.map((o, i) => {
                  const ativa = marcadas.includes(i);
                  return (
                    <button
                      key={o}
                      type="button"
                      role={p.multipla ? "checkbox" : "radio"}
                      aria-checked={ativa}
                      onClick={() => setRespostas((r) => ({ ...r, [String(p.n)]: marcar(p, marcadas, i) }))}
                      className={cn(
                        "rounded-full border px-3 py-1.5 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        ativa ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background text-foreground",
                      )}
                    >
                      {o}
                    </button>
                  );
                })}
              </div>
            )}
          </fieldset>
        );
      })}
      {depoisDasPerguntas}
      {erro && (
        <p role="alert" className="text-sm text-destructive">
          {erro}
        </p>
      )}
      <Button type="submit" className="w-full" disabled={enviando || faltam > 0}>
        {enviando ? "Enviando..." : faltam ? `Faltam ${faltam} pergunta(s)` : rotuloEnviar}
      </Button>
    </form>
  );
}
