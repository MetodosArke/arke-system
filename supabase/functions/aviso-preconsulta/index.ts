import { createClient } from "npm:@supabase/supabase-js@2";
import { descreverErro, registrarExecucao } from "../_shared/execucao.ts";
import { resumoDoErro } from "../_shared/resumoDoErro.ts";
import { todasAsLinhas } from "../_shared/paginar.ts";
import { dataBrasilia } from "../_shared/data.ts";
import { emLotes, VALIDADE_SEG } from "../_shared/avisoPush.ts";
import { enviarAvisos, type Inscricao } from "../_shared/push.ts";
import { cabecalhosDoResend, chaveDeIdempotencia, envioAceito, resumoParaChave } from "../_shared/idempotenciaEmail.ts";
import { linkDoApp } from "../_shared/linkDoApp.ts";
import { servir } from "../_shared/servir.ts";
import { AVISO_PUSH_PRECONSULTA, dentroDoHorario, emailDaPreconsulta, horaBrasilia, TOPICO_PUSH_PRECONSULTA } from "./regras.ts";

// O aviso D-3 da pré-consulta do Método (01/12/2026): a consulta marcada que
// começa em até 3 dias recebe um aviso no celular e um e-mail, uma vez. Só o
// cron chama, com o token do alerta de rotinas. Quem recebe vem do banco
// (`alunos_para_aviso_preconsulta`); o texto, de regras.ts.
//
// Cada aviso é reservado no banco antes de sair (`reservar_aviso_preconsulta`,
// que carimba `consultas_metodo.aviso_d3_em`): duas rodadas ao mesmo tempo não
// mandam o mesmo aviso, e o reservado que não chegou não sai de novo. Menos
// um aviso é melhor que dois. Remarcar a consulta para outro dia limpa o
// carimbo, e o aviso sai de novo para a data nova.

const NOME = "aviso-preconsulta";

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

type Linha = { consulta_id: string; aluno_id: string; user_id: string; email: string | null; nome: string; tipo: string; marcada_para: string };
type Email = { from: string; to: string[]; subject: string; html: string; text: string };

servir("aviso-preconsulta", async (req: Request) => {
  if (req.method !== "POST") return jsonResponse({ error: "Method not allowed" }, 405);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceRoleKey) return jsonResponse({ error: "Configuração do servidor incompleta." }, 500);
  const admin = createClient(supabaseUrl, serviceRoleKey);

  const token = req.headers.get("x-alerta-token");
  const doCron = token ? !!(await admin.rpc("conferir_token_alerta_rotinas", { _token: token })).data : false;
  if (!doCron) return jsonResponse({ error: "Não autorizado." }, 401);

  try {
    const agora = new Date();
    if (!dentroDoHorario(horaBrasilia(agora))) {
      await registrarExecucao(admin, NOME, true);
      return jsonResponse({ ok: true, fora_do_horario: true });
    }
    // Sem as chaves, nada sai: reservar agora gastaria o aviso.
    const resendKey = Deno.env.get("RESEND_API_KEY");
    if (!resendKey || !Deno.env.get("VAPID_PRIVATE_KEY")) {
      await registrarExecucao(admin, NOME, false, "RESEND_API_KEY ou VAPID_PRIVATE_KEY ausente");
      return jsonResponse({ error: "Avisos sem configuração." }, 500);
    }
    const siteUrl = Deno.env.get("SITE_URL");
    const de = Deno.env.get("EMAIL_ACESSO_FROM") ?? "ArkeFit <acesso@arkefit.com.br>";
    const hoje = dataBrasilia(agora);

    const candidatos = await todasAsLinhas<Linha>((inicio, fim) =>
      admin.rpc("alunos_para_aviso_preconsulta").order("consulta_id").range(inicio, fim),
    );

    const pessoas = new Set<string>();
    const emails: { reserva: string; email: Email }[] = [];
    let reservados = 0;
    let falhas = 0;
    for (const c of candidatos) {
      const { data: reservou, error } = await admin.rpc("reservar_aviso_preconsulta", { _consulta_id: c.consulta_id });
      if (error) {
        falhas++;
        console.error(`${NOME}: reserva recusada`, error.code);
        continue;
      }
      // Falso: outra rodada reservou antes.
      if (!reservou) continue;
      reservados++;
      pessoas.add(c.user_id);
      if (c.email) {
        const conteudo = emailDaPreconsulta({
          nome: c.nome,
          tipo: c.tipo,
          marcadaPara: c.marcada_para,
          link: linkDoApp(siteUrl, `/app/preconsulta/${c.consulta_id}`),
        });
        emails.push({
          reserva: c.consulta_id,
          email: { from: de, to: [c.email], subject: conteudo.assunto, html: conteudo.html, text: conteudo.texto },
        });
      }
    }

    // Os e-mails em lotes de 100 (`/emails/batch`), com a chave do lote pelo
    // resumo das consultas: a mesma rodada repetida não manda de novo.
    let emailsEnviados = 0;
    for (const lote of emLotes(emails, 100)) {
      const chave = chaveDeIdempotencia("aviso-preconsulta", hoje, await resumoParaChave(...lote.map((e) => e.reserva)));
      try {
        const r = await fetch("https://api.resend.com/emails/batch", {
          method: "POST",
          headers: cabecalhosDoResend(resendKey, chave),
          body: JSON.stringify(lote.map((e) => e.email)),
          signal: AbortSignal.timeout(30_000),
        });
        // Só o status vai para log: a resposta do Resend ecoa os endereços.
        if (envioAceito(r.status)) emailsEnviados += lote.length;
        else {
          falhas++;
          console.error(`${NOME}: Resend recusou o lote`, r.status);
        }
      } catch (e) {
        falhas++;
        console.error(`${NOME}: Resend`, resumoDoErro(e));
      }
    }

    // Um aviso no celular por pessoa. Os ids vão em lotes de 200.
    const inscricoes: Inscricao[] = [];
    for (const lote of emLotes([...pessoas], 200)) {
      inscricoes.push(
        ...(await todasAsLinhas<Inscricao>((inicio, fim) =>
          admin.from("push_subscriptions").select("endpoint, p256dh, auth").in("user_id", lote).order("id").range(inicio, fim),
        )),
      );
    }
    const { enviados: pushEnviados } = inscricoes.length
      ? await enviarAvisos(admin, inscricoes, AVISO_PUSH_PRECONSULTA, {
          validadeSeg: VALIDADE_SEG.retencao,
          topico: TOPICO_PUSH_PRECONSULTA,
          urgencia: "normal",
        })
      : { enviados: 0 };

    if (falhas) await registrarExecucao(admin, NOME, false, `${falhas} falha(s) na reserva ou no envio`);
    else await registrarExecucao(admin, NOME, true);
    return jsonResponse({ ok: falhas === 0, candidatos: candidatos.length, reservados, emails: emailsEnviados, avisos_celular: pushEnviados, falhas });
  } catch (e) {
    console.error(`${NOME}: erro inesperado`, resumoDoErro(e));
    await registrarExecucao(admin, NOME, false, descreverErro(e));
    return jsonResponse({ error: "Erro inesperado." }, 500);
  }
});
