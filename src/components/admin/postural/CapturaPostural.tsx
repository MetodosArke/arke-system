import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Camera, Loader2, RefreshCw, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { DesenhoPostural } from "@/components/postural/DesenhoPostural";
import { CamposDoCorpo, corpoDeTexto, corpoInicial, type CorpoDigitado } from "@/components/postural/CamposDoCorpo";
import type { DadosDoCorpo } from "@/lib/mapa/autoleitura";
import { reduzirImagem } from "@/lib/reduzirImagem";
import { fotoComRostoPixelado } from "@/lib/fotoPostural";
import { mensagemDoBanco } from "@/lib/erroDoBanco";
import { linhaDoAceitePosturalLead } from "@/lib/consentimentoPosturalLead";
import {
  ErroMotor,
  carregarMotor,
  type MotorPostural,
} from "@/lib/motorPostural";
import {
  ROTULO_VISTA,
  VERSAO_REGRA,
  VISTAS,
  achadosDaLeitura,
  checarFoto,
  medirLeitura,
  medirSilhueta,
  pontosParaGuardar,
  type Achado,
  type LeituraVista,
  type Mascara,
  type Medida,
  type SilhuetaVista,
  ROTULO_MEDIDA,
  type Vista,
} from "@/lib/leituraPostural";

type Captura = {
  bitmap: ImageBitmap;
  leitura: LeituraVista;
  mascara: Mascara | null;
};

const TITULO_VISTA: Record<Vista, string> = {
  frente: "De frente",
  costas: "De costas",
  perfil_direito: "Perfil direito",
  perfil_esquerdo: "Perfil esquerdo",
};

type DadosGravacao = {
  medidas: Medida[];
  mantidos: Achado[];
  descartados: (Achado & { motivo: string | null })[];
  observacao: string;
  guardarFotos: boolean;
  corpo: DadosDoCorpo;
};

/**
 * A captura guiada da Leitura Postural: o protocolo, as quatro fotos com a
 * checagem de cada uma, a revisão com os pontos desenhados e a gravação. A
 * foto é lida no aparelho; só sai dele, com o rosto pixelado, depois de a
 * leitura gravar e com a autorização do aluno.
 *
 * Do visitante (`leadId`, o balcão, 01/12/2026), nunca sai foto: o visitante
 * aceita pelo botão "Começar as fotos", com a linha do aceite logo acima, e o
 * banco carimba a prova na linha da leitura. O avaliado do dia de avaliações
 * (`leadComercialId`, Módulo Parceiro) segue o mesmo caminho, pela área Comercial.
 */
export default function CapturaPostural({
  alunoId,
  leadId,
  leadComercialId,
  academia,
  organizationId,
  avaliacaoId,
  alturaCm,
  pesoKg,
  fotosAutorizadas,
  onConcluir,
  onCancelar,
  onOcupado,
}: {
  /** Exatamente um: o aluno ou o lead do balcão. */
  alunoId?: string;
  leadId?: string;
  /** O avaliado do dia de avaliações (lead comercial da ArkeFit, Módulo Parceiro): como o visitante, sem foto. */
  leadComercialId?: string;
  /** O nome na linha do aceite do visitante. */
  academia?: string;
  organizationId: string;
  avaliacaoId: string | null;
  alturaCm: number | null;
  /** O peso mais recente da avaliação física, quando há: pré-preenche o campo da estimativa corporal. */
  pesoKg?: number | null;
  fotosAutorizadas: boolean;
  onConcluir: () => void;
  onCancelar: () => void;
  /** Enquanto as fotos sobem, quem abriu a captura não deixa fechar (fechar soltava os bitmaps e derrubava o envio). */
  onOcupado?: (ocupado: boolean) => void;
}) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [etapa, setEtapa] = useState<"protocolo" | "fotos" | "revisao">(
    "protocolo",
  );
  const [motor, setMotor] = useState<MotorPostural | null>(null);
  const [erroMotor, setErroMotor] = useState<string | null>(null);
  const [tentativa, setTentativa] = useState(0);
  const [fotos, setFotos] = useState<Partial<Record<Vista, Captura>>>({});
  const [erros, setErros] = useState<Partial<Record<Vista, string>>>({});
  const [lendo, setLendo] = useState<Vista | null>(null);
  const [descartados, setDescartados] = useState<Record<string, string>>({});
  const [observacao, setObservacao] = useState("");
  const [corpoDigitado, setCorpoDigitado] = useState<CorpoDigitado>(() => corpoInicial({ altura_cm: alturaCm, peso_kg: pesoKg ?? null }));
  const [guardarFotos, setGuardarFotos] = useState(fotosAutorizadas);
  // A autorização chega pronta (a aba só monta a captura depois da consulta);
  // se ela mudar com a captura aberta, a caixa acompanha.
  useEffect(() => setGuardarFotos(fotosAutorizadas), [fotosAutorizadas]);

  // O motor só carrega quando a pessoa passa do protocolo: são ~23 MB na primeira vez.
  useEffect(() => {
    if (etapa === "protocolo" || motor) return;
    let ativo = true;
    setErroMotor(null);
    carregarMotor()
      .then((m) => ativo && setMotor(m))
      .catch(
        (e) =>
          ativo &&
          setErroMotor(
            e instanceof ErroMotor
              ? e.message
              : "Não foi possível carregar a leitura. Conecte-se à internet e tente de novo.",
          ),
      );
    return () => {
      ativo = false;
    };
  }, [etapa, motor, tentativa]);

  // As fotos ficam na memória do aparelho até a gravação; saiu da tela, solta.
  const fotosAtuais = useRef(fotos);
  fotosAtuais.current = fotos;
  useEffect(
    () => () =>
      Object.values(fotosAtuais.current).forEach((f) => f?.bitmap.close()),
    [],
  );

  const lerFoto = async (vista: Vista, arquivo: File | undefined) => {
    if (!arquivo || !motor) return;
    setLendo(vista);
    setErros((e) => ({ ...e, [vista]: undefined }));
    try {
      const reduzida = await reduzirImagem(arquivo, {
        ladoMaior: 1280,
        tipo: "image/jpeg",
      });
      const bitmap = await createImageBitmap(reduzida);
      const { pessoas, mascara } = motor.ler(bitmap);
      const checagem = checarFoto(vista, pessoas, bitmap.width, bitmap.height);
      if ("motivo" in checagem) {
        const { motivo } = checagem;
        bitmap.close();
        setErros((e) => ({ ...e, [vista]: motivo }));
        return;
      }
      setFotos((f) => {
        f[vista]?.bitmap.close();
        return {
          ...f,
          [vista]: {
            bitmap,
            leitura: {
              pontos: pessoas[0],
              largura: bitmap.width,
              altura: bitmap.height,
            },
            mascara,
          },
        };
      });
    } catch (e) {
      setErros((er) => ({
        ...er,
        [vista]:
          e instanceof Error
            ? e.message
            : "Não foi possível ler esta foto. Tire de novo.",
      }));
    } finally {
      setLendo(null);
    }
  };

  const medidas = useMemo(
    () =>
      etapa === "revisao"
        ? medirLeitura(
            Object.fromEntries(
              VISTAS.filter((v) => fotos[v]).map((v) => [v, fotos[v]!.leitura]),
            ),
          )
        : [],
    [etapa, fotos],
  );
  const achados = useMemo(() => achadosDaLeitura(medidas), [medidas]);
  const semAchado = medidas.filter((m) => m.situacao !== "medida");

  const [pendente, setPendente] = useState<{ leituraId: string; vistas: Vista[] } | null>(null);

  /** Envia as fotos da leitura gravada, com o rosto pixelado; devolve as vistas que falharam. */
  const enviarFotos = async (leituraId: string, vistas: Vista[]): Promise<Vista[]> => {
    const falharam: Vista[] = [];
    for (const v of vistas) {
      try {
        const foto = await fotoComRostoPixelado(fotos[v]!.bitmap, fotos[v]!.leitura);
        const { error: erroEnvio } = await supabase.storage
          .from("avaliacao-postural")
          .upload(`${organizationId}/${alunoId}/${leituraId}/${v}.jpg`, foto, {
            contentType: "image/jpeg",
            cacheControl: "31536000",
          });
        if (erroEnvio) falharam.push(v);
      } catch {
        falharam.push(v);
      }
    }
    return falharam;
  };

  const salvar = useMutation({
    mutationFn: async (d: DadosGravacao) => {
      if (!user) throw new Error("Sessão expirada. Entre de novo.");
      const vistas = VISTAS.filter((v) => fotos[v]);
      const silhuetas: Partial<Record<Vista, SilhuetaVista>> = {};
      for (const v of vistas) {
        const f = fotos[v]!;
        const s = f.mascara
          ? medirSilhueta(v, f.leitura, f.mascara, d.corpo.altura_cm)
          : null;
        if (s) silhuetas[v] = s;
      }
      const { data: gravada, error } = await supabase
        .from("leituras_posturais")
        .insert({
          organization_id: organizationId,
          aluno_id: alunoId ?? null,
          lead_id: leadId ?? null,
          lead_comercial_id: leadComercialId ?? null,
          avaliacao_id: avaliacaoId,
          feita_por: user.id,
          versao_regra: VERSAO_REGRA,
          medidas: { lista: d.medidas } as unknown as Json,
          achados: d.mantidos as unknown as Json,
          descartados: d.descartados as unknown as Json,
          pontos: Object.fromEntries(
            vistas.map((v) => [v, pontosParaGuardar(fotos[v]!.leitura)]),
          ) as unknown as Json,
          silhueta: Object.keys(silhuetas).length
            ? ({ ...d.corpo, por_vista: silhuetas } as unknown as Json)
            : null,
          observacao: d.observacao.trim() || null,
          fotos_guardadas: d.guardarFotos,
        })
        .select("id")
        .single();
      if (error) throw new Error(mensagemDoBanco(error, "Não foi possível salvar a leitura. Confira a conexão e tente de novo."));

      // Só depois de a leitura gravar, e só com a autorização: a foto, com o rosto pixelado.
      const falharam = d.guardarFotos ? await enviarFotos(gravada.id, vistas) : [];
      return { leituraId: gravada.id, falharam };
    },
    onSuccess: ({ leituraId, falharam }) => {
      if (falharam.length) {
        // A leitura está salva; as fotos que faltam sobem de novo daqui, enquanto os bitmaps estão na tela.
        setPendente({ leituraId, vistas: falharam });
        toast({
          title: "Leitura salva",
          description: `${falharam.length} foto(s) não subiram. Reenvie antes de fechar.`,
          variant: "destructive",
        });
        return;
      }
      toast({ title: "Leitura postural salva" });
      onConcluir();
    },
    onError: (e: Error) =>
      toast({
        title: "Não foi possível salvar a leitura",
        description: e.message,
        variant: "destructive",
      }),
  });

  const reenviar = useMutation({
    mutationFn: (p: { leituraId: string; vistas: Vista[] }) => enviarFotos(p.leituraId, p.vistas),
    onSuccess: (falharam, p) => {
      if (falharam.length) {
        setPendente({ leituraId: p.leituraId, vistas: falharam });
        toast({ title: `${falharam.length} foto(s) ainda não subiram`, description: "Confira a conexão e tente de novo.", variant: "destructive" });
        return;
      }
      setPendente(null);
      toast({ title: "Fotos enviadas" });
      onConcluir();
    },
  });

  const enviando = salvar.isPending || reenviar.isPending;
  useEffect(() => {
    onOcupado?.(enviando);
  }, [enviando, onOcupado]);
  useEffect(() => () => onOcupado?.(false), [onOcupado]);

  if (etapa === "protocolo") {
    return (
      <div className="space-y-3">
        <p className="text-sm font-semibold">Antes da primeira foto</p>
        <ul className="list-disc space-y-1 pl-5 text-sm">
          <li>Roupa justa ao corpo (de treino), cabelo preso, descalço.</li>
          <li>Fundo liso, sem outra pessoa no quadro.</li>
          <li>
            O aluno a 2,5 a 3 m, com o celular na altura do quadril e na
            vertical.
          </li>
          <li>O corpo inteiro no quadro, com folga em cima e embaixo.</li>
          <li>Os braços levemente afastados do corpo.</li>
        </ul>
        <CamposDoCorpo idBase="postural" valor={corpoDigitado} onChange={setCorpoDigitado} />
        <p className="text-xs text-muted-foreground">
          A foto é lida neste aparelho e não vai para nenhum serviço de fora. Na
          primeira vez, o aparelho baixa a leitura (cerca de 23 MB).
        </p>
        {(leadId || leadComercialId) && (
          <div className="space-y-1 rounded-md border p-2">
            <p className="text-xs text-muted-foreground">Passe o aparelho ao visitante: é ele quem toca em "Começar as fotos".</p>
            <p className="text-sm">{linhaDoAceitePosturalLead(academia ?? "")}</p>
          </div>
        )}
        <div className="flex gap-2">
          <Button onClick={() => setEtapa("fotos")}>
            <Camera className="mr-1.5 h-4 w-4" aria-hidden="true" /> Começar as
            fotos
          </Button>
          <Button variant="ghost" onClick={onCancelar}>
            Cancelar
          </Button>
        </div>
      </div>
    );
  }

  if (etapa === "fotos") {
    const prontas = VISTAS.every((v) => fotos[v]);
    return (
      <div className="space-y-3">
        {erroMotor && (
          <div
            role="alert"
            className="space-y-2 rounded-md border border-destructive/40 p-3"
          >
            <p className="text-sm text-destructive">{erroMotor}</p>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setTentativa((t) => t + 1)}
            >
              <RefreshCw className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />{" "}
              Tentar de novo
            </Button>
          </div>
        )}
        {!motor && !erroMotor && (
          <p
            className="flex items-center gap-2 text-sm text-muted-foreground"
            role="status"
          >
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />{" "}
            Preparando a leitura...
          </p>
        )}
        <div className="grid grid-cols-2 gap-3">
          {VISTAS.map((v) => {
            const f = fotos[v];
            const id = `postural-${v}`;
            return (
              <div key={v} className="space-y-1.5 rounded-md border p-2">
                <p className="text-xs font-semibold">{TITULO_VISTA[v]}</p>
                {f ? (
                  <DesenhoPostural
                    leitura={f.leitura}
                    imagem={f.bitmap}
                    rotulo={`Foto ${ROTULO_VISTA[v]} com os pontos do corpo`}
                  />
                ) : (
                  <div className="flex aspect-[3/4] items-center justify-center rounded-md bg-muted text-xs text-muted-foreground">
                    {lendo === v ? (
                      <span role="status" className="flex items-center gap-1">
                        <Loader2
                          className="h-3.5 w-3.5 animate-spin"
                          aria-hidden="true"
                        />{" "}
                        Lendo...
                      </span>
                    ) : (
                      "Sem foto"
                    )}
                  </div>
                )}
                {erros[v] && (
                  <p role="alert" className="text-xs text-destructive">
                    {erros[v]}
                  </p>
                )}
                {/* O campo vem antes do rótulo: o anel de foco do teclado aparece no rótulo pelo peer-focus-visible. */}
                <Input
                  id={id}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="peer sr-only"
                  disabled={!motor || !!lendo}
                  onChange={(e) => {
                    void lerFoto(v, e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />
                <Label
                  htmlFor={id}
                  className={`inline-flex h-8 w-full cursor-pointer items-center justify-center gap-1 rounded-md border text-xs peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-focus-visible:ring-offset-2 ${!motor || lendo ? "pointer-events-none opacity-50" : ""}`}
                >
                  <Camera className="h-3.5 w-3.5" aria-hidden="true" />{" "}
                  {f || erros[v] ? "Tirar de novo" : "Tirar a foto"}
                </Label>
              </div>
            );
          })}
        </div>
        <div className="flex gap-2">
          <Button disabled={!prontas} onClick={() => setEtapa("revisao")}>
            Ver o resultado
          </Button>
          <Button variant="ghost" onClick={onCancelar}>
            Cancelar
          </Button>
        </div>
      </div>
    );
  }

  const mantidos = achados.filter((a) => !(a.chave in descartados));
  const tirados = achados
    .filter((a) => a.chave in descartados)
    .map((a) => ({ ...a, motivo: descartados[a.chave].trim() || null }));

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {VISTAS.filter((v) => fotos[v]).map((v) => (
          <div key={v} className="space-y-1">
            <DesenhoPostural
              leitura={fotos[v]!.leitura}
              imagem={fotos[v]!.bitmap}
              rotulo={`Foto ${ROTULO_VISTA[v]} com os pontos do corpo`}
            />
            <Button
              size="sm"
              variant="ghost"
              className="h-7 w-full text-xs"
              disabled={enviando || !!pendente}
              onClick={() => setEtapa("fotos")}
            >
              Refazer {TITULO_VISTA[v].toLowerCase()}
            </Button>
          </div>
        ))}
      </div>

      <div className="space-y-2">
        <p className="text-xs font-semibold text-muted-foreground">
          Achados ({mantidos.length})
        </p>
        {achados.length === 0 && (
          <p className="text-sm">Nenhuma medida fora do esperado.</p>
        )}
        {achados.map((a) => {
          const descartado = a.chave in descartados;
          return (
            <div key={a.chave} className="space-y-1 rounded-md border p-2">
              <div className="flex items-start justify-between gap-2">
                <p
                  className={`text-sm ${descartado ? "text-muted-foreground line-through" : ""}`}
                >
                  {a.textoEquipe}
                </p>
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-7 shrink-0 text-xs"
                  onClick={() =>
                    setDescartados((d) => {
                      const novo = { ...d };
                      if (descartado) delete novo[a.chave];
                      else novo[a.chave] = "";
                      return novo;
                    })
                  }
                >
                  {descartado ? "Manter" : "Descartar"}
                </Button>
              </div>
              {descartado && (
                <Input
                  aria-label={`Por que descartar: ${ROTULO_MEDIDA[a.chave]}`}
                  placeholder="Por quê? (ex.: a camiseta larga atrapalhou)"
                  className="h-8 text-xs"
                  value={descartados[a.chave]}
                  onChange={(e) =>
                    setDescartados((d) => ({ ...d, [a.chave]: e.target.value }))
                  }
                />
              )}
            </div>
          );
        })}
      </div>

      {semAchado.length > 0 && (
        <div className="space-y-1">
          <p className="text-xs font-semibold text-muted-foreground">
            Para conferir
          </p>
          {semAchado.map((m) => (
            <p key={m.chave} className="text-xs">
              <Badge variant="outline" className="mr-1 text-[10px]">
                {m.situacao === "conferir" ? "conferir" : "não medida"}
              </Badge>
              {ROTULO_MEDIDA[m.chave]}: {m.motivo}
            </p>
          ))}
        </div>
      )}

      <div className="space-y-1">
        <Label htmlFor="postural-obs" className="text-xs">
          Observação
        </Label>
        <Textarea
          id="postural-obs"
          maxLength={2000}
          value={observacao}
          onChange={(e) => setObservacao(e.target.value)}
        />
      </div>

      {leadId || leadComercialId ? (
        <p className="text-xs text-muted-foreground">
          Do visitante, nenhuma foto é guardada: ficam só os pontos do corpo e as medidas.
        </p>
      ) : fotosAutorizadas ? (
        <div className="flex items-start gap-2">
          <Checkbox
            id="postural-fotos"
            checked={guardarFotos}
            onCheckedChange={(v) => setGuardarFotos(v === true)}
          />
          <Label htmlFor="postural-fotos" className="text-xs font-normal">
            Guardar as fotos para comparar depois. O aluno autorizou, e o rosto
            sai pixelado.
          </Label>
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">
          O aluno não autorizou guardar as fotos: ficam só os pontos e as
          medidas. Ele pode autorizar pelo app, em Perfil → Privacidade.
        </p>
      )}

      {pendente ? (
        <div role="alert" className="space-y-2 rounded-md border border-destructive/40 p-3">
          <p className="text-sm">
            A leitura está salva, mas {pendente.vistas.length === 1 ? "esta foto não subiu" : "estas fotos não subiram"}:{" "}
            {pendente.vistas.map((v) => TITULO_VISTA[v].toLowerCase()).join(", ")}. Reenvie antes de fechar: depois, as fotos
            saem da memória do aparelho.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button disabled={reenviar.isPending} onClick={() => reenviar.mutate(pendente)}>
              <RefreshCw className="mr-1.5 h-4 w-4" aria-hidden="true" />
              {reenviar.isPending ? "Enviando..." : "Reenviar as que falharam"}
            </Button>
            <Button variant="ghost" disabled={reenviar.isPending} onClick={onConcluir}>
              Concluir sem elas
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex gap-2">
          <Button
            disabled={enviando}
            onClick={() =>
              salvar.mutate({
                medidas,
                mantidos,
                descartados: tirados,
                observacao,
                guardarFotos: fotosAutorizadas && guardarFotos,
                corpo: corpoDeTexto(corpoDigitado),
              })
            }
          >
            {salvar.isPending ? "Salvando..." : "Salvar a leitura"}
          </Button>
          <Button variant="ghost" disabled={enviando} onClick={onCancelar}>
            <X className="mr-1 h-4 w-4" aria-hidden="true" /> Descartar tudo
          </Button>
        </div>
      )}
    </div>
  );
}
