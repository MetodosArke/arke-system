import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { ErroAoCarregar } from "@/components/ErroAoCarregar";
import { formatarDataBR } from "@/lib/dataBrasilia";
import { rotuloCanal, rotuloResultado } from "@/lib/rondaArkefit";

type Contato = {
  id: string;
  canal: string;
  resultado: string;
  objecao: string | null;
  agendado_para: string | null;
  apresentacao_em: string | null;
  comentario: string;
  created_at: string;
};

const DATA_HORA: Intl.DateTimeFormatOptions = { day: "2-digit", month: "2-digit", year: "2-digit", hour: "2-digit", minute: "2-digit" };

/** O histórico de contatos de um lead, academia ou aluno (`contatos_comerciais`, pelo RLS), com as objeções. */
export function HistoricoContatos({ coluna, id }: { coluna: "lead_id" | "organization_id" | "aluno_id"; id: string }) {
  const historico = useQuery({
    queryKey: ["crm-contatos", coluna, id],
    queryFn: async (): Promise<Contato[]> => {
      const { data, error } = await supabase
        .from("contatos_comerciais")
        .select("id, canal, resultado, objecao, agendado_para, apresentacao_em, comentario, created_at")
        .eq(coluna, id)
        .order("created_at", { ascending: false })
        .limit(200);
      if (error) throw error;
      return data ?? [];
    },
  });
  const contatos = historico.data ?? [];
  const objecoes = contatos.filter((c) => c.resultado === "objecao" && c.objecao);

  return (
    <div className="space-y-2">
      <p className="text-sm font-semibold text-foreground">Histórico de contatos</p>
      {historico.isLoading ? (
        <p className="text-sm text-muted-foreground" role="status">
          Carregando o histórico…
        </p>
      ) : historico.isError ? (
        <ErroAoCarregar oQue="o histórico" onTentarDeNovo={() => void historico.refetch()} tentando={historico.isFetching} />
      ) : !contatos.length ? (
        <p className="text-sm text-muted-foreground">Nenhum contato registrado ainda.</p>
      ) : (
        <ul className="space-y-1 text-sm">
          {contatos.map((c) => (
            <li key={c.id} className="rounded-md bg-muted/40 p-2">
              <span className="text-xs text-muted-foreground">
                {formatarDataBR(c.created_at, DATA_HORA)} · {rotuloCanal(c.canal)} · {rotuloResultado(c.resultado)}
                {c.agendado_para ? ` para ${formatarDataBR(c.agendado_para, DATA_HORA)}` : ""}
                {c.apresentacao_em ? ` para ${formatarDataBR(c.apresentacao_em, DATA_HORA)}` : ""}
              </span>
              <p className="whitespace-pre-wrap text-foreground">{c.comentario}</p>
            </li>
          ))}
        </ul>
      )}
      {objecoes.length > 0 && (
        <>
          <p className="pt-2 text-sm font-semibold text-foreground">Objeções</p>
          <ul className="list-disc space-y-1 pl-5 text-sm text-foreground">
            {objecoes.map((o) => (
              <li key={o.id}>{o.objecao}</li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
