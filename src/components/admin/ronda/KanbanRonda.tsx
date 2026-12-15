import { CheckCircle2, MessageCircle, NotebookPen } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { TagTemperatura } from "@/components/superadmin/comercial/TagTemperatura";
import { FASES_RONDA, GRUPOS_RONDA, ROTULO_FASE, linkWhatsApp, montarScript } from "@/lib/rondaDiaria";
import { cn } from "@/lib/utils";
import type { ItemRonda } from "@/pages/admin/AdminRonda";

/**
 * O kanban da Ronda Diária (01/12/2026), no lugar das três colunas: uma
 * coluna por grupo, com feitos sobre o total, e os feitos por último. No
 * celular, as colunas rolam de lado com encaixe, dentro do próprio quadro: a
 * página não rola para o lado. O WhatsApp só abre o aplicativo do aparelho com
 * o número e o script prontos: nada é enviado pelo sistema.
 */
export function KanbanRonda({
  itens,
  scripts,
  academia,
  aoAbrir,
}: {
  itens: ItemRonda[];
  /** O texto de cada fase (o da academia por cima do padrão). */
  scripts: Map<string, { texto: string }>;
  academia: string;
  aoAbrir: (item: ItemRonda) => void;
}) {
  const ordem = (i: ItemRonda) => (i.feito_em ? 100 : 0) + FASES_RONDA.indexOf(i.fase);
  return (
    <div className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2 md:grid md:grid-cols-2 md:overflow-visible xl:grid-cols-4">
      {GRUPOS_RONDA.map((g) => {
        const daColuna = itens.filter((i) => g.fases.includes(i.fase)).sort((a, b) => ordem(a) - ordem(b));
        const feitos = daColuna.filter((i) => i.feito_em).length;
        return (
          <section key={g.titulo} aria-label={`${g.titulo}: ${feitos} de ${daColuna.length} feitos`} className="w-[85%] shrink-0 snap-start space-y-2 rounded-2xl bg-foreground/[0.035] p-2.5 md:w-auto md:min-w-0">
            <h2 className="flex items-center justify-between px-1 text-sm font-semibold text-foreground">
              {g.titulo}
              <span className="text-xs font-normal tabular-nums text-muted-foreground">
                {feitos}/{daColuna.length}
              </span>
            </h2>
            {daColuna.length === 0 ? (
              <p className="px-1 py-4 text-center text-xs text-muted-foreground">Ninguém aqui hoje.</p>
            ) : (
              daColuna.map((i) => (
                <CartaoRonda
                  key={i.id}
                  item={i}
                  whatsapp={linkWhatsApp(i.telefone, montarScript(scripts.get(i.fase)?.texto ?? "", { nome: i.nome, academia }))}
                  aoAbrir={() => aoAbrir(i)}
                />
              ))
            )}
          </section>
        );
      })}
    </div>
  );
}

/** O cartão: nome, fase, motivo neutro, temperatura (no interessado), o sinal de contatado e as ações. */
export function CartaoRonda({ item, whatsapp, aoAbrir }: { item: ItemRonda; whatsapp: string | null; aoAbrir: () => void }) {
  return (
    <article aria-label={item.nome} className={cn("space-y-2 rounded-lg border bg-card p-3 text-card-foreground shadow-sm", item.feito_em && "opacity-70")}>
      <div className="flex items-start justify-between gap-2">
        <button type="button" className="min-w-0 text-left text-sm font-semibold leading-snug hover:underline" onClick={aoAbrir}>
          {item.nome}
        </button>
        {item.feito_em && (
          <span className="inline-flex shrink-0 items-center gap-1 text-[11px] text-success">
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden /> Contatado
          </span>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-1">
        <span className="rounded-full border bg-background px-2 py-0.5 text-[11px] text-muted-foreground">{ROTULO_FASE[item.fase]}</span>
        {item.lead_id ? <TagTemperatura temperatura={item.temperatura} /> : null}
        {item.metodo && <Badge variant="secondary" className="text-[10px]">Método</Badge>}
        {item.situacao === "inadimplente" && <Badge variant="outline" className="text-[10px] text-destructive">Inadimplente</Badge>}
        {item.situacao === "pausado" && <Badge variant="outline" className="text-[10px]">Pausado</Badge>}
      </div>
      <p className="text-xs text-muted-foreground">
        {item.lead_id ? "Interessado" : "Aluno"} · {item.motivo}
      </p>
      <div className="flex items-center gap-0.5 border-t pt-2">
        {whatsapp ? (
          <Button size="icon" variant="ghost" className="h-7 w-7" asChild>
            <a href={whatsapp} target="_blank" rel="noreferrer" aria-label={`WhatsApp de ${item.nome}, com o script`}>
              <MessageCircle className="h-3.5 w-3.5" />
            </a>
          </Button>
        ) : (
          <span className="px-1 text-[11px] text-muted-foreground">Sem telefone</span>
        )}
        <Button size="sm" variant="ghost" className="ml-auto h-7 px-2 text-xs" onClick={aoAbrir} aria-label={`Registrar contato com ${item.nome}`}>
          <NotebookPen className="mr-1 h-3.5 w-3.5" aria-hidden /> Registrar
        </Button>
      </div>
    </article>
  );
}
