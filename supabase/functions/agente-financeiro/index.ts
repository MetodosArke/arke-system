import { createClient } from "npm:@supabase/supabase-js@2";
import { montarEmail, temOQueDizer, type Rodada } from "./email.ts";
import { registrarExecucao } from "../_shared/execucao.ts";
import { servir } from "../_shared/servir.ts";
import { resumoDoErro } from "../_shared/resumoDoErro.ts";
import { linkDoApp } from "../_shared/linkDoApp.ts";
import { hojeBrasilia } from "../_shared/data.ts";
import { cabecalhosDoResend, chaveDeIdempotencia, envioAceito, resumoParaChave } from "../_shared/idempotenciaEmail.ts";

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

const NOME = "agente-financeiro";

// O agente financeiro, etapa 1: todo dia às 9h30 de Brasília (cron
// `arke-agente-financeiro`) lê o que pede ação no dinheiro da ArkeFit e avisa
// os sócios por e-mail, só do que é novo; na segunda, com o resumo da semana.
// Só lê: não cobra, não transfere e não escreve no razão. Sem IA.
servir("agente-financeiro", async (req: Request) => {
  if (req.method !== "POST") return jsonResponse({ error: "Method not allowed" }, 405);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const resendKey = Deno.env.get("RESEND_API_KEY");
  if (!supabaseUrl || !serviceRoleKey) return jsonResponse({ error: "Configuração do servidor incompleta." }, 500);
  const admin = createClient(supabaseUrl, serviceRoleKey);

  const token = req.headers.get("x-alerta-token");
  const { data: valido } = token ? await admin.rpc("conferir_token_alerta_rotinas", { _token: token }) : { data: false };
  if (!valido) return jsonResponse({ error: "Não autorizado." }, 401);

  const falhar = async (motivo: string, status = 500) => {
    console.error(`${NOME}: ${motivo}`);
    await registrarExecucao(admin, NOME, false, motivo);
    return jsonResponse({ error: "O agente financeiro não concluiu a rodada." }, status);
  };

  try {
    const { data, error } = await admin.rpc("agente_financeiro_preparar");
    if (error || !data) return await falhar(`preparar: ${resumoDoErro(error)}`);
    const rodada = data as Rodada;
    if (!rodada.ativo || !temOQueDizer(rodada)) {
      await registrarExecucao(admin, NOME, true);
      return jsonResponse({ ok: true, enviado: false, motivo: rodada.ativo ? "sem_novidade" : "desligado" });
    }

    if (!resendKey) return await falhar("RESEND_API_KEY ausente");
    const { data: dest, error: erroDest } = await admin.rpc("emails_superadmin");
    const emails = ((dest ?? []) as { email: string }[]).map((d) => d.email).filter(Boolean);
    if (erroDest || !emails.length) return await falhar(`sem destinatário: ${resumoDoErro(erroDest)}`);

    const m = montarEmail(rodada, linkDoApp(Deno.env.get("SITE_URL"), "/superadmin/financeiro"));
    const r = await fetch("https://api.resend.com/emails", {
      signal: AbortSignal.timeout(15_000),
      method: "POST",
      // A chave leva o conteúdo: o mesmo e-mail não sai duas vezes no dia, e o
      // que tem novidade nunca é tomado por repetido.
      headers: cabecalhosDoResend(resendKey, chaveDeIdempotencia(NOME, hojeBrasilia(), await resumoParaChave(m.assunto, m.texto))),
      body: JSON.stringify({
        from: Deno.env.get("EMAIL_ALERTAS_FROM") ?? "ArkeFit Alertas <alertas@arkefit.com.br>",
        to: emails,
        subject: m.assunto,
        html: m.html,
        text: m.texto,
      }),
    });
    // Só o status vai para o log: a resposta do Resend ecoa os endereços.
    if (!envioAceito(r.status)) return await falhar(`Resend recusou HTTP ${r.status}`, 502);

    const { error: erroRegistro } = await admin.rpc("agente_financeiro_registrar_envio", {
      _novas: rodada.novidades.map((i) => i.chave),
      _lembretes: rodada.lembretes.map((i) => i.chave),
      _resumo: rodada.resumo !== null,
    });
    if (erroRegistro) return await falhar(`registrar o envio: ${resumoDoErro(erroRegistro)}`);

    await registrarExecucao(admin, NOME, true);
    return jsonResponse({ ok: true, enviado: true, novidades: rodada.novidades.length, lembretes: rodada.lembretes.length });
  } catch (erro) {
    return await falhar(`inesperado: ${resumoDoErro(erro)}`);
  }
});
