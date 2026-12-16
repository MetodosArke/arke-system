import { useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ErroAoCarregar } from "@/components/ErroAoCarregar";
import { reais } from "@/lib/numeros";
import { formatarDataBR, hojeBrasilia } from "@/lib/dataBrasilia";
import { avisoDoBloqueio, repasseConferivel, ROTULO_DESFECHO, ROTULO_PENDENCIA, type Pendencia } from "@/lib/financeiroArkefit";
import { DialogoPendencia } from "@/components/superadmin/financeiro/DialogoPendencia";
import { Pilula } from "@/components/superadmin/financeiro/Pilula";
import {
  useAcademiasDoFinanceiro,
  useAvisosComErro,
  usePendencias,
  useRepassesDasParceiras,
  useUltimaConciliacao,
} from "@/components/superadmin/financeiro/consultas";

type Item = {
  id: string;
  titulo: string;
  categoria: string;
  tom: "neutro" | "atencao" | "erro";
  detalhe: string;
  valor: number | null;
  botao: string;
  acao: () => void;
};

function Linha({ item }: { item: Item }) {
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 border-t px-4 py-3 sm:grid-cols-[minmax(0,1fr)_auto_auto]">
      <div className="min-w-0">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-semibold">
          {item.titulo} <Pilula tom={item.tom}>{item.categoria}</Pilula>
        </p>
        <p className="break-words text-sm text-muted-foreground">{item.detalhe}</p>
      </div>
      <span className="whitespace-nowrap text-sm tabular-nums">{item.valor === null ? "" : reais(item.valor)}</span>
      <Button size="sm" variant="outline" className="col-span-2 sm:col-span-1 sm:w-36" onClick={item.acao}>
        {item.botao}
      </Button>
    </li>
  );
}

/**
 * O que pede ação hoje, de todas as áreas do dinheiro, numa lista só. "Em dia"
 * só aparece quando todas as consultas responderam.
 */
export function SituacaoDeHoje({ socio, onAbrirAcademia }: { socio: boolean; onAbrirAcademia: (id: string) => void }) {
  const navigate = useNavigate();
  const [aberta, setAberta] = useState<Pendencia | null>(null);
  const [verResolvidas, setVerResolvidas] = useState(false);
  const academias = useAcademiasDoFinanceiro();
  const pendencias = usePendencias(false);
  const resolvidas = usePendencias(true, verResolvidas);
  const repasses = useRepassesDasParceiras(socio);
  const avisos = useAvisosComErro();
  const conciliacao = useUltimaConciliacao();
  const hoje = hojeBrasilia();

  const itens: Item[] = [
    ...(academias.data ?? [])
      .filter((a) => a.pagamento === "atrasada")
      .map((a) => ({
        id: `b2b-${a.id}`,
        titulo: "Mensalidade atrasada",
        categoria: "Inadimplência",
        tom: "erro" as const,
        detalhe: `${a.nome}, venceu há ${a.diasDeAtraso === 1 ? "1 dia" : `${a.diasDeAtraso} dias`}. ${avisoDoBloqueio(a.diasDeAtraso)}`,
        valor: a.emAtraso,
        botao: "Ver a academia",
        acao: () => onAbrirAcademia(a.id),
      })),
    ...(avisos.data
      ? [
          {
            id: "avisos",
            titulo: avisos.data === 1 ? "1 aviso de pagamento falhou" : `${avisos.data} avisos de pagamento falharam`,
            categoria: "Aviso do Asaas",
            tom: "erro" as const,
            detalhe: "Nos últimos 7 dias. Um pagamento confirmado pode não ter entrado.",
            valor: null,
            botao: "Ver os avisos",
            acao: () => navigate("/superadmin/webhooks"),
          },
        ]
      : []),
    ...(pendencias.data ?? []).map((p) => ({
      id: p.id,
      titulo: ROTULO_PENDENCIA[p.tipo] ?? p.tipo,
      categoria: "Conciliação",
      tom: p.prazo < hoje ? ("erro" as const) : ("atencao" as const),
      detalhe: `${p.motivo} · ${p.prazo < hoje ? "prazo vencido em" : "prazo"} ${formatarDataBR(p.prazo)}${p.acao ? ` · ação: ${p.acao}` : ""}`,
      valor: p.centavos / 100,
      botao: "Resolver",
      acao: () => setAberta(p),
    })),
    ...(repasses.data ?? [])
      .filter((r) => repasseConferivel(r.status))
      .map((r) => ({
        id: r.id,
        titulo: r.status === "falhou" ? "Repasse que falhou" : r.status === "segurado" ? "Repasse segurado" : "Repasse para autorizar",
        categoria: "Repasse",
        tom: r.status === "falhou" ? ("erro" as const) : ("neutro" as const),
        detalhe: `${r.parceira}, ${formatarDataBR(r.periodo, { month: "long", year: "numeric" })}.`,
        valor: Number(r.valor),
        botao: "Conferir",
        acao: () => document.getElementById("repasses-parceiras")?.scrollIntoView({ behavior: "smooth" }),
      })),
  ];

  const consultas = [
    { oQue: "as cobranças das academias", q: academias },
    { oQue: "as pendências da conciliação", q: pendencias },
    { oQue: "os avisos do Asaas", q: avisos },
    ...(socio ? [{ oQue: "os repasses das parceiras", q: repasses }] : []),
  ];
  const falhas = consultas.filter((c) => c.q.isError);
  const carregando = consultas.some((c) => c.q.isLoading);

  let titulo: ReactNode;
  if (itens.length > 0) titulo = itens.length === 1 ? "1 coisa pede ação" : `${itens.length} coisas pedem ação`;
  else if (carregando) titulo = <span role="status">Conferindo...</span>;
  else if (falhas.length > 0) titulo = "Não deu para conferir tudo";
  else
    titulo = (
      <>
        <span className="text-success">Em dia.</span> Nada pede ação hoje.
      </>
    );

  return (
    <section aria-label="Situação de hoje" className="space-y-2">
      <Card className="overflow-hidden">
        <h2 className="p-4 text-lg font-bold">{titulo}</h2>
        {itens.length > 0 && (
          <ul>
            {itens.map((i) => (
              <Linha key={i.id} item={i} />
            ))}
          </ul>
        )}
        {falhas.map((f) => (
          <ErroAoCarregar key={f.oQue} oQue={f.oQue} onTentarDeNovo={() => void f.q.refetch()} tentando={f.q.isFetching} className="border-t p-4" />
        ))}
      </Card>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
        <span>
          {conciliacao.isError
            ? "Não foi possível ver a última conciliação com o Asaas."
            : conciliacao.data
              ? `Conciliação com o Asaas: ${new Date(conciliacao.data.executada_em).toLocaleString("pt-BR", {
                  timeZone: "America/Sao_Paulo",
                  day: "2-digit",
                  month: "2-digit",
                  hour: "2-digit",
                  minute: "2-digit",
                })}${conciliacao.data.situacao === "erro" ? ", com erro" : ""}.`
              : conciliacao.isSuccess
                ? "A conciliação com o Asaas ainda não rodou."
                : ""}
        </span>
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
                <Linha
                  key={p.id}
                  item={{
                    id: p.id,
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
