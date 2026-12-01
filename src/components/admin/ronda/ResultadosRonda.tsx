import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Bar, BarChart, CartesianGrid, LabelList, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ErroAoCarregar } from "@/components/ErroAoCarregar";
import { formatarDataBR } from "@/lib/dataBrasilia";
import { decimal } from "@/lib/numeros";
import { nomesDosUsuarios } from "@/lib/perfis";
import { comMaiuscula, contatosDiaADia, etapasDoFunil, porcento } from "@/lib/rondaDiaria";
import { useNumerosRonda } from "./consultas";

type Barra = { rotulo: string; valor: number; detalhe: string };

/** Um gráfico com a pergunta (ou a conclusão) no título e o resumo para o leitor de tela. */
function Grafico({ titulo, resumo, children }: { titulo: string; resumo: string; children: React.ReactNode }) {
  return (
    <figure className="min-w-0 space-y-2 rounded-lg border bg-card p-3">
      <figcaption className="text-sm font-semibold text-foreground">{titulo}</figcaption>
      <div role="img" aria-label={resumo}>
        {children}
      </div>
    </figure>
  );
}

/** Barras deitadas, com o rótulo à esquerda e o número (e o detalhe) escrito na ponta. */
function BarrasDeitadas({ dados, cor }: { dados: Barra[]; cor: string }) {
  return (
    <ResponsiveContainer width="100%" height={dados.length * 38 + 12}>
      <BarChart data={dados} layout="vertical" margin={{ top: 4, right: 96, bottom: 4, left: 0 }}>
        <XAxis type="number" hide allowDecimals={false} />
        <YAxis type="category" dataKey="rotulo" width={120} tick={{ fontSize: 12, fill: "hsl(var(--muted-foreground))" }} tickLine={false} axisLine={false} />
        <Bar dataKey="valor" fill={cor} radius={[0, 4, 4, 0]} isAnimationActive={false}>
          <LabelList
            dataKey="detalhe"
            content={({ x, y, width, height, value }) => (
              <text x={Number(x) + Number(width) + 6} y={Number(y) + Number(height) / 2} dominantBaseline="middle" fontSize={12} fill="hsl(var(--foreground))">
                {value}
              </text>
            )}
          />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

const Vazio = ({ texto }: { texto: string }) => <p className="py-6 text-center text-xs text-muted-foreground">{texto}</p>;

/**
 * A aba "Resultados" da Ronda (01/12/2026): o período de 7 ou 30 dias, com
 * cada gráfico respondendo uma pergunta do gestor. Os números vêm de
 * `numeros_ronda_academia`, com o RLS de quem pede: o professor vê os itens
 * dele e os gerais.
 */
export function ResultadosRonda({ organizationId }: { organizationId: string }) {
  const [dias, setDias] = useState<7 | 30>(30);
  const numeros = useNumerosRonda(organizationId, dias);
  const ids = (numeros.data?.por_pessoa ?? []).map((p) => p.user_id);
  const nomes = useQuery({
    queryKey: ["ronda-nomes-da-equipe", organizationId, ids.join(",")],
    enabled: ids.length > 0,
    queryFn: () => nomesDosUsuarios(ids),
  });

  const seletor = (
    <div className="flex gap-1" role="group" aria-label="Período">
      {([7, 30] as const).map((d) => (
        <button
          key={d}
          type="button"
          aria-pressed={dias === d}
          onClick={() => setDias(d)}
          className={`rounded-md px-2.5 py-1 text-xs ${dias === d ? "bg-primary/15 font-medium text-foreground" : "text-muted-foreground hover:bg-muted"}`}
        >
          {d} dias
        </button>
      ))}
    </div>
  );

  if (numeros.isLoading) {
    return (
      <p className="py-10 text-sm text-muted-foreground" role="status">
        Carregando os resultados…
      </p>
    );
  }
  if (numeros.isError || !numeros.data) {
    return <ErroAoCarregar oQue="os resultados" onTentarDeNovo={() => void numeros.refetch()} tentando={numeros.isFetching} />;
  }

  const n = numeros.data;
  const funil = etapasDoFunil(n.funil);
  const conversaoTotal = porcento(n.funil.matriculados, n.funil.novos);
  const porDia = contatosDiaADia(n.contatos_por_dia, numeros.inicio, numeros.fim);
  const totalContatos = porDia.reduce((t, d) => t + d.total, 0);
  const motivos: Barra[] = n.motivos_perda.map((m) => ({ rotulo: comMaiuscula(m.motivo), valor: Number(m.total), detalhe: String(m.total) }));
  const objecoes: Barra[] = n.objecoes.map((o) => ({ rotulo: comMaiuscula(o.objecao), valor: Number(o.total), detalhe: String(o.total) }));
  const origens: Barra[] = n.origens.map((o) => ({
    rotulo: comMaiuscula(o.origem),
    valor: Number(o.total),
    detalhe: `${o.total} · ${porcento(Number(o.matriculados), Number(o.total)) ?? 0}% alunos`,
  }));
  const melhorOrigem = [...n.origens].filter((o) => Number(o.matriculados) > 0).sort((a, b) => Number(b.matriculados) / Number(b.total) - Number(a.matriculados) / Number(a.total))[0];
  const pessoas = n.por_pessoa.map((p) => ({ ...p, nome: nomes.data?.get(p.user_id) ?? "Equipe" }));
  const quemMais = pessoas[0];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          {formatarDataBR(numeros.inicio)} a {formatarDataBR(numeros.fim)} · Objetivo do dia cumprido em {n.objetivo.feitos} de {n.objetivo.total} itens
          {n.objetivo.total ? ` (${porcento(n.objetivo.feitos, n.objetivo.total)}%)` : ""}
        </p>
        {seletor}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Grafico
          titulo={n.funil.novos ? `De ${n.funil.novos} interessados, ${n.funil.matriculados} viraram alunos (${conversaoTotal}%)` : "Quantos interessados viraram alunos?"}
          resumo={funil.map((e) => `${e.etapa}: ${e.total}${e.conversao === null ? "" : `, ${e.conversao}% da etapa anterior`}`).join("; ")}
        >
          {n.funil.novos ? (
            <BarrasDeitadas
              cor="hsl(var(--primary))"
              dados={funil.map((e) => ({ rotulo: e.etapa, valor: e.total, detalhe: e.conversao === null ? String(e.total) : `${e.total} · ${e.conversao}%` }))}
            />
          ) : (
            <Vazio texto="Nenhum interessado entrou no período." />
          )}
          <p className="text-[11px] text-muted-foreground">Os interessados que entraram no período. A porcentagem é sobre a etapa anterior.</p>
        </Grafico>

        <Grafico
          titulo={`${totalContatos} contatos registrados, ${decimal(totalContatos / porDia.length)} por dia`}
          resumo={porDia.map((d) => `${formatarDataBR(d.dia, { day: "2-digit", month: "2-digit" })}: ${d.total}`).join("; ")}
        >
          <ResponsiveContainer width="100%" height={180}>
            <LineChart data={porDia.map((d) => ({ ...d, rotulo: formatarDataBR(d.dia, { day: "2-digit", month: "2-digit" }) }))} margin={{ top: 8, right: 8, bottom: 0, left: -24 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis dataKey="rotulo" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} interval="preserveStartEnd" />
              <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
              <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", fontSize: 12 }} formatter={(v) => [v, "Contatos"]} />
              <Line type="linear" dataKey="total" stroke="hsl(var(--primary))" strokeWidth={2} dot={false} isAnimationActive={false} />
            </LineChart>
          </ResponsiveContainer>
        </Grafico>
      </div>

      <figure className="min-w-0 space-y-2 rounded-lg border bg-card p-3">
        <figcaption className="text-sm font-semibold text-foreground">
          {quemMais ? `Quem mais falou com as pessoas: ${quemMais.nome} (${quemMais.contatos} contatos)` : "Quem da equipe trabalhou a Ronda?"}
        </figcaption>
        {nomes.isError ? (
          <ErroAoCarregar oQue="os nomes da equipe" onTentarDeNovo={() => void nomes.refetch()} tentando={nomes.isFetching} />
        ) : pessoas.length === 0 ? (
          <Vazio texto="Ninguém registrou contato nem fechou item no período." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[30rem] text-sm text-muted-foreground">
              <thead>
                <tr className="text-xs">
                  <th scope="col" className="pb-1 text-left font-medium">Pessoa</th>
                  <th scope="col" className="px-2 pb-1 text-right font-medium">Contatos</th>
                  <th scope="col" className="px-2 pb-1 text-right font-medium">Itens feitos</th>
                  <th scope="col" className="px-2 pb-1 text-right font-medium">Objetivo próprio</th>
                  <th scope="col" className="pl-2 pb-1 text-right font-medium">Matrículas</th>
                </tr>
              </thead>
              <tbody>
                {pessoas.map((p) => (
                  <tr key={p.user_id} className="border-t">
                    <th scope="row" className="py-1.5 pr-3 text-left font-normal text-foreground">{p.nome}</th>
                    <td className="px-2 text-right tabular-nums">{p.contatos}</td>
                    <td className="px-2 text-right tabular-nums">{p.feitos}</td>
                    <td className="px-2 text-right tabular-nums">{p.proprios ? `${p.proprios_feitos} de ${p.proprios} (${porcento(p.proprios_feitos, p.proprios)}%)` : "—"}</td>
                    <td className="pl-2 text-right tabular-nums">{p.matriculas}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="text-[11px] text-muted-foreground">
          Itens feitos: os da Ronda que a pessoa fechou com um contato. Objetivo próprio: os itens que eram dela (o professor de referência). Matrículas: os interessados dela que viraram alunos no período.
        </p>
      </figure>

      <div className="grid gap-4 lg:grid-cols-2">
        <Grafico
          titulo={motivos[0] ? `Por que não fecharam: ${motivos[0].rotulo} lidera (${motivos[0].valor})` : "Por que os interessados não fecharam?"}
          resumo={motivos.map((m) => `${m.rotulo}: ${m.valor}`).join("; ") || "Nenhuma perda no período"}
        >
          {motivos.length ? <BarrasDeitadas cor="hsl(var(--muted-foreground))" dados={motivos} /> : <Vazio texto="Nenhum interessado perdido no período." />}
        </Grafico>
        <Grafico
          titulo={objecoes[0] ? `A objeção mais ouvida: ${objecoes[0].rotulo} (${objecoes[0].valor})` : "Quais objeções a equipe mais ouve?"}
          resumo={objecoes.map((o) => `${o.rotulo}: ${o.valor}`).join("; ") || "Nenhuma objeção no período"}
        >
          {objecoes.length ? <BarrasDeitadas cor="hsl(var(--muted-foreground))" dados={objecoes} /> : <Vazio texto="Nenhuma objeção registrada no período." />}
        </Grafico>
      </div>

      <Grafico
        titulo={melhorOrigem ? `A origem que mais converte: ${comMaiuscula(melhorOrigem.origem)} (${porcento(Number(melhorOrigem.matriculados), Number(melhorOrigem.total))}% viraram alunos)` : "De onde vêm os interessados, e quais viram alunos?"}
        resumo={origens.map((o) => `${o.rotulo}: ${o.detalhe}`).join("; ") || "Nenhum interessado no período"}
      >
        {origens.length ? <BarrasDeitadas cor="hsl(var(--primary))" dados={origens} /> : <Vazio texto="Nenhum interessado entrou no período." />}
        <p className="text-[11px] text-muted-foreground">Os interessados que entraram no período, por origem, e quantos deles já são alunos.</p>
      </Grafico>
    </div>
  );
}
