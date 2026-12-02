import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";
import { verificarCaptcha } from "../_shared/captcha.ts";
import { dentroDoFreio, MENSAGEM_FREIO } from "../_shared/freio.ts";
import { resumoDoErro } from "../_shared/resumoDoErro.ts";
import { servir } from "../_shared/servir.ts";
import { validarLeituraDoMapa } from "./leitura.ts";
import { validarMapaPublico } from "./validar.ts";

// O link público do Mapa ARKE (`/#/mapa/<slug>?origem=...`, especificação de
// 25/11/2026). Endpoint público (verify_jwt = false): o interessado responde
// a Essencial e vira lead em `novo` no Funil. Travas: o freio por IP (só o
// hash, com pimenta) e por academia, o captcha quando TURNSTILE_SECRET_KEY
// existe e um campo-isca. A gravação é uma função só no banco
// (`gravar_mapa_publico`, só a service role): o lead, o Mapa, as respostas e
// a prova do aceite pelo botão "Começar", na mesma transação.
//
// A autoleitura postural (01/12/2026): depois de gravar o Mapa, a função pede
// ao banco um token de uso único (30 minutos) e o devolve ao navegador. A
// leitura volta com `acao: "leitura"` e o token, nunca com id de lead: o banco
// liga a leitura ao lead daquele Mapa (`gravar_leitura_postural_do_mapa`).
// Só pontos, achados e silhueta; as medidas e os achados gravados são
// recalculados aqui, dos pontos, pela regra pura (`leitura.ts`).
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};
const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

function ipDoCliente(req: Request): string | null {
  const encaminhado = req.headers.get("x-forwarded-for");
  if (encaminhado) return encaminhado.split(",")[0].trim() || null;
  return req.headers.get("cf-connecting-ip") ?? req.headers.get("x-real-ip");
}

// IP é dado pessoal: só o hash com pimenta, na chave do freio.
async function hashDoIp(ip: string, pimenta: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${pimenta}:${ip}`));
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

servir("mapa-publico", async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return jsonResponse({ error: "Method not allowed" }, 405);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceRoleKey) return jsonResponse({ error: "Configuração do servidor incompleta." }, 500);
  const admin = createClient(supabaseUrl, serviceRoleKey);

  const corpo = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  // Campo-isca: responde como se tivesse dado certo, para o robô não aprender.
  if (typeof corpo.website === "string" && corpo.website.trim()) return jsonResponse({ ok: true });

  if (corpo.acao === "leitura") return await gravarLeitura(req, admin, serviceRoleKey, corpo);

  const validacao = validarMapaPublico(corpo);
  if (!validacao.ok) return jsonResponse({ error: validacao.erro, menor: validacao.menor ?? false }, 400);
  const pedido = validacao.pedido;

  const ip = ipDoCliente(req);
  const regras = [{ chave: `mapa-publico:academia:${pedido.slug}`, limite: 300, janelaSeg: 86_400 }];
  // No dia de avaliações (`?dia=`), todo mundo responde no Wi-Fi da academia
  // parceira, pelo mesmo IP: o limite por IP sobe. Continuam o captcha e o
  // limite por academia, e o código do dia é conferido pelo banco.
  const limiteIp = pedido.dia ? 120 : 5;
  if (ip) regras.unshift({ chave: `mapa-publico:ip:${await hashDoIp(ip, serviceRoleKey)}`, limite: limiteIp, janelaSeg: 3_600 });
  if (!(await dentroDoFreio(admin, regras))) return jsonResponse({ error: MENSAGEM_FREIO }, 429);

  const segredoCaptcha = Deno.env.get("TURNSTILE_SECRET_KEY");
  if (segredoCaptcha) {
    const captcha = await verificarCaptcha(typeof corpo.captcha_token === "string" ? corpo.captcha_token : undefined, ip, segredoCaptcha);
    if (captcha === "recusado") {
      return jsonResponse({ error: "Não conseguimos confirmar a verificação de segurança. Recarregue a página e tente de novo." }, 400);
    }
  }

  const userAgent = (req.headers.get("user-agent") ?? "").slice(0, 300) || null;
  // O dia de avaliações (Módulo Parceiro, 01/12/2026): o lead nasce com a
  // parceira e o dia, e o aceite é a linha do dia (com a parceira).
  const { data: gravado, error } = pedido.dia
    ? await admin.rpc("gravar_mapa_publico_do_dia", {
        _codigo: pedido.dia,
        _nome: pedido.nome,
        _telefone: pedido.telefone,
        _respostas: pedido.respostas,
        _caminho: pedido.caminho,
        _primeira_conquista: pedido.conquista,
        _faixa_idade: pedido.faixa,
        _user_agent: userAgent,
      })
    : await admin.rpc("gravar_mapa_publico", {
        _slug: pedido.slug,
        _nome: pedido.nome,
        _telefone: pedido.telefone,
        _origem: pedido.origem,
        _respostas: pedido.respostas,
        _caminho: pedido.caminho,
        _primeira_conquista: pedido.conquista,
        _faixa_idade: pedido.faixa,
        _primeiro_check: 30,
        _user_agent: userAgent,
      });
  if (error) {
    if (error.code === "P0002") return jsonResponse({ error: pedido.dia ? "Dia de avaliações não encontrado." : "Academia não encontrada." }, 404);
    if (error.code === "P0001") return jsonResponse({ error: error.message }, 400);
    console.error("mapa-publico: falha ao gravar", resumoDoErro(error));
    return jsonResponse({ error: "Não foi possível enviar agora. Tente de novo em instantes." }, 500);
  }
  // O token da autoleitura. Se falhar, o Mapa já está gravado: a pessoa vê a
  // prévia sem o convite da leitura.
  const mapaId = (gravado as { mapa_id?: string } | null)?.mapa_id;
  let leituraToken: string | null = null;
  if (mapaId) {
    const { data: token, error: erroToken } = await admin.rpc("emitir_token_leitura_do_mapa", { _mapa_id: mapaId });
    if (erroToken) console.error("mapa-publico: falha ao emitir o token da leitura", resumoDoErro(erroToken));
    else leituraToken = typeof token === "string" ? token : null;
  }
  return jsonResponse({ ok: true, leitura_token: leituraToken });
});

async function gravarLeitura(req: Request, admin: SupabaseClient, pimenta: string, corpo: Record<string, unknown>): Promise<Response> {
  const validacao = validarLeituraDoMapa(corpo);
  if (!validacao.ok) return jsonResponse({ error: validacao.erro }, 400);
  const pedido = validacao.pedido;

  const ip = ipDoCliente(req);
  const regras = [{ chave: `mapa-publico:leitura:token:${pedido.token.slice(0, 16)}`, limite: 5, janelaSeg: 3_600 }];
  // A leitura já é presa ao token (uso único, 30 minutos); o limite por IP é
  // largo para o dia de avaliações, em que todos dividem o Wi-Fi da academia.
  if (ip) regras.unshift({ chave: `mapa-publico:leitura:ip:${await hashDoIp(ip, pimenta)}`, limite: 120, janelaSeg: 3_600 });
  if (!(await dentroDoFreio(admin, regras))) return jsonResponse({ error: MENSAGEM_FREIO }, 429);

  const segredoCaptcha = Deno.env.get("TURNSTILE_SECRET_KEY");
  if (segredoCaptcha) {
    const captcha = await verificarCaptcha(typeof corpo.captcha_token === "string" ? corpo.captcha_token : undefined, ip, segredoCaptcha);
    if (captcha === "recusado") {
      return jsonResponse({ error: "Não conseguimos confirmar a verificação de segurança. Tente de novo." }, 400);
    }
  }

  const { error } = await admin.rpc("gravar_leitura_postural_do_mapa", {
    _token: pedido.token,
    _versao_regra: pedido.versao_regra,
    _medidas: pedido.medidas,
    _achados: pedido.achados,
    _pontos: pedido.pontos,
    _silhueta: pedido.silhueta,
    _user_agent: (req.headers.get("user-agent") ?? "").slice(0, 300) || null,
  });
  if (error) {
    if (error.code === "P0002") return jsonResponse({ error: error.message }, 410);
    if (error.code === "P0001") return jsonResponse({ error: error.message }, 400);
    console.error("mapa-publico: falha ao gravar a leitura", resumoDoErro(error));
    return jsonResponse({ error: "Não foi possível enviar a leitura agora. Tente de novo em instantes." }, 500);
  }
  // A estimativa da composição por foto só aparece para a pessoa com o interruptor ligado
  // (Visão Master → Calibração); erro na leitura conta como desligado.
  const { data: visivel, error: erroVisivel } = await admin.rpc("estimativa_corporal_visivel");
  return jsonResponse({ ok: true, estimativa_visivel: !erroVisivel && visivel === true });
}
