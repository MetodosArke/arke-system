import { createClient } from "npm:@supabase/supabase-js@2";
import { descreverErro, registrarExecucao } from "../_shared/execucao.ts";
import { resumoDoErro } from "../_shared/resumoDoErro.ts";
import { emLotes, VALIDADE_SEG } from "../_shared/avisoPush.ts";
import { enviarAvisos, type Inscricao } from "../_shared/push.ts";
import { cabecalhosDoResend, chaveDeIdempotencia, envioAceito } from "../_shared/idempotenciaEmail.ts";
import { linkDoApp } from "../_shared/linkDoApp.ts";
import { todasAsLinhas } from "../_shared/paginar.ts";
import { servir } from "../_shared/servir.ts";
import { avisoDoCelular, ehTipoDeAviso, emailDaConsulta, VAI_POR_EMAIL } from "./regras.ts";

// Os avisos do dia a dia entre a equipe e o aluno (11/12/2026): consulta
// marcada, remarcada ou cancelada, treino e dieta novos, avaliação física,
// aula cancelada ou confirmada, e, para o mentor, a pré-consulta e o check-in.
// Os gatilhos do banco põem cada um na fila `avisos_pendentes`; o cron chama
// esta função a cada minuto, com o token do alerta de rotinas.
//
// Cada aviso é reservado antes de sair (`reservar_avisos_pendentes` carimba
// `enviado_em`): duas rodadas ao mesmo tempo não mandam o mesmo aviso, e o
// reservado que falhou não sai de novo. Menos um aviso é melhor que dois.

const NOME = "avisar";
const LOTE = 200;

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

type Pendente = { id: string; para_user_id: string; tipo: string; ref_id: string; marcada_para: string | null; email: string | null; nome: string | null };

servir("avisar", async (req: Request) => {
  if (req.method !== "POST") return jsonResponse({ error: "Method not allowed" }, 405);
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceRoleKey) return jsonResponse({ error: "Configuração do servidor incompleta." }, 500);
  const admin = createClient(supabaseUrl, serviceRoleKey);

  const token = req.headers.get("x-alerta-token");
  const doCron = token ? !!(await admin.rpc("conferir_token_alerta_rotinas", { _token: token })).data : false;
  if (!doCron) return jsonResponse({ error: "Não autorizado." }, 401);

  try {
    // Sem a chave do push, nada sai: reservar agora gastaria o aviso.
    if (!Deno.env.get("VAPID_PRIVATE_KEY")) {
      await registrarExecucao(admin, NOME, false, "VAPID_PRIVATE_KEY ausente");
      return jsonResponse({ error: "Avisos sem configuração." }, 500);
    }
    const resendKey = Deno.env.get("RESEND_API_KEY");
    const siteUrl = Deno.env.get("SITE_URL");
    const de = Deno.env.get("EMAIL_ACESSO_FROM") ?? "ArkeFit <acesso@arkefit.com.br>";

    const { data, error } = await admin.rpc("reservar_avisos_pendentes", { _limite: LOTE });
    if (error) {
      console.error(`${NOME}: reserva recusada`, error.code);
      await registrarExecucao(admin, NOME, false, "reserva recusada");
      return jsonResponse({ error: "Reserva recusada." }, 500);
    }
    const pendentes = (data ?? []) as Pendente[];
    if (!pendentes.length) {
      await registrarExecucao(admin, NOME, true);
      return jsonResponse({ ok: true, avisos: 0 });
    }

    // As inscrições de quem recebe, de uma vez, em lotes de 200 ids.
    const porPessoa = new Map<string, Inscricao[]>();
    for (const lote of emLotes([...new Set(pendentes.map((p) => p.para_user_id))], 200)) {
      const insc = await todasAsLinhas<Inscricao & { user_id: string }>((inicio, fim) =>
        admin.from("push_subscriptions").select("user_id, endpoint, p256dh, auth").in("user_id", lote).order("id").range(inicio, fim),
      );
      for (const i of insc) {
        const lista = porPessoa.get(i.user_id) ?? [];
        lista.push({ endpoint: i.endpoint, p256dh: i.p256dh, auth: i.auth });
        porPessoa.set(i.user_id, lista);
      }
    }

    let enviados = 0;
    let emails = 0;
    let falhas = 0;
    for (const p of pendentes) {
      if (!ehTipoDeAviso(p.tipo)) continue;
      const inscricoes = porPessoa.get(p.para_user_id) ?? [];
      if (inscricoes.length) {
        const r = await enviarAvisos(admin, inscricoes, avisoDoCelular(p.tipo, p.ref_id), { validadeSeg: VALIDADE_SEG.chat, topico: null, urgencia: "normal" });
        enviados += r.enviados;
        falhas += r.falhas;
      }
      if (VAI_POR_EMAIL.has(p.tipo) && p.email && resendKey) {
        const c = emailDaConsulta({ tipo: p.tipo, nome: p.nome ?? "", marcadaPara: p.marcada_para, link: linkDoApp(siteUrl, "/app") });
        try {
          const r = await fetch("https://api.resend.com/emails", {
            method: "POST",
            headers: cabecalhosDoResend(resendKey, chaveDeIdempotencia(NOME, p.id)),
            body: JSON.stringify({ from: de, to: [p.email], subject: c.assunto, html: c.html, text: c.texto }),
            signal: AbortSignal.timeout(15_000),
          });
          // Só o status vai para log: a resposta do Resend ecoa o endereço.
          if (envioAceito(r.status)) emails++;
          else {
            falhas++;
            console.error(`${NOME}: Resend recusou`, r.status);
          }
        } catch (e) {
          falhas++;
          console.error(`${NOME}: Resend`, resumoDoErro(e));
        }
      }
    }

    if (falhas) await registrarExecucao(admin, NOME, false, `${falhas} falha(s) no envio`);
    else await registrarExecucao(admin, NOME, true);
    return jsonResponse({ ok: falhas === 0, avisos: pendentes.length, celular: enviados, emails, falhas });
  } catch (e) {
    console.error(`${NOME}: erro inesperado`, resumoDoErro(e));
    await registrarExecucao(admin, NOME, false, descreverErro(e));
    return jsonResponse({ error: "Erro inesperado." }, 500);
  }
});
