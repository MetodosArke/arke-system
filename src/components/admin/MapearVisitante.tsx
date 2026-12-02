import { Suspense, useState } from "react";
import { ScanLine } from "lucide-react";
import { todasAsLinhas } from "@/lib/paginar";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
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
import { paginaPreguicosa } from "@/lib/carregamentoPreguicoso";
import { COLUNAS_LEITURA_GRAVADA, deLinha } from "@/lib/leituraPostural";
import { LeituraGravadaEquipe } from "@/components/admin/postural/LeituraPosturalAba";

// A captura traz o motor (e, por ele, o MediaPipe): só baixa quando a pessoa abre.
const CapturaPostural = paginaPreguicosa(() => import("@/components/admin/postural/CapturaPostural"));

/**
 * A Leitura Postural do visitante (01/12/2026): a mesma captura da avaliação
 * física, no lead, sem foto guardada. O visitante aceita pelo botão "Começar
 * as fotos"; o banco carimba o aceite e recusa o lead sem Mapa de adulto.
 */
function LeituraPosturalDoLead({
  leadId,
  organizationId,
  academia,
  onFim,
  onOcupado,
}: {
  leadId: string;
  organizationId: string;
  academia: string;
  onFim: () => void;
  onOcupado?: (ocupado: boolean) => void;
}) {
  const queryClient = useQueryClient();
  return (
    <Suspense
      fallback={
        <p className="py-4 text-center text-sm text-muted-foreground" role="status">
          Abrindo a captura...
        </p>
      }
    >
      <CapturaPostural
        leadId={leadId}
        academia={academia}
        organizationId={organizationId}
        avaliacaoId={null}
        alturaCm={null}
        fotosAutorizadas={false}
        onOcupado={onOcupado}
        onCancelar={onFim}
        onConcluir={() => {
          void queryClient.invalidateQueries({ queryKey: ["relatorio-mapa-leitura", "lead_id", leadId] });
          void queryClient.invalidateQueries({ queryKey: ["leituras-posturais-lead", leadId] });
          onFim();
        }}
      />
    </Suspense>
  );
}

/**
 * "Mapear visitante", no Funil: a recepção (ou qualquer pessoa da equipe)
 * passa o aparelho ao visitante, que preenche nome e telefone, toca em
 * "Começar" (o aceite) e responde a Essencial. Grava o lead e o Mapa
 * (`mapear_visitante`), e o lead entra na Ronda de hoje. Depois do Mapa,
 * quem atende a saúde pode fazer ali mesmo a Leitura Postural do visitante.
 */
export function MapearVisitante({
  aberto,
  onFechar,
  organizationId,
  academia,
  veSaude,
  onGravado,
}: {
  aberto: boolean;
  onFechar: () => void;
  organizationId: string;
  academia: string;
  /** Quem atende a saúde: depois do Mapa, a Leitura Postural do visitante. */
  veSaude: boolean;
  onGravado: () => void;
}) {
  const { toast } = useToast();
  const [nome, setNome] = useState("");
  const [telefone, setTelefone] = useState("");
  const [versao, setVersao] = useState(0);
  // Depois do Mapa gravado: o lead, para a Leitura Postural, e se ela está aberta.
  const [gravado, setGravado] = useState<{ leadId: string; nome: string } | null>(null);
  const [postural, setPostural] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const fechar = () => {
    setGravado(null);
    setPostural(false);
    onFechar();
  };

  const gravar = useMutation({
    mutationFn: async (d: { nome: string; telefone: string; respostas: Respostas }) => {
      const { caminho, conquista } = caminhoEConquista(d.respostas);
      const { data, error } = await supabase.rpc("mapear_visitante", {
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
      return { leadId: (data as { lead_id: string }).lead_id, nome: d.nome.trim() };
    },
    onSuccess: (r) => {
      toast({ title: "Visitante mapeado", description: "O lead está no Funil e na Ronda de hoje." });
      setNome("");
      setTelefone("");
      setVersao((v) => v + 1);
      onGravado();
      if (veSaude) setGravado(r);
      else onFechar();
    },
  });

  return (
    <Dialog open={aberto} onOpenChange={(v) => !v && !gravar.isPending && !ocupado && fechar()}>
      <DialogContent className="max-h-[90vh] max-w-xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{gravado ? `Leitura Postural · ${gravado.nome}` : "Mapear visitante"}</DialogTitle>
        </DialogHeader>
        {gravado && postural && (
          <LeituraPosturalDoLead leadId={gravado.leadId} organizationId={organizationId} academia={academia} onFim={fechar} onOcupado={setOcupado} />
        )}
        {gravado && !postural && (
          <div className="space-y-3">
            <p className="text-sm">
              Mapa gravado. Quer fazer agora a Leitura Postural do visitante? São quatro fotos lidas neste aparelho, e nenhuma foto fica guardada.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => setPostural(true)}>
                <ScanLine className="mr-1.5 h-4 w-4" aria-hidden="true" /> Fazer a Leitura Postural
              </Button>
              <Button variant="ghost" onClick={fechar}>
                Agora não
              </Button>
            </div>
          </div>
        )}
        {!gravado && (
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
        )}
      </DialogContent>
    </Dialog>
  );
}

/**
 * As leituras posturais do lead, com a conferência de cada achado (concordo /
 * não concordo): a feita no balcão e a que a própria pessoa fez pelo link do
 * Mapa (autoleitura, 01/12/2026). Quem lê, o RLS decide (quem atende a saúde).
 */
function LeiturasDoLead({ leadId }: { leadId: string }) {
  const leituras = useQuery({
    queryKey: ["leituras-posturais-lead", leadId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("leituras_posturais")
        .select(COLUNAS_LEITURA_GRAVADA)
        .eq("lead_id", leadId)
        .order("feita_em", { ascending: false })
        .limit(10);
      if (error) throw error;
      return (data ?? []).map((l) => deLinha(l as Parameters<typeof deLinha>[0]));
    },
  });
  if (leituras.isLoading) {
    return (
      <p className="text-sm text-muted-foreground" role="status">
        Carregando as leituras...
      </p>
    );
  }
  if (leituras.error) return <ErroAoCarregar oQue="as leituras posturais" onTentarDeNovo={() => void leituras.refetch()} />;
  if (!leituras.data?.length) return null;
  return (
    <div className="space-y-2">
      <p className="text-xs font-semibold text-muted-foreground">Leitura postural</p>
      {leituras.data.map((l, i, todas) => (
        <LeituraGravadaEquipe key={l.id} leitura={l} anterior={todas[i + 1] ?? null} />
      ))}
    </div>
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

/**
 * O Mapa do lead: quem atende a saúde vê o resultado, faz a Leitura Postural e
 * tira o relatório para a pessoa; a recepção, a data e o caminho.
 */
export function MapaDoLead({
  mapa,
  veSaude,
  nome,
  academia,
  organizationId,
}: {
  mapa: MapaLinha;
  veSaude: boolean;
  nome?: string;
  academia: string;
  organizationId: string;
}) {
  const respostas = useRespostasDoMapa(mapa.id, veSaude);
  const [postural, setPostural] = useState(false);
  if (postural && mapa.lead_id) {
    return <LeituraPosturalDoLead leadId={mapa.lead_id} organizationId={organizationId} academia={academia} onFim={() => setPostural(false)} />;
  }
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
      {veSaude && respostas.data && (
        <ResultadoMapa
          respostas={respostas.data}
          nome={nome}
          respondidoEm={mapa.respondido_em}
          tamanho={mapa.tamanho}
          academia={academia}
          alvoLeitura={mapa.lead_id ? { lead_id: mapa.lead_id } : undefined}
          chamada={{ tipo: "academia", organizationId }}
        />
      )}
      {veSaude && mapa.lead_id && <LeiturasDoLead leadId={mapa.lead_id} />}
      {veSaude && mapa.lead_id && (
        <Button variant="outline" size="sm" onClick={() => setPostural(true)}>
          <ScanLine className="mr-1.5 h-4 w-4" aria-hidden="true" /> Fazer a Leitura Postural
        </Button>
      )}
    </div>
  );
}
