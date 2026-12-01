import { useState } from "react";
import { todasAsLinhas } from "@/lib/paginar";
import { useMutation, useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ErroAoCarregar } from "@/components/ErroAoCarregar";
import { QuestionarioMapa } from "@/components/mapa/QuestionarioMapa";
import { ResultadoMapa } from "@/components/mapa/ResultadoMapa";
import { COLUNAS_MAPA, useRespostasDoMapa, type MapaLinha } from "@/components/mapa/consultasMapa";
import { perguntasDoTamanho } from "@/lib/mapa/conteudo";
import { caminhoEConquista, type Respostas } from "@/lib/mapa/calculo";
import { formatarDataBR } from "@/lib/dataBrasilia";
import { mensagemDoBanco } from "@/lib/erroDoBanco";

/**
 * "Mapear visitante", no Funil: a recepção (ou qualquer pessoa da equipe)
 * passa o aparelho ao visitante, que preenche nome e telefone, toca em
 * "Começar" (o aceite) e responde a Essencial. Grava o lead e o Mapa
 * (`mapear_visitante`), e o lead entra na Ronda de hoje.
 */
export function MapearVisitante({
  aberto,
  onFechar,
  organizationId,
  academia,
  onGravado,
}: {
  aberto: boolean;
  onFechar: () => void;
  organizationId: string;
  academia: string;
  onGravado: () => void;
}) {
  const { toast } = useToast();
  const [nome, setNome] = useState("");
  const [telefone, setTelefone] = useState("");
  const [versao, setVersao] = useState(0);

  const gravar = useMutation({
    mutationFn: async (d: { nome: string; telefone: string; respostas: Respostas }) => {
      const { caminho, conquista } = caminhoEConquista(d.respostas);
      const { error } = await supabase.rpc("mapear_visitante", {
        _organization_id: organizationId,
        _nome: d.nome,
        _telefone: d.telefone,
        _respostas: d.respostas,
        _caminho: caminho ?? "",
        _primeira_conquista: conquista ?? (null as unknown as number),
        _faixa_idade: (d.respostas["1"] as number[])[0],
        _primeiro_check: 30,
      });
      if (error) throw new Error(mensagemDoBanco(error, "Não foi possível gravar o Mapa do visitante."));
    },
    onSuccess: () => {
      toast({ title: "Visitante mapeado", description: "O lead está no Funil e na Ronda de hoje." });
      setNome("");
      setTelefone("");
      setVersao((v) => v + 1);
      onGravado();
      onFechar();
    },
  });

  return (
    <Dialog open={aberto} onOpenChange={(v) => !v && !gravar.isPending && onFechar()}>
      <DialogContent className="max-h-[90vh] max-w-xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Mapear visitante</DialogTitle>
        </DialogHeader>
        <QuestionarioMapa
          key={versao}
          perguntas={perguntasDoTamanho("essencial")}
          academia={academia}
          podeComecar={nome.trim().length >= 2}
          antesDeComecar={
            <div className="space-y-3">
              <div className="space-y-1">
                <Label htmlFor="visitante-nome">Nome do visitante</Label>
                <Input id="visitante-nome" value={nome} onChange={(e) => setNome(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="visitante-telefone">Telefone com DDD</Label>
                <Input id="visitante-telefone" type="tel" value={telefone} onChange={(e) => setTelefone(e.target.value)} />
              </div>
              <p className="text-xs text-muted-foreground">Passe o aparelho ao visitante: é ele quem toca em "Começar".</p>
            </div>
          }
          enviando={gravar.isPending}
          erro={gravar.error?.message ?? null}
          rotuloEnviar="Gravar o Mapa"
          onEnviar={(respostas) => gravar.mutate({ nome, telefone, respostas })}
        />
      </DialogContent>
    </Dialog>
  );
}

/** Os leads da academia que têm Mapa, para o selo "Mapeado" no Funil. */
export function useMapasDosLeads(organizationId: string | undefined) {
  return useQuery({
    queryKey: ["mapas-dos-leads", organizationId],
    enabled: !!organizationId,
    queryFn: async (): Promise<Map<string, MapaLinha>> => {
      // Todas as linhas: acima de mil, a API corta sem avisar e o selo sumia.
      const data = await todasAsLinhas<MapaLinha>((de, ate) =>
        supabase
          .from("mapas")
          .select(COLUNAS_MAPA)
          .eq("organization_id", organizationId!)
          .not("lead_id", "is", null)
          .order("respondido_em", { ascending: false })
          .order("id")
          .range(de, ate) as unknown as PromiseLike<{ data: MapaLinha[] | null; error: { message: string } | null }>
      );
      const porLead = new Map<string, MapaLinha>();
      for (const m of data) if (m.lead_id && !porLead.has(m.lead_id)) porLead.set(m.lead_id, m);
      return porLead;
    },
  });
}

/** O Mapa do lead: quem atende a saúde vê o resultado; a recepção, a data e o caminho. */
export function MapaDoLead({ mapa, veSaude, nome }: { mapa: MapaLinha; veSaude: boolean; nome?: string }) {
  const respostas = useRespostasDoMapa(mapa.id, veSaude);
  return (
    <div className="space-y-2">
      <p className="text-sm">
        Mapa feito em {formatarDataBR(mapa.respondido_em)}
        {mapa.caminho && !veSaude ? ` · Caminho: ${mapa.caminho}` : ""}
      </p>
      {veSaude && respostas.isLoading && (
        <p className="text-sm text-muted-foreground" role="status">
          Carregando...
        </p>
      )}
      {veSaude && respostas.error && <ErroAoCarregar oQue="as respostas do Mapa" onTentarDeNovo={() => void respostas.refetch()} />}
      {veSaude && respostas.data && <ResultadoMapa respostas={respostas.data} nome={nome} respondidoEm={mapa.respondido_em} />}
    </div>
  );
}
