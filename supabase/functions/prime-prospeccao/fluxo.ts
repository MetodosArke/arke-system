// O que a tela de Prospecção pode pedir ao Prime (24/11/2026), sem Deno nem
// Supabase, para o teste do app exercitar o código real. A entrada mora em
// index.ts. Cada ação vira um pedido à API do Prime
// (docs/INTEGRACAO_PRIME.md); o resto é recusado aqui, antes de sair.

export const STATUS_DA_BASE = [
  "livre",
  "na_fila",
  "nao_atendeu",
  "caixa_postal",
  "whatsapp_enviado",
  "retornar",
  "aceitou",
  "sem_interesse",
  "numero_errado",
] as const;

export const MAX_EMPRESAS_POR_ENVIO = 1000;
export const MAX_TEXTO = 4000;

export type PedidoPrime = { metodo: "GET" | "POST"; caminho: string; corpo?: unknown };
export type Recusa = { erro: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function curto(v: unknown, max = 120): string | null | undefined {
  if (v === undefined || v === null || v === "") return null;
  if (typeof v !== "string") return undefined;
  const t = v.trim();
  return t.length <= max ? t : undefined;
}

function consulta(params: Record<string, string | null | undefined>): string {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v) q.set(k, v);
  const s = q.toString();
  return s ? `?${s}` : "";
}

function limite(v: unknown, max: number): string | null | undefined {
  if (v === undefined || v === null || v === "") return null;
  const n = Number(v);
  return Number.isInteger(n) && n >= 1 && n <= max ? String(n) : undefined;
}

function data(v: unknown): string | null | undefined {
  const t = curto(v, 40);
  if (t === null || t === undefined) return t;
  return Number.isFinite(Date.parse(t)) ? t : undefined;
}

/** Monta o pedido ao Prime, ou diz por que recusou. */
export function pedidoParaPrime(entrada: unknown): PedidoPrime | Recusa {
  if (!entrada || typeof entrada !== "object") return { erro: "Pedido inválido." };
  const e = entrada as Record<string, unknown>;

  switch (e.acao) {
    case "resumo":
      return { metodo: "GET", caminho: "/base/resumo" };

    case "listar_base": {
      const status = curto(e.status, 30);
      if (status === undefined || (status && !(STATUS_DA_BASE as readonly string[]).includes(status))) return { erro: "Status inválido." };
      const segmento = curto(e.segmento, 60);
      const cidade = curto(e.cidade, 80);
      const cnpj = e.cnpj ? String(e.cnpj).replace(/\D/g, "") : null;
      if (cnpj !== null && cnpj.length !== 14) return { erro: "CNPJ inválido." };
      const desde = data(e.desde);
      const lim = limite(e.limite, 200);
      const cursor = curto(e.cursor, 300);
      if (segmento === undefined || cidade === undefined || desde === undefined || lim === undefined || cursor === undefined) return { erro: "Filtro inválido." };
      return { metodo: "GET", caminho: `/base${consulta({ status, segmento, cidade, cnpj, desde, limite: lim, cursor })}` };
    }

    case "subir_base": {
      const base = curto(e.base, 80);
      const segmento = curto(e.segmento, 60);
      if (!base) return { erro: "Dê um nome à base." };
      if (segmento === undefined) return { erro: "Segmento inválido." };
      if (!Array.isArray(e.empresas) || e.empresas.length === 0) return { erro: "Nenhuma academia no lote." };
      if (e.empresas.length > MAX_EMPRESAS_POR_ENVIO) return { erro: `Até ${MAX_EMPRESAS_POR_ENVIO} academias por envio.` };
      if (!e.empresas.every((x) => x && typeof x === "object" && !Array.isArray(x))) return { erro: "Lote inválido." };
      return { metodo: "POST", caminho: "/base", corpo: { base, segmento: segmento ?? "Academia", empresas: e.empresas } };
    }

    case "listar_contatos": {
      const desde = data(e.desde);
      const lim = limite(e.limite, 200);
      const cursor = curto(e.cursor, 300);
      if (desde === undefined || lim === undefined || cursor === undefined) return { erro: "Filtro inválido." };
      return { metodo: "GET", caminho: `/contatos${consulta({ origem: "ligacao", desde, limite: lim, cursor })}` };
    }

    case "ver_contato":
      if (typeof e.contato_id !== "string" || !UUID.test(e.contato_id)) return { erro: "Contato inválido." };
      return { metodo: "GET", caminho: `/contatos/${e.contato_id.toLowerCase()}` };

    case "enviar_mensagem": {
      if (typeof e.contato_id !== "string" || !UUID.test(e.contato_id)) return { erro: "Contato inválido." };
      const textoEnviado = typeof e.texto === "string" ? e.texto.trim() : "";
      if (!textoEnviado) return { erro: "Escreva a mensagem." };
      if (textoEnviado.length > MAX_TEXTO) return { erro: `A mensagem passa de ${MAX_TEXTO} caracteres.` };
      return { metodo: "POST", caminho: `/contatos/${e.contato_id.toLowerCase()}/mensagens`, corpo: { texto: textoEnviado } };
    }

    // Etapa 2 (25/11/2026): o link de entrada no Prime embutido. Entra o dono
    // da empresa ArkeFit no Prime (sem `email`); com a conversa, abre nela.
    case "abrir_prime": {
      if (e.conversa_id === undefined || e.conversa_id === null || e.conversa_id === "") return { metodo: "POST", caminho: "/sessao", corpo: { volta: "/plataforma" } };
      if (typeof e.conversa_id !== "string" || !ID_CONVERSA.test(e.conversa_id)) return { erro: "Conversa inválida." };
      return { metodo: "POST", caminho: "/sessao", corpo: { volta: `/plataforma?c=${e.conversa_id}` } };
    }

    default:
      return { erro: "Ação desconhecida." };
  }
}

const ID_CONVERSA = /^[A-Za-z0-9-]{1,64}$/;

/** O único endereço que a tela Atendimento põe no iframe (e o único que o CSP do app libera). */
export const ORIGEM_ATENDIMENTO = "https://atendimento.arkefit.com.br";

/** O link de entrada só vale se for do domínio do atendimento; qualquer outro, null. */
export function linkDoAtendimento(url: unknown): string | null {
  if (typeof url !== "string") return null;
  try {
    return new URL(url).origin === ORIGEM_ATENDIMENTO ? url : null;
  } catch {
    return null;
  }
}

export const JANELA_FECHADA = "O contato não escreveu nas últimas 24 h; pela regra da Meta, espere ele responder.";

/**
 * A resposta do Prime vira a resposta para a tela. O 409 `janela_fechada`
 * volta como a mensagem clara; 4xx do Prime volta com o `erro` dele (é texto
 * da API, sem dado de ninguém); 5xx vira 502.
 */
export function respostaParaTela(status: number, corpo: unknown): { status: number; corpo: Record<string, unknown> } {
  const c = corpo && typeof corpo === "object" ? (corpo as Record<string, unknown>) : {};
  const erro = typeof c.erro === "string" ? c.erro.slice(0, 300) : null;
  if (status >= 200 && status < 300 && c.ok !== false) {
    const { ok: _ok, ...resto } = c;
    // O link de entrada que não é do domínio do atendimento não chega à tela.
    if ("url" in resto && !linkDoAtendimento(resto.url)) return { status: 502, corpo: { error: "O Prime devolveu um link fora do atendimento da ArkeFit." } };
    return { status: 200, corpo: resto };
  }
  if (status === 409 && erro?.startsWith("janela_fechada")) return { status: 409, corpo: { error: JANELA_FECHADA, codigo: "janela_fechada" } };
  if (status === 429) return { status: 429, corpo: { error: "Muitos pedidos ao Prime agora. Espere um minuto e tente de novo." } };
  if (status === 401 || status === 403) return { status: 502, corpo: { error: "O Prime recusou a chave da ArkeFit. Confira a PRIME_API_KEY." } };
  if (status >= 400 && status < 500) return { status, corpo: { error: erro ?? "O Prime recusou o pedido." } };
  return { status: 502, corpo: { error: "O Prime não respondeu agora. Tente de novo em instantes." } };
}
