import { useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { ErroAoCarregar } from "@/components/ErroAoCarregar";
import { useToast } from "@/hooks/use-toast";
import { reais } from "@/lib/numeros";
import { formatarDataBR, hojeBrasilia } from "@/lib/dataBrasilia";
import {
  desdeQuando,
  ROTULO_DESFECHO,
  ROTULO_PENDENCIA,
  type ItemDaSituacao,
  type Pendencia,
  type SituacaoFinanceira,
} from "@/lib/financeiroArkefit";
import { DialogoPendencia } from "@/components/superadmin/financeiro/DialogoPendencia";
import { Pilula } from "@/components/superadmin/financeiro/Pilula";
import { CHAVE_FINANCEIRO, usePendenciasResolvidas, useSituacaoFinanceira } from "@/components/superadmin/financeiro/consultas";

const diaEHora = (iso: string) =>
  new Date(iso).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

type Linha = {
  titulo: string;
  categoria: string;
  tom: "neutro" | "atencao" | "erro";
  detalhe: string;
  quando?: string | null;
  explicacao?: ReactNode;
  valor: number | null;
  botao: string;
  acao: () => void;
};

function LinhaDaSituacao({ item }: { item: Linha }) {
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 border-t px-4 py-3 sm:grid-cols-[minmax(0,1fr)_auto_auto]">
      <div className="min-w-0">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-semibold">
          {item.titulo} <Pilula tom={item.tom}>{item.categoria}</Pilula>
          {item.quando && <span className="text-xs font-normal text-muted-foreground">{item.quando}</span>}
        </p>
        <p className="break-words text-sm text-muted-foreground">{item.detalhe}</p>
        {item.explicacao}
      </div>
      <span className="whitespace-nowrap text-sm tabular-nums">{item.valor === null ? "" : reais(item.valor)}</span>
      <Button size="sm" variant="outline" className="col-span-2 sm:col-span-1 sm:w-36" onClick={item.acao}>
        {item.botao}
      </Button>
    </li>
  );
}

/** O agente financeiro: ligado ou não, quando conferiu e quando avisou. Só o Sócio liga. */
function LinhaDoAgente({ agente, socio }: { agente: SituacaoFinanceira["agente"]; socio: boolean }) {
  const { toast } = useToast();
  const qc = useQueryClient();
  const ligar = useMutation({
    mutationFn: async (valor: boolean) => {
      const { error } = await supabase.rpc("definir_agente_financeiro", { _ativo: valor });
      if (error) throw error;
      return valor;
    },
    onSuccess: (valor) => {
      toast({ title: valor ? "Agente financeiro ligado" : "Agente financeiro desligado" });
      void qc.invalidateQueries({ queryKey: [CHAVE_FINANCEIRO, "situacao"] });
    },
    onError: (e: Error) => toast({ title: "Não foi possível mudar", description: e.message, variant: "destructive" }),
  });
  const estado = !agente.ativo
    ? "Desligado: ninguém recebe aviso por e-mail."
    : [
        "Confere todo dia às 9h30 e avisa os sócios por e-mail só do que é novo. Na segunda, manda o resumo da semana.",
        agente.conferiu_em ? `Última conferência: ${diaEHora(agente.conferiu_em)}.` : "Ainda não fez a primeira conferência.",
        agente.avisou_em ? `Último e-mail: ${diaEHora(agente.avisou_em)}.` : "",
      ].join(" ");
  return (
    <div className="flex items-center gap-4 border-t bg-muted/30 px-4 py-3">
      <div className="min-w-0 flex-1">
        <Label htmlFor="agente-financeiro" className="text-sm font-semibold">
          Agente financeiro
        </Label>
        <p className="text-sm text-muted-foreground">{estado}</p>
      </div>
      {socio && <Switch id="agente-financeiro" checked={agente.ativo} disabled={ligar.isPending} onCheckedChange={(v) => ligar.mutate(v)} />}
    </div>
  );
}

/**
 * O que pede ação hoje, de todas as áreas do dinheiro, numa lista só. Quem
 * decide o que entra e escreve a explicação é `situacao_financeira()`, a mesma
 * definição do e-mail do agente: a tela e o aviso não discordam.
 */
export function SituacaoDeHoje({ socio, onAbrirAcademia }: { socio: boolean; onAbrirAcademia: (id: string) => void }) {
  const navigate = useNavigate();
  const [aberta, setAberta] = useState<Pendencia | null>(null);
  const [verResolvidas, setVerResolvidas] = useState(false);
  const situacao = useSituacaoFinanceira();
  const resolvidas = usePendenciasResolvidas(verResolvidas);
  const hoje = hojeBrasilia();
  const itens = situacao.data?.itens ?? [];

  const acaoDe = (i: ItemDaSituacao): Pick<Linha, "botao" | "acao"> => {
    const { pendencia, organization_id: academia } = i;
    if (pendencia) return { botao: "Resolver", acao: () => setAberta(pendencia) };
    if (i.tipo === "repasse")
      return { botao: "Conferir", acao: () => document.getElementById("repasses-parceiras")?.scrollIntoView({ behavior: "smooth" }) };
    if (academia) return { botao: "Ver a academia", acao: () => onAbrirAcademia(academia) };
    return { botao: i.tipo === "aviso_asaas" ? "Ver os avisos" : "Ver as rotinas", acao: () => navigate("/superadmin/webhooks") };
  };

  let titulo: ReactNode;
  if (situacao.isError) titulo = "Não deu para conferir";
  else if (!situacao.data) titulo = <span role="status">Conferindo...</span>;
  else if (itens.length > 0) titulo = itens.length === 1 ? "1 coisa pede ação" : `${itens.length} coisas pedem ação`;
  else
    titulo = (
      <>
        <span className="text-success">Em dia.</span> Nada pede ação hoje.
      </>
    );
  const conciliacao = situacao.data?.conciliacao;

  return (
    <section aria-label="Situação de hoje" className="space-y-2">
      <Card className="overflow-hidden">
        <h2 className="p-4 text-lg font-bold">{titulo}</h2>
        {situacao.isError ? (
          <ErroAoCarregar
            oQue="a situação de hoje"
            onTentarDeNovo={() => void situacao.refetch()}
            tentando={situacao.isFetching}
            className="border-t p-4"
          />
        ) : (
          itens.length > 0 && (
            <ul>
              {itens.map((i) => (
                <LinhaDaSituacao
                  key={i.chave}
                  item={{
                    titulo: i.titulo,
                    categoria: i.categoria,
                    tom: i.grave ? "erro" : i.tipo === "repasse" ? "neutro" : "atencao",
                    detalhe: `${i.quem ? `${i.quem}. ` : ""}${i.houve}`,
                    quando: desdeQuando(i.desde, hoje),
                    explicacao: (
                      <details className="text-sm">
                        <summary className="w-fit cursor-pointer py-1 text-primary">O que fazer</summary>
                        <p>{i.risco}</p>
                        <p>
                          <strong>Próximo passo:</strong> {i.passo}
                        </p>
                        {i.pendencia && (
                          <p className="text-muted-foreground">
                            {i.pendencia.prazo < hoje ? "Prazo vencido em" : "Prazo:"} {formatarDataBR(i.pendencia.prazo)}
                          </p>
                        )}
                      </details>
                    ),
                    valor: i.valor === null ? null : Number(i.valor),
                    ...acaoDe(i),
                  }}
                />
              ))}
            </ul>
          )
        )}
        {situacao.data && !situacao.isError && <LinhaDoAgente agente={situacao.data.agente} socio={socio} />}
      </Card>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
        {situacao.data && !situacao.isError && (
          <span>
            {conciliacao
              ? `Conciliação com o Asaas: ${diaEHora(conciliacao.executada_em)}${conciliacao.situacao === "erro" ? ", com erro" : ""}.`
              : "A conciliação com o Asaas ainda não rodou."}
          </span>
        )}
        <Button size="sm" variant="ghost" aria-expanded={verResolvidas} onClick={() => setVerResolvidas((v) => !v)}>
          {verResolvidas ? "Esconder as resolvidas" : "Ver as resolvidas"}
        </Button>
      </div>
      {verResolvidas &&
        (resolvidas.isError ? (
          <ErroAoCarregar oQue="as pendências resolvidas" onTentarDeNovo={() => void resolvidas.refetch()} tentando={resolvidas.isFetching} />
        ) : resolvidas.isLoading ? (
          <p role="status" className="text-sm text-muted-foreground">
            Carregando as resolvidas...
          </p>
        ) : (resolvidas.data ?? []).length === 0 ? (
          <p className="text-sm text-muted-foreground">Nenhuma pendência resolvida ainda.</p>
        ) : (
          <Card>
            <ul>
              {(resolvidas.data ?? []).map((p) => (
                <LinhaDaSituacao
                  key={p.id}
                  item={{
                    titulo: ROTULO_PENDENCIA[p.tipo] ?? p.tipo,
                    categoria: ROTULO_DESFECHO[p.desfecho ?? ""] ?? "Resolvida",
                    tom: "neutro",
                    detalhe: p.motivo,
                    valor: p.centavos / 100,
                    botao: "Ver o desfecho",
                    acao: () => setAberta(p),
                  }}
                />
              ))}
            </ul>
          </Card>
        ))}
      {aberta && <DialogoPendencia pendencia={aberta} onFechar={() => setAberta(null)} />}
    </section>
  );
}
