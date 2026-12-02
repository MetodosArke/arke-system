import { useEffect, useRef, useState, type ReactNode } from "react";
import { Camera, Loader2, RefreshCw, Timer } from "lucide-react";
import { Button } from "@/components/ui/button";

import { Label } from "@/components/ui/label";
import { CamposDoCorpo, corpoDeTexto, corpoInicial, type CorpoDigitado } from "@/components/postural/CamposDoCorpo";
import { DesenhoPostural } from "@/components/postural/DesenhoPostural";
import { lerFotoDaVista, type Captura } from "@/components/postural/lerFoto";
import { CameraComTimer, temCameraAoVivo } from "@/components/mapa/CameraComTimer";
import { linhaDoAceitePosturalLead } from "@/lib/consentimentoPosturalLead";
import { ErroMotor, aparelhoSuportaLeitura, carregarMotor, type MotorPostural } from "@/lib/motorPostural";
import { ROTULO_VISTA, VISTAS, type Vista } from "@/lib/leituraPostural";
import { montarLeituraDoMapa, type DadosDoCorpo, type LeituraDoMapa } from "@/lib/mapa/autoleitura";

const TITULO_VISTA: Record<Vista, string> = {
  frente: "De frente",
  costas: "De costas",
  perfil_direito: "Perfil direito",
  perfil_esquerdo: "Perfil esquerdo",
};

export const SEM_SUPORTE_AUTOLEITURA =
  "Este aparelho não consegue fazer a leitura. Siga sem ela: a equipe faz a leitura com você na conversa de retorno.";

/**
 * A autoleitura postural no Mapa público (01/12/2026): a própria pessoa, pelo
 * celular, com o timer de 10 segundos (ou alguém da equipe tirando as fotos,
 * no dia de avaliações). O aceite é pelo botão "Começar as fotos", com a
 * linha logo acima. A foto é lida neste aparelho pelo MediaPipe e nunca sai
 * dele: `onEnviar` recebe só os pontos, os achados e a silhueta.
 */
export default function AutoleituraPostural({
  quem,
  verificacao,
  enviando,
  erro,
  onEnviar,
  onPular,
  aceite,
  rotuloEnviar,
  corpo,
}: {
  /** Quem lê: a academia, ou a ArkeFit (Método direto e dia de avaliações). */
  quem: string;
  /** O captcha do envio, quando existe. */
  verificacao?: ReactNode;
  enviando: boolean;
  erro: string | null;
  onEnviar: (leitura: LeituraDoMapa) => void;
  onPular: () => void;
  /**
   * A linha do aceite, quando não é a do visitante: o aluno do Método, na
   * pré-consulta (01/12/2026), lê pelo consentimento de saúde que já deu.
   */
  aceite?: ReactNode;
  rotuloEnviar?: string;
  /** O que a tela já sabe da pessoa (a pré-consulta passa o peso que o aluno acabou de informar). */
  corpo?: Partial<DadosDoCorpo>;
}) {
  const [etapa, setEtapa] = useState<"aceite" | "fotos" | "pronto">("aceite");
  const [motor, setMotor] = useState<MotorPostural | null>(null);
  const [erroMotor, setErroMotor] = useState<string | null>(null);
  const [corpoDigitado, setCorpoDigitado] = useState<CorpoDigitado>(() => corpoInicial(corpo));
  const [tentativa, setTentativa] = useState(0);
  const [fotos, setFotos] = useState<Partial<Record<Vista, Captura>>>({});
  const [erros, setErros] = useState<Partial<Record<Vista, string>>>({});
  const [lendo, setLendo] = useState<Vista | null>(null);
  const [timer, setTimer] = useState<Vista | null>(null);
  const suporta = aparelhoSuportaLeitura();
  const aoVivo = temCameraAoVivo();

  // O motor (~23 MB na primeira vez) só carrega depois do aceite.
  useEffect(() => {
    if (etapa === "aceite" || motor || !suporta) return;
    let ativo = true;
    setErroMotor(null);
    carregarMotor()
      .then((m) => ativo && setMotor(m))
      .catch((e) => ativo && setErroMotor(e instanceof ErroMotor ? e.message : "Não foi possível carregar a leitura. Confira a internet e tente de novo."));
    return () => {
      ativo = false;
    };
  }, [etapa, motor, tentativa, suporta]);

  // As fotos ficam só na memória do aparelho; saiu da tela, solta.
  const fotosAtuais = useRef(fotos);
  fotosAtuais.current = fotos;
  useEffect(() => () => Object.values(fotosAtuais.current).forEach((f) => f?.bitmap.close()), []);

  const ler = async (vista: Vista, arquivo: Blob | undefined) => {
    setTimer(null);
    if (!arquivo || !motor) return;
    setLendo(vista);
    setErros((e) => ({ ...e, [vista]: undefined }));
    try {
      const r = await lerFotoDaVista(motor, vista, arquivo);
      if ("motivo" in r) return setErros((e) => ({ ...e, [vista]: r.motivo }));
      setFotos((f) => {
        f[vista]?.bitmap.close();
        return { ...f, [vista]: r };
      });
    } catch (e) {
      setErros((er) => ({ ...er, [vista]: e instanceof Error ? e.message : "Não foi possível ler esta foto. Tire de novo." }));
    } finally {
      setLendo(null);
    }
  };

  if (!suporta) {
    return (
      <div className="space-y-3">
        <p className="text-sm">{SEM_SUPORTE_AUTOLEITURA}</p>
        <Button onClick={onPular}>Ver o meu resultado</Button>
      </div>
    );
  }

  if (etapa === "aceite") {
    return (
      <div className="space-y-3">
        <p className="text-sm font-semibold">Antes da primeira foto</p>
        <ul className="list-disc space-y-1 pl-5 text-sm">
          <li>Roupa justa ao corpo (de treino), cabelo preso, descalço.</li>
          <li>Fundo liso, sem outra pessoa no quadro.</li>
          <li>Apoie o celular em pé, na altura do quadril, a uns 2,5 a 3 m de você.</li>
          <li>O corpo inteiro no quadro, com folga em cima e embaixo.</li>
          <li>Os braços levemente afastados do corpo.</li>
        </ul>
        <CamposDoCorpo idBase="autoleitura" valor={corpoDigitado} onChange={setCorpoDigitado} />
        <p className="text-sm">
          Sozinho? Use o timer de 10 segundos: dá tempo de se posicionar. Se alguém da equipe estiver com você, essa pessoa pode tirar as
          fotos.
        </p>
        <p className="text-xs text-muted-foreground">
          As fotos são lidas neste aparelho e não saem dele. Na primeira vez, o aparelho baixa a leitura (cerca de 23 MB).
        </p>
        <p className="rounded-md border p-2 text-sm">{aceite ?? linhaDoAceitePosturalLead(quem)}</p>
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => setEtapa("fotos")}>
            <Camera className="mr-1.5 h-4 w-4" aria-hidden="true" /> Começar as fotos
          </Button>
          <Button variant="ghost" onClick={onPular}>
            Agora não
          </Button>
        </div>
      </div>
    );
  }

  if (etapa === "fotos") {
    if (timer && motor) {
      return <CameraComTimer titulo={TITULO_VISTA[timer]} onFoto={(foto) => void ler(timer, foto)} onCancelar={() => setTimer(null)} />;
    }
    const prontas = VISTAS.every((v) => fotos[v]);
    return (
      <div className="space-y-3">
        {erroMotor && (
          <div role="alert" className="space-y-2 rounded-md border border-destructive/40 p-3">
            <p className="text-sm text-destructive">{erroMotor}</p>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" onClick={() => setTentativa((t) => t + 1)}>
                <RefreshCw className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" /> Tentar de novo
              </Button>
              <Button size="sm" variant="ghost" onClick={onPular}>
                Seguir sem a leitura
              </Button>
            </div>
          </div>
        )}
        {!motor && !erroMotor && (
          <p className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Preparando a leitura...
          </p>
        )}
        <div className="grid grid-cols-2 gap-3">
          {VISTAS.map((v) => {
            const f = fotos[v];
            const id = `autoleitura-${v}`;
            const bloqueado = !motor || !!lendo;
            return (
              <div key={v} className="relative min-w-0 space-y-1.5 rounded-md border p-2">
                <p className="text-xs font-semibold">{TITULO_VISTA[v]}</p>
                {f ? (
                  <DesenhoPostural leitura={f.leitura} imagem={f.bitmap} rotulo={`Foto ${ROTULO_VISTA[v]} com os pontos do corpo`} />
                ) : (
                  <div className="flex aspect-[3/4] items-center justify-center rounded-md bg-muted text-xs text-muted-foreground">
                    {lendo === v ? (
                      <span role="status" className="flex items-center gap-1">
                        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> Lendo...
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
                {aoVivo && (
                  <Button size="sm" variant="outline" className="h-8 w-full text-xs" disabled={bloqueado} onClick={() => setTimer(v)}>
                    <Timer className="mr-1 h-3.5 w-3.5" aria-hidden="true" /> Timer de 10 s
                  </Button>
                )}
                {/* O campo vem antes do rótulo: o anel de foco do teclado aparece no rótulo pelo peer-focus-visible. */}
                <input
                  id={id}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="peer sr-only"
                  disabled={bloqueado}
                  onChange={(e) => {
                    void ler(v, e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />
                <Label
                  htmlFor={id}
                  className={`inline-flex min-h-8 w-full cursor-pointer px-1 text-center items-center justify-center gap-1 rounded-md border text-xs peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-focus-visible:ring-offset-2 ${bloqueado ? "pointer-events-none opacity-50" : ""}`}
                >
                  <Camera className="h-3.5 w-3.5" aria-hidden="true" /> {f || erros[v] ? "Tirar de novo" : "Câmera"}
                </Label>
              </div>
            );
          })}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button disabled={!prontas} onClick={() => setEtapa("pronto")}>
            Continuar
          </Button>
          <Button variant="ghost" onClick={onPular}>
            Seguir sem a leitura
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <p className="text-sm">
        As quatro fotos foram lidas. Ao enviar, saem deste aparelho só os pontos do corpo e as medidas, sem nenhuma foto.
      </p>
      {verificacao}
      {erro && (
        <p role="alert" className="text-sm text-destructive">
          {erro}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button
          disabled={enviando}
          onClick={() =>
            onEnviar(montarLeituraDoMapa(Object.fromEntries(VISTAS.map((v) => [v, fotos[v]!])) as Record<Vista, Captura>, corpoDeTexto(corpoDigitado)))
          }
        >
          {enviando ? "Enviando..." : (rotuloEnviar ?? "Enviar e ver o resultado")}
        </Button>
        <Button variant="outline" disabled={enviando} onClick={() => setEtapa("fotos")}>
          Refazer alguma foto
        </Button>
        <Button variant="ghost" disabled={enviando} onClick={onPular}>
          Seguir sem a leitura
        </Button>
      </div>
    </div>
  );
}
