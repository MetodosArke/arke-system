import { createClient } from "npm:@supabase/supabase-js@2";
import { topicoDoId, VALIDADE_SEG } from "../_shared/avisoPush.ts";
import { enviarAvisos } from "../_shared/push.ts";
import { servir } from "../_shared/servir.ts";
import { assinaturaConfere, avisoDaEquipe, lerAviso } from "./fluxo.ts";

// Os avisos do Prime (24/11/2026): cada resultado de ligação, mensagem no
// WhatsApp, contato novo, conversa passada e horário marcado da Prospecção
// (docs/INTEGRACAO_PRIME.md). Pública, porque quem chama é o Prime, mas
// assinada: a assinatura é conferida no corpo cru, antes do parse, e a errada
// leva 401. O aviso fica em `prime_eventos`, e o Prime reenvia em 1 min,
// 10 min, 1 h e 6 h se a resposta não for 2xx: o aviso repetido responde 200.

const json = (corpo: unknown, status = 200) =>
  new Response(JSON.stringify(corpo), { status, headers: { "Content-Type": "application/json" } });

servir("prime-webhook", async (req: Request) => {
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const segredo = Deno.env.get("PRIME_WEBHOOK_SEGREDO");
  if (!segredo) return json({ error: "Avisos do Prime desligados." }, 503);

  const corpo = await req.text();
  if (corpo.length > 512_000) return json({ error: "Corpo grande demais." }, 413);
  if (!(await assinaturaConfere(corpo, segredo, req.headers.get("X-Prime-Assinatura")))) {
    return json({ error: "Assinatura inválida." }, 401);
  }

  const aviso = lerAviso(corpo);
  // Assinado mas fora do formato (um evento novo do Prime): 200, para o Prime
  // não insistir, e nada gravado.
  if (!aviso) return json({ ok: true, ignorado: true });

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceRoleKey) return json({ error: "Configuração do servidor incompleta." }, 500);
  const admin = createClient(supabaseUrl, serviceRoleKey);

  const { error } = await admin
    .from("prime_eventos")
    .insert({ prime_id: aviso.primeId, evento: aviso.evento, quando: aviso.quando, dados: aviso.dados });
  if (error?.code === "23505") return json({ ok: true, repetido: true });
  if (error) {
    // 500: o Prime tenta de novo.
    console.error("prime-webhook: aviso não gravado", error.code);
    return json({ error: "Não foi possível gravar o aviso." }, 500);
  }

  const push = avisoDaEquipe(aviso);
  if (push) {
    // A equipe comercial: os Sócios e o nível Comercial ativo.
    const [socios, comerciais] = await Promise.all([
      admin.from("user_roles").select("user_id").eq("role", "superadmin"),
      admin.from("equipe_arkefit").select("user_id").eq("ativo", true).contains("niveis", ["comercial"]),
    ]);
    const erroEquipe = socios.error ?? comerciais.error;
    if (erroEquipe) {
      // O aviso já está gravado: a falta do push não pede reenvio.
      console.error("prime-webhook: equipe indisponível para o aviso", erroEquipe.code);
      return json({ ok: true, push: false });
    }
    const destino = [...new Set([...(socios.data ?? []), ...(comerciais.data ?? [])].map((r: { user_id: string }) => r.user_id))];
    if (destino.length) {
      const { data: inscricoes, error: erroInscricoes } = await admin
        .from("push_subscriptions")
        .select("endpoint, p256dh, auth")
        .in("user_id", destino);
      if (erroInscricoes) console.error("prime-webhook: inscrições indisponíveis", erroInscricoes.code);
      else if (inscricoes?.length) {
        const topico = topicoDoId(push.contatoId);
        await enviarAvisos(
          admin,
          inscricoes,
          { title: push.title, body: push.body, url: push.url, tag: topico ? `prime:${topico}` : null },
          { validadeSeg: VALIDADE_SEG.chat, topico, urgencia: "high" },
        );
      }
    }
  }

  return json({ ok: true });
});
