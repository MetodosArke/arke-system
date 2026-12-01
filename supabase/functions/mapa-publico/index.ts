import { createClient } from "npm:@supabase/supabase-js@2";
import { verificarCaptcha } from "../_shared/captcha.ts";
import { dentroDoFreio, MENSAGEM_FREIO } from "../_shared/freio.ts";
import { resumoDoErro } from "../_shared/resumoDoErro.ts";
import { servir } from "../_shared/servir.ts";
import { validarMapaPublico } from "./validar.ts";

// O link público do Mapa ARKE (`/#/mapa/<slug>?origem=...`, especificação de
// 25/11/2026). Endpoint público (verify_jwt = false): o interessado responde
// a Essencial e vira lead em `novo` no Funil. Travas: o freio por IP (só o
// hash, com pimenta) e por academia, o captcha quando TURNSTILE_SECRET_KEY
// existe e um campo-isca. A gravação é uma função só no banco
// (`gravar_mapa_publico`, só a service role): o lead, o Mapa, as respostas e
// a prova do aceite pelo botão "Começar", na mesma transação.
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

  const validacao = validarMapaPublico(corpo);
  if (!validacao.ok) return jsonResponse({ error: validacao.erro, menor: validacao.menor ?? false }, 400);
  const pedido = validacao.pedido;

  const ip = ipDoCliente(req);
  const regras = [{ chave: `mapa-publico:academia:${pedido.slug}`, limite: 300, janelaSeg: 86_400 }];
  if (ip) regras.unshift({ chave: `mapa-publico:ip:${await hashDoIp(ip, serviceRoleKey)}`, limite: 5, janelaSeg: 3_600 });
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
  const { error } = pedido.dia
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
  return jsonResponse({ ok: true });
});
