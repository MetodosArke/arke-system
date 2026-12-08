/**
 * Os avisos no celular (push) do aluno: em que pé está o aparelho e o que a
 * tela diz. O cartão da home e o interruptor do Perfil leem o mesmo estado,
 * então a explicação (sem suporte, permissão negada, iPhone fora do app) é uma
 * só. O navegador só pede a permissão a partir de um toque (usePushNotifications).
 */

export type EstadoDosAvisos = "ativo" | "pode_ativar" | "negado" | "iphone_fora_do_app" | "sem_suporte";

export type PermissaoDosAvisos = "idle" | "granted" | "denied" | "unsupported";

export function estadoDosAvisos(a: {
  suportado: boolean;
  permissao: PermissaoDosAvisos;
  iphoneForaDoApp: boolean;
  /** A pessoa desligou os avisos neste aparelho, pelo interruptor do Perfil. */
  desligado: boolean;
}): EstadoDosAvisos {
  // Antes do suporte: no iPhone fora do app instalado o navegador nem oferece o push.
  if (a.iphoneForaDoApp) return "iphone_fora_do_app";
  if (!a.suportado || a.permissao === "unsupported") return "sem_suporte";
  if (a.permissao === "denied") return "negado";
  return a.permissao === "granted" && !a.desligado ? "ativo" : "pode_ativar";
}

/** O cartão da home pede os avisos: some com a permissão dada, a dispensa, ou quando o aparelho não tem o que fazer. */
export function cartaoDosAvisosVisivel(estado: EstadoDosAvisos, dispensado: boolean): boolean {
  return !dispensado && (estado === "pode_ativar" || estado === "negado" || estado === "iphone_fora_do_app");
}

/** iPhone e iPad (o iPadOS se apresenta como Mac, mas tem toque). */
export function ehIphoneOuIpad(userAgent: string, plataforma: string, pontosDeToque: number): boolean {
  return /iPhone|iPad|iPod/.test(userAgent) || (plataforma === "MacIntel" && pontosDeToque > 1);
}

/** O iPhone só oferece push ao app instalado na Tela de Início. */
export function iphoneForaDoApp(instalado: boolean, nav: { userAgent: string; platform: string; maxTouchPoints: number }): boolean {
  return !instalado && ehIphoneOuIpad(nav.userAgent, nav.platform, nav.maxTouchPoints);
}

/** Lê o aparelho de verdade: o app instalado abre em modo "standalone". */
export function iphoneForaDoAppAgora(): boolean {
  if (typeof window === "undefined" || typeof navigator === "undefined") return false;
  const instalado =
    window.matchMedia?.("(display-mode: standalone)").matches === true ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return iphoneForaDoApp(instalado, navigator);
}

export const TEXTO_DOS_AVISOS: Record<Exclude<EstadoDosAvisos, "ativo">, string> = {
  pode_ativar: "Ative os avisos para não perder o recado do seu mentor.",
  negado:
    "Os avisos estão bloqueados neste aparelho. Para liberar, abra as configurações do navegador, procure as permissões ou notificações deste site e escolha Permitir. Depois volte aqui.",
  iphone_fora_do_app:
    "No iPhone, os avisos só funcionam com o app na Tela de Início. Toque em Compartilhar no Safari, escolha Adicionar à Tela de Início e abra o app por lá.",
  sem_suporte: "Este navegador não recebe avisos no celular. Tente outro navegador, ou instale o app na tela inicial.",
};

// A dispensa do cartão e o "desligado" ficam neste aparelho, por pessoa, no
// localStorage. Navegador que recusa o armazenamento (modo privado) só perde
// a lembrança.
const CHAVE_DISPENSADO = "arke:avisos-cartao-dispensado";
const CHAVE_DESLIGADO = "arke:avisos-desligados";
const daPessoa = (chave: string, userId: string | undefined) => `${chave}:${userId ?? ""}`;

function ler(chave: string): boolean {
  try {
    return localStorage.getItem(chave) === "1";
  } catch {
    return false;
  }
}

function gravar(chave: string, ligado: boolean) {
  try {
    if (ligado) localStorage.setItem(chave, "1");
    else localStorage.removeItem(chave);
  } catch {
    /* sem armazenamento: a escolha vale só até recarregar */
  }
}

export const cartaoDosAvisosDispensado = (userId: string | undefined) => ler(daPessoa(CHAVE_DISPENSADO, userId));
export const dispensarCartaoDosAvisos = (userId: string | undefined) => gravar(daPessoa(CHAVE_DISPENSADO, userId), true);
export const avisosDesligadosNesteAparelho = (userId: string | undefined) => ler(daPessoa(CHAVE_DESLIGADO, userId));
export const definirAvisosDesligados = (userId: string | undefined, desligado: boolean) =>
  gravar(daPessoa(CHAVE_DESLIGADO, userId), desligado);
