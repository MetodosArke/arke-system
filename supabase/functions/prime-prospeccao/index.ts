import { createClient } from "npm:@supabase/supabase-js@2";
import { verificada } from "../_shared/verificacao.ts";
import { acessoArkefit } from "../_shared/acessoArkefit.ts";
import { servir } from "../_shared/servir.ts";
import { pedidoParaPrime, respostaParaTela } from "./fluxo.ts";

// O Atendimento da Visão Master (25/11/2026): pede ao Prime, o sistema da Icon
// Prime, o link de entrada no Prime embutido (atendimento.arkefit.com.br). A
// base, as ligações da Roberta e o WhatsApp da ArkeFit ficam todos lá
// (docs/INTEGRACAO_PRIME.md). A chave do Prime nunca sai do servidor. O nome
// da pasta ficou da tela Prospecção, que saiu em 25/11/2026.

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
  if (!comercial) return jsonResponse({ error: "Apenas a equipe comercial da ArkeFit usa o Atendimento." }, 403);

  let entrada: unknown;
  try {
    entrada = await req.json();
  } catch {
    return jsonResponse({ error: "Pedido inválido." }, 400);
  }
  const pedido = pedidoParaPrime(entrada);
  if ("erro" in pedido) return jsonResponse({ error: pedido.erro }, 400);

  // Sem a chave, o Atendimento está desligado de propósito: 503, fora do Sentry.
  const chave = Deno.env.get("PRIME_API_KEY");
  if (!chave) return jsonResponse({ error: "O Atendimento ainda não está ligado: falta a chave do Prime." }, 503);

  let resposta: Response;
  try {
    resposta = await fetch(`${PRIME_API}${pedido.caminho}`, {
      method: pedido.metodo,
      headers: { Authorization: `Bearer ${chave}`, "Content-Type": "application/json" },
      body: JSON.stringify(pedido.corpo),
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
