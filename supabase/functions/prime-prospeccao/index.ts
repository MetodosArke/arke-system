import { createClient } from "npm:@supabase/supabase-js@2";
import { verificada } from "../_shared/verificacao.ts";
import { acessoArkefit } from "../_shared/acessoArkefit.ts";
import { servir } from "../_shared/servir.ts";
import { pedidoParaPrime, respostaParaTela } from "./fluxo.ts";

// A Prospecção da Visão Master (24/11/2026): o proxy autenticado para a API do
// Prime, o sistema da Icon Prime que guarda a base de academias, faz as
// ligações (a Roberta) e conversa pelo WhatsApp da ArkeFit com quem aceitou.
// O ArkeFit não guarda a base nem fala com a Meta: só mostra e opera, por
// aqui (docs/INTEGRACAO_PRIME.md). A chave do Prime nunca sai do servidor.

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const jsonResponse = (body: unknown, status = 200) =>
  // no-store: a resposta de `abrir_prime` é um link de entrada de uso único.
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" } });

const PRIME_API = "https://iconprime.com.br/api/v1";
const PRAZO_MS = 20_000;

servir("prime-prospeccao", async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return jsonResponse({ error: "Method not allowed" }, 405);

  const authHeader = req.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) return jsonResponse({ error: "Sessão inválida." }, 401);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  if (!supabaseUrl || !anonKey) return jsonResponse({ error: "Configuração do servidor incompleta." }, 500);

  const asUser = createClient(supabaseUrl, anonKey, { global: { headers: { Authorization: authHeader } } });
  const { data: claims, error: claimsError } = await asUser.auth.getClaims(authHeader.replace("Bearer ", ""));
  if (claimsError || typeof claims?.claims?.sub !== "string") return jsonResponse({ error: "Sessão inválida." }, 401);

  // A área comercial da Visão Master: o Sócio, ou o Comercial da equipe
  // contratada, sempre com as duas etapas. A pergunta vai ao banco com a
  // sessão de quem chama (`acesso_arkefit('comercial')`).
  const comercial = verificada(claims?.claims) ? await acessoArkefit(asUser, claims?.claims, "comercial") : false;
  if (comercial === null) return jsonResponse({ error: "Erro ao validar permissões." }, 500);
  if (!comercial) return jsonResponse({ error: "Apenas a equipe comercial da ArkeFit usa a Prospecção." }, 403);

  let entrada: unknown;
  try {
    entrada = await req.json();
  } catch {
    return jsonResponse({ error: "Pedido inválido." }, 400);
  }
  const pedido = pedidoParaPrime(entrada);
  if ("erro" in pedido) return jsonResponse({ error: pedido.erro }, 400);

  // Sem a chave, a Prospecção está desligada de propósito: 503, fora do Sentry.
  const chave = Deno.env.get("PRIME_API_KEY");
  if (!chave) return jsonResponse({ error: "A Prospecção ainda não está ligada: falta a chave do Prime." }, 503);

  let resposta: Response;
  try {
    resposta = await fetch(`${PRIME_API}${pedido.caminho}`, {
      method: pedido.metodo,
      headers: { Authorization: `Bearer ${chave}`, ...(pedido.corpo ? { "Content-Type": "application/json" } : {}) },
      body: pedido.corpo ? JSON.stringify(pedido.corpo) : undefined,
      signal: AbortSignal.timeout(PRAZO_MS),
    });
  } catch (e) {
    console.error("prime-prospeccao: Prime indisponível", e instanceof Error ? e.name : typeof e);
    return jsonResponse({ error: "O Prime não respondeu agora. Tente de novo em instantes." }, 504);
  }

  let corpo: unknown = null;
  try {
    corpo = await resposta.json();
  } catch {
    corpo = null;
  }
  if (!resposta.ok) console.warn("prime-prospeccao: o Prime respondeu", resposta.status);
  const tela = respostaParaTela(resposta.status, corpo);
  return jsonResponse(tela.corpo, tela.status);
});
