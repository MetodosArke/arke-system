import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { ErroAoCarregar } from "@/components/ErroAoCarregar";
import { FRENTES } from "@/lib/crmComercial";
import { diaBrasilia, hojeBrasilia } from "@/lib/dataBrasilia";
import { decimal, reais } from "@/lib/numeros";
import { CANAIS_COMERCIAIS, combinarNumeros, numerosDoDia, type LinhaNumeros } from "@/lib/rondaArkefit";
import type { Responsavel } from "@/components/superadmin/comercial/useResponsaveis";

function Caixa({ rotulo, valor, detalhe }: { rotulo: string; valor: string | number; detalhe?: string }) {
  return (
    <div className="rounded-lg border bg-card px-4 py-3">
      <p className="text-xs text-muted-foreground">{rotulo}</p>
      <p className="text-2xl font-semibold tabular-nums text-foreground">{valor}</p>
      {detalhe && <p className="text-[11px] text-muted-foreground">{detalhe}</p>}
    </div>
  );
}

const linhaDaTabela = (rotulo: string, n: ReturnType<typeof combinarNumeros>) => (
  <tr key={rotulo} className="border-t">
    <th scope="row" className="py-1.5 pr-3 text-left font-normal text-foreground">
      {rotulo}
    </th>
    <td className="px-2 text-right tabular-nums">{n.leadsNovos}</td>
    <td className="px-2 text-right tabular-nums">{n.apresentacoes}</td>
    <td className="px-2 text-right tabular-nums">{n.ganhos}</td>
    <td className="px-2 text-right tabular-nums">{n.conversao === null ? "—" : `${n.conversao}%`}</td>
    <td className="px-2 text-right tabular-nums">{reais(n.receitaNova)}</td>
    <td className="pl-2 text-right tabular-nums">{n.diasAteGanho === null ? "—" : `${decimal(n.diasAteGanho)} d`}</td>
  </tr>
);

/**
 * Os números do topo da Ronda da ArkeFit: hoje (o objetivo do dia e os
 * contatos por canal) e o período de 7 ou 30 dias, por frente e por
 * responsável (`numeros_crm_arkefit`, com o RLS de quem pede, somados por
 * `combinarNumeros`). O período é da área Comercial.
 */
export function NumerosRonda({
  itens,
  contatosHoje,
  comPeriodo,
  responsaveis,
}: {
  itens: { feito_em: string | null }[];
  contatosHoje: { canal: string }[];
  comPeriodo: boolean;
  responsaveis: Responsavel[];
}) {
  const [dias, setDias] = useState<7 | 30>(7);
  const hoje = numerosDoDia(itens, contatosHoje);
  const fim = hojeBrasilia();
  const inicio = diaBrasilia(-(dias - 1));

  const periodo = useQuery({
    queryKey: ["crm-numeros", inicio, fim],
    enabled: comPeriodo,
    queryFn: async (): Promise<LinhaNumeros[]> => {
      const { data, error } = await supabase.rpc("numeros_crm_arkefit", { _inicio: inicio, _fim: fim });
      if (error) throw error;
      return (data ?? []) as LinhaNumeros[];
    },
  });
  const linhas = periodo.data ?? [];
  const total = combinarNumeros(linhas, {});
  const comResponsavel = [...new Set(linhas.map((l) => l.responsavel_id))];
  const nome = (id: string | null) => (id ? (responsaveis.find((r) => r.user_id === id)?.nome ?? "Equipe ArkeFit") : "Sem responsável");

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Caixa rotulo="Objetivo do dia" valor={`${hoje.feitos} de ${hoje.total}`} detalhe="itens da Ronda feitos hoje" />
        <div className="col-span-1 rounded-lg border bg-card px-4 py-3 lg:col-span-3">
          <p className="text-xs text-muted-foreground">Contatos de hoje por canal</p>
          <ul className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm">
            {CANAIS_COMERCIAIS.map((c) => (
              <li key={c.id} className="text-foreground">
                {c.rotulo} <span className="font-semibold tabular-nums">{hoje.porCanal[c.id]}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {comPeriodo && (
        <div className="space-y-2 rounded-lg border bg-card p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold text-foreground">No período</p>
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
          </div>
          {periodo.isLoading ? (
            <p className="text-sm text-muted-foreground" role="status">
              Carregando os números…
            </p>
          ) : periodo.isError ? (
            <ErroAoCarregar oQue="os números" onTentarDeNovo={() => void periodo.refetch()} tentando={periodo.isFetching} />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[34rem] text-sm text-muted-foreground">
                <thead>
                  <tr className="text-xs">
                    <th scope="col" className="pb-1 text-left font-medium">
                      &nbsp;
                    </th>
                    <th scope="col" className="px-2 pb-1 text-right font-medium">Leads novos</th>
                    <th scope="col" className="px-2 pb-1 text-right font-medium">Apresentações</th>
                    <th scope="col" className="px-2 pb-1 text-right font-medium">Ganhos</th>
                    <th scope="col" className="px-2 pb-1 text-right font-medium">Conversão</th>
                    <th scope="col" className="px-2 pb-1 text-right font-medium">Receita nova/mês</th>
                    <th scope="col" className="pl-2 pb-1 text-right font-medium">Novo → ganho</th>
                  </tr>
                </thead>
                <tbody>
                  {linhaDaTabela("Todas as frentes", total)}
                  {FRENTES.map((f) => linhaDaTabela(f.rotulo, combinarNumeros(linhas, { frente: f.id })))}
                  {comResponsavel.map((id) => linhaDaTabela(nome(id), combinarNumeros(linhas, { responsavel: id })))}
                </tbody>
              </table>
            </div>
          )}
          <p className="text-[11px] text-muted-foreground">
            Conversão: ganhos sobre os leads que saíram do aberto no período. Receita nova: o valor mensal dos ganhos, quando foi anotado.
          </p>
        </div>
      )}
    </div>
  );
}
