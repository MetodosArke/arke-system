import { Suspense, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeftRight, Camera, ThumbsDown, ThumbsUp, TrendingDown, TrendingUp, Minus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ErroAoCarregar } from "@/components/ErroAoCarregar";
import { DesenhoPostural } from "@/components/postural/DesenhoPostural";
import { useFotosPosturais } from "@/components/postural/useFotosPosturais";
import { EstimativaCorporal } from "./EstimativaCorporal";
import { formatarDataBR, hojeBrasilia } from "@/lib/dataBrasilia";
import { paginaPreguicosa } from "@/lib/carregamentoPreguicoso";
import {
  COLUNAS_LEITURA_GRAVADA,
  RODAPE_LEITURA,
  ROTULO_MEDIDA,
  ROTULO_VISTA,
  VISTAS,
  compararLeituras,
  deLinha,
  type Comparacao,
  type LeituraGravada,
} from "@/lib/leituraPostural";
import { VERSAO_CONSENTIMENTO_FOTOS_POSTURAL } from "@/lib/consentimentoFotosPostural";
import { mensagemDoBanco } from "@/lib/erroDoBanco";

// A captura traz o motor (e, por ele, o MediaPipe): só baixa quando a pessoa abre.
const CapturaPostural = paginaPreguicosa(() => import("./CapturaPostural"));

const ICONE: Record<Comparacao["situacao"], typeof Minus> = {
  igual: Minus,
  melhorou: TrendingDown,
  piorou: TrendingUp,
  mudou_lado: ArrowLeftRight,
};
const COR: Record<Comparacao["situacao"], string> = {
  igual: "text-muted-foreground",
  melhorou: "text-success",
  piorou: "text-warning",
  mudou_lado: "text-warning",
};

export function LeituraGravadaEquipe({
  leitura,
  anterior,
  estimativa = false,
}: {
  leitura: LeituraGravada;
  anterior: LeituraGravada | null;
  /** A estimativa corporal e a fita: só para a equipe da ArkeFit, na Visão Master (fase A, 02/12/2026). */
  estimativa?: boolean;
}) {
  const { data: fotos = {} } = useFotosPosturais(leitura);
  const comparacao = anterior
    ? compararLeituras(anterior.medidas, leitura.medidas).filter(
        (c) => c.relevante,
      )
    : [];
  const paraConferir = leitura.medidas.filter((m) => m.situacao !== "medida");
  return (
    <div className="space-y-3 rounded-lg border p-3">
      <div className="flex items-center justify-between">
        <span className="text-sm font-semibold">
          {formatarDataBR(leitura.feita_em)}
        </span>
        <span className="flex flex-wrap items-center justify-end gap-1.5 text-[11px] text-muted-foreground">
          {leitura.feita_por === null && (
            <Badge variant="outline" className="text-[10px]">
              Feita pela própria pessoa, pelo link do Mapa
            </Badge>
          )}
          Regra v{leitura.versao_regra}
        </span>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {VISTAS.filter((v) => leitura.pontos[v]).map((v) => (
          <DesenhoPostural
            key={v}
            leitura={leitura.pontos[v]!}
            imagem={fotos[v] ?? null}
            rotulo={`Leitura ${ROTULO_VISTA[v]}${fotos[v] ? ", com a foto" : ", só os pontos"}`}
          />
        ))}
      </div>
      <div className="space-y-1">
        <p className="text-xs font-semibold text-muted-foreground">Achados</p>
        {leitura.achados.length === 0 && (
          <p className="text-sm">Nenhuma medida fora do esperado.</p>
        )}
        {leitura.achados.map((a) => (
          <div key={a.chave} className="space-y-1">
            <p className="text-sm">{a.textoEquipe}</p>
            <ConferenciaDoAchado leitura={leitura} chave={a.chave} />
          </div>
        ))}
      </div>
      {paraConferir.length > 0 && (
        <div className="space-y-0.5">
          <p className="text-xs font-semibold text-muted-foreground">
            Para conferir
          </p>
          {paraConferir.map((m) => (
            <p key={m.chave} className="text-xs text-muted-foreground">
              {ROTULO_MEDIDA[m.chave]}: {m.motivo}
            </p>
          ))}
        </div>
      )}
      {leitura.descartados.length > 0 && (
        <p className="text-xs text-muted-foreground">
          Descartados pelo professor:{" "}
          {leitura.descartados
            .map((d) => `${d.textoEquipe}${d.motivo ? ` (${d.motivo})` : ""}`)
            .join("; ")}
        </p>
      )}
      {leitura.observacao && <p className="text-xs">{leitura.observacao}</p>}
      {comparacao.length > 0 && (
        <div className="space-y-1">
          <p className="text-xs font-semibold text-muted-foreground">
            Comparação com {formatarDataBR(anterior!.feita_em)}
          </p>
          {comparacao.map((c) => {
            const Icone = ICONE[c.situacao];
            return (
              <p
                key={c.chave}
                className={`flex items-start gap-1.5 text-xs ${COR[c.situacao]}`}
              >
                <Icone className="mt-0.5 h-3 w-3 shrink-0" aria-hidden="true" />{" "}
                {c.textoEquipe}
              </p>
            );
          })}
        </div>
      )}
      {estimativa && <EstimativaCorporal leituraId={leitura.id} organizationId={leitura.organization_id} silhueta={leitura.silhueta} />}
      <p className="text-[11px] text-muted-foreground">{RODAPE_LEITURA}</p>
    </div>
  );
}

type Conferencia = { chave: string; veredito: string; comentario: string | null };

/**
 * A calibração do leitor (Módulo Parceiro, 01/12/2026): o profissional
 * concorda ou não com o achado, com um comentário opcional. Sem foto e sem
 * pontos novos; a organização e a versão da regra vêm da leitura, pelo banco.
 */
function ConferenciaDoAchado({ leitura, chave }: { leitura: LeituraGravada; chave: string }) {
  const queryClient = useQueryClient();
  const [comentario, setComentario] = useState<string | null>(null);
  const conferencias = useQuery({
    queryKey: ["conferencias-posturais", leitura.id],
    queryFn: async () => {
      const { data, error } = await supabase.from("conferencias_posturais").select("chave, veredito, comentario").eq("leitura_id", leitura.id);
      if (error) throw error;
      return (data ?? []) as Conferencia[];
    },
  });
  const atual = (conferencias.data ?? []).find((c) => c.chave === chave) ?? null;
  const votar = useMutation({
    mutationFn: async (v: { veredito: "concordo" | "nao_concordo"; comentario: string }) => {
      const { error } = await supabase.from("conferencias_posturais").upsert(
        {
          leitura_id: leitura.id,
          chave,
          veredito: v.veredito,
          comentario: v.comentario.trim() || null,
          organization_id: leitura.organization_id,
          versao_regra: leitura.versao_regra,
        },
        { onConflict: "leitura_id,chave" },
      );
      if (error) throw new Error(mensagemDoBanco(error, "Não foi possível guardar a conferência."));
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["conferencias-posturais", leitura.id] }),
  });
  if (conferencias.error) return <p className="text-xs text-muted-foreground">Não foi possível ler a conferência deste achado.</p>;
  const texto = comentario ?? atual?.comentario ?? "";
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <Button
        size="sm"
        variant={atual?.veredito === "concordo" ? "default" : "outline"}
        className="h-7 px-2 text-xs"
        aria-pressed={atual?.veredito === "concordo"}
        disabled={votar.isPending}
        onClick={() => votar.mutate({ veredito: "concordo", comentario: texto })}
      >
        <ThumbsUp className="mr-1 h-3 w-3" aria-hidden /> Concordo
      </Button>
      <Button
        size="sm"
        variant={atual?.veredito === "nao_concordo" ? "default" : "outline"}
        className="h-7 px-2 text-xs"
        aria-pressed={atual?.veredito === "nao_concordo"}
        disabled={votar.isPending}
        onClick={() => votar.mutate({ veredito: "nao_concordo", comentario: texto })}
      >
        <ThumbsDown className="mr-1 h-3 w-3" aria-hidden /> Não concordo
      </Button>
      <input
        aria-label="Comentário sobre o achado (opcional)"
        placeholder="Comentário (opcional)"
        maxLength={300}
        className="h-7 min-w-0 flex-1 rounded-md border bg-background px-2 text-xs"
        value={texto}
        onChange={(e) => setComentario(e.target.value)}
      />
      {votar.error && <span className="text-xs text-destructive">{(votar.error as Error).message}</span>}
    </div>
  );
}

/**
 * A Leitura Postural na avaliação física: o histórico, a última leitura com
 * a comparação (inclusive o que piorou, para a conversa) e a captura nova.
 * Lança quem lança avaliação física; com o Método, o mentor, pela mentoria.
 */
export default function LeituraPosturalAba({
  alunoId,
  organizationId,
  onOcupado,
  visaoMaster = false,
}: {
  alunoId: string;
  organizationId: string;
  /** Aberta pela Visão Master: a equipe da ArkeFit também vê a estimativa corporal da leitura. */
  visaoMaster?: boolean;
  /** Repassado à captura: enquanto as fotos sobem, o diálogo não fecha. */
  onOcupado?: (ocupado: boolean) => void;
}) {
  const queryClient = useQueryClient();
  const [capturando, setCapturando] = useState(false);

  const {
    data: leituras = [],
    isLoading,
    error,
    refetch,
    isFetching,
  } = useQuery({
    queryKey: ["leituras-posturais", alunoId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("leituras_posturais")
        .select(COLUNAS_LEITURA_GRAVADA)
        .eq("aluno_id", alunoId)
        .order("feita_em", { ascending: false })
        .limit(20);
      if (error) throw error;
      return (data ?? []).map(deLinha);
    },
  });

  // Antes de montar a captura, três respostas: a avaliação física de hoje (a
  // leitura aponta para ela) e a altura mais recente (a escala da silhueta);
  // a autorização das fotos (a caixa "guardar as fotos" nasce dela); e a
  // liberação de idade e saúde (o menor sem ela ouvia a recusa só ao salvar).
  // Consulta que falha não vira "não autorizado": a captura não abre.
  const avaliacoesQ = useQuery({
    queryKey: ["avaliacoes-fisicas-postural", alunoId],
    enabled: capturando,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("avaliacoes_fisicas")
        .select("id, data_avaliacao, altura_cm, peso_kg")
        .eq("aluno_id", alunoId)
        .order("data_avaliacao", { ascending: false })
        .limit(10);
      if (error) throw error;
      return data ?? [];
    },
  });

  const autorizacaoQ = useQuery({
    queryKey: ["consentimento-fotos-postural-equipe", alunoId],
    enabled: capturando,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("aluno_consentimento_fotos_postural")
        .select("id")
        .eq("aluno_id", alunoId)
        .eq("versao_texto", VERSAO_CONSENTIMENTO_FOTOS_POSTURAL)
        .is("revogado_em", null)
        .limit(1);
      if (error) throw error;
      return (data ?? []).length > 0;
    },
  });

  const liberacaoQ = useQuery({
    queryKey: ["liberacao-leitura-postural", alunoId],
    enabled: capturando,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("liberacao_leitura_postural", { _aluno_id: alunoId });
      if (error) throw new Error(mensagemDoBanco(error, "Não foi possível conferir a liberação do aluno."));
      return (data as string | null) ?? null;
    },
  });

  if (capturando) {
    const hoje = hojeBrasilia();
    const consultas = [avaliacoesQ, autorizacaoQ, liberacaoQ];
    const falhou = consultas.some((q) => q.error);
    if (falhou || liberacaoQ.data) {
      return (
        <div role="alert" className="space-y-2 rounded-md border border-destructive/40 p-3">
          <p className="text-sm text-destructive">
            {liberacaoQ.data ??
              "Não foi possível conferir a autorização das fotos e as avaliações deste aluno. A captura só abre com essas respostas: confira a conexão e tente de novo."}
          </p>
          <div className="flex gap-2">
            {falhou && (
              <Button size="sm" variant="outline" onClick={() => consultas.forEach((q) => q.error && void q.refetch())}>
                Tentar de novo
              </Button>
            )}
            <Button size="sm" variant="ghost" onClick={() => setCapturando(false)}>
              Voltar
            </Button>
          </div>
        </div>
      );
    }
    if (consultas.some((q) => q.isLoading)) {
      return (
        <p className="py-4 text-center text-sm text-muted-foreground" role="status">
          Abrindo a captura...
        </p>
      );
    }
    const avaliacoes = avaliacoesQ.data ?? [];
    return (
      <Suspense
        fallback={
          <p
            className="py-4 text-center text-sm text-muted-foreground"
            role="status"
          >
            Abrindo a captura...
          </p>
        }
      >
        <CapturaPostural
          alunoId={alunoId}
          organizationId={organizationId}
          avaliacaoId={
            avaliacoes.find((a) => a.data_avaliacao === hoje)?.id ?? null
          }
          alturaCm={
            avaliacoes.find((a) => a.altura_cm != null)?.altura_cm ?? null
          }
          pesoKg={avaliacoes.find((a) => a.peso_kg != null)?.peso_kg ?? null}
          fotosAutorizadas={autorizacaoQ.data === true}
          onOcupado={onOcupado}
          onCancelar={() => setCapturando(false)}
          onConcluir={() => {
            setCapturando(false);
            void queryClient.invalidateQueries({
              queryKey: ["leituras-posturais", alunoId],
            });
          }}
        />
      </Suspense>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">
          Quatro fotos do aluno, lidas neste aparelho: os achados de postura com
          o ângulo de cada um. É triagem: você confere antes de salvar.
        </p>
        <Button
          size="sm"
          className="shrink-0"
          onClick={() => setCapturando(true)}
        >
          <Camera className="mr-1.5 h-4 w-4" aria-hidden="true" /> Nova leitura
        </Button>
      </div>
      {isLoading && (
        <p
          className="py-4 text-center text-sm text-muted-foreground"
          role="status"
        >
          Carregando...
        </p>
      )}
      {error && leituras.length === 0 && (
        <ErroAoCarregar
          oQue="as leituras posturais"
          onTentarDeNovo={() => void refetch()}
          tentando={isFetching}
        />
      )}
      {!isLoading && !error && leituras.length === 0 && (
        <p className="py-4 text-center text-sm text-muted-foreground">
          Nenhuma leitura postural ainda.
        </p>
      )}
      {leituras[0] && (
        <LeituraGravadaEquipe
          leitura={leituras[0]}
          anterior={leituras[1] ?? null}
          estimativa={visaoMaster}
        />
      )}
      {leituras.length > 1 && (
        <div className="space-y-1">
          <p className="text-xs font-semibold text-muted-foreground">
            Leituras anteriores
          </p>
          <div className="flex flex-wrap gap-1.5">
            {leituras.slice(1).map((l) => (
              <Badge key={l.id} variant="outline" className="text-[11px]">
                {formatarDataBR(l.feita_em)} · {l.achados.length} achado(s)
              </Badge>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
