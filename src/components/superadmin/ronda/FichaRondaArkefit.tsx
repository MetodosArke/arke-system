import { MessageCircle } from "lucide-react";
import { ETAPAS, rotuloFrente } from "@/lib/crmComercial";
import { linkWhatsApp } from "@/lib/rondaDiaria";
import { ROTULO_FASE_ARKEFIT, escolherRoteiro, montarRoteiro } from "@/lib/rondaArkefit";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/tela-cheia";
import { TagTemperatura } from "@/components/superadmin/comercial/TagTemperatura";
import { RegistroContato } from "@/components/superadmin/comercial/RegistroContato";
import { HistoricoContatos } from "@/components/superadmin/comercial/HistoricoContatos";
import type { ItemRondaArkefit } from "./tipos";

const ABERTAS = ["novo", "qualificacao", "demonstracao", "negociacao"];

/**
 * A ficha lateral da Ronda da ArkeFit: os dados, o roteiro (com o WhatsApp do
 * aparelho), o registro do contato (com "apresentação marcada" e "retorno") e
 * o histórico com as objeções. Dia anterior: só leitura.
 */
export function FichaRondaArkefit({
  item,
  roteiros,
  somenteLeitura,
  aoFechar,
}: {
  item: ItemRondaArkefit | null;
  roteiros: { fase: string; frente: string | null; texto: string }[];
  somenteLeitura: boolean;
  aoFechar: () => void;
}) {
  const roteiro = item ? montarRoteiro(escolherRoteiro(roteiros, item.fase, item.frente), { nome: item.nome, negocio: item.negocio }) : "";
  const whatsapp = item ? linkWhatsApp(item.telefone, roteiro) : null;
  const alvo = item?.lead_id
    ? { coluna: "lead_id" as const, id: item.lead_id }
    : item?.organization_id
      ? { coluna: "organization_id" as const, id: item.organization_id }
      : item?.aluno_id
        ? { coluna: "aluno_id" as const, id: item.aluno_id }
        : null;
  const leadAberto = !!item?.lead_id && ABERTAS.includes(item.lead_status ?? "");

  return (
    <Sheet open={!!item} onOpenChange={(v) => !v && aoFechar()}>
      <SheetContent side="right" className="flex w-full flex-col gap-0 overflow-y-auto p-0 sm:max-w-lg">
        {item && (
          <>
            <SheetHeader className="border-b px-6 py-4 text-left">
              <SheetTitle>{item.nome}</SheetTitle>
              <SheetDescription>
                {ROTULO_FASE_ARKEFIT[item.fase]} · {item.motivo}
              </SheetDescription>
            </SheetHeader>
            <div className="flex-1 space-y-5 px-6 py-5">
              <dl className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <dt className="text-xs text-muted-foreground">Frente</dt>
                  <dd className="text-foreground">{rotuloFrente(item.frente)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Responsável</dt>
                  <dd className="text-foreground">{item.responsavel_nome ?? "Ronda geral"}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Telefone</dt>
                  <dd className="text-foreground">{item.telefone ?? "Sem telefone"}</dd>
                </div>
                {item.lead_id && (
                  <div>
                    <dt className="text-xs text-muted-foreground">Etapa</dt>
                    <dd className="flex flex-wrap items-center gap-1 text-foreground">
                      {ETAPAS.find((e) => e.id === item.lead_status)?.titulo ?? "—"}
                      <TagTemperatura temperatura={item.temperatura} />
                    </dd>
                  </div>
                )}
              </dl>

              <div className="space-y-2">
                <p className="text-sm font-semibold text-foreground">Roteiro</p>
                <p className="whitespace-pre-wrap rounded-md bg-muted/50 p-3 text-sm text-foreground">{roteiro || "Sem roteiro para esta fase."}</p>
                {whatsapp ? (
                  <a
                    href={whatsapp}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center rounded-md border border-border px-3 py-1.5 text-sm text-foreground hover:bg-muted"
                  >
                    <MessageCircle className="mr-2 h-4 w-4" aria-hidden /> Abrir no WhatsApp com o roteiro
                  </a>
                ) : (
                  <p className="text-xs text-muted-foreground">Sem telefone com DDD: o WhatsApp não abre.</p>
                )}
              </div>

              {!somenteLeitura && (
                <div className="space-y-2">
                  <p className="text-sm font-semibold text-foreground">Registrar o contato</p>
                  <RegistroContato alvo={{ itemId: item.id }} comApresentacao={leadAberto} />
                </div>
              )}
              {somenteLeitura && <p className="text-xs text-muted-foreground">A Ronda de dias anteriores é só para consulta.</p>}

              {alvo && <HistoricoContatos coluna={alvo.coluna} id={alvo.id} />}
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
