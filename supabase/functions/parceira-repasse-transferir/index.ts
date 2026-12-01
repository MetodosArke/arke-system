import { createClient } from "npm:@supabase/supabase-js@2";
import { ambienteAsaas } from "../_shared/asaas.ts";
import { acessoArkefit } from "../_shared/acessoArkefit.ts";
import { verificada } from "../_shared/verificacao.ts";
import { servir } from "../_shared/servir.ts";
import { resumoDoErro } from "../_shared/resumoDoErro.ts";
import { criarTransferenciaPix, type TipoChavePix } from "./fluxo.ts";

// O repasse mensal da parceira sem conta no Asaas (Módulo Parceiro,
// 01/12/2026): a saída de dinheiro da conta da ArkeFit. Só o Sócio, com as
// duas etapas, depois de conferir na tela o valor e o destino. A rotina do
// banco só cria o repasse; nunca chama esta função (`repasseParceira.guarda`).
//
// A ordem importa: (1) o Sócio verificado; (2) a reserva no banco, que
// reconfere o valor contra as comissões e contra o que a tela mostrou, trava
// o destino, passa a `transferindo` e audita quem autorizou (o segundo pedido
// é recusado ali: nunca duas transferências vivas por repasse); (3) o PIX no
// Asaas, com a referência do repasse; (4) o id gravado, ou a falha, que volta
// à conferência. O aviso do Asaas (`TRANSFER_DONE`) marca pago no webhook.
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};
const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

servir("parceira-repasse-transferir", async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return jsonResponse({ error: "Method not allowed" }, 405);

  const authHeader = req.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) return jsonResponse({ error: "Sessão inválida. Faça login novamente." }, 401);
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !anonKey || !serviceRoleKey) return jsonResponse({ error: "Configuração do servidor incompleta." }, 500);

  const corpo = (await req.json().catch(() => ({}))) as { repasse_id?: unknown; valor_conferido?: unknown };
  const repasseId = typeof corpo.repasse_id === "string" && UUID.test(corpo.repasse_id) ? corpo.repasse_id : null;
  const valorConferido = typeof corpo.valor_conferido === "number" ? corpo.valor_conferido : NaN;
  if (!repasseId || !(valorConferido > 0)) return jsonResponse({ error: "Informe o repasse e o valor conferido." }, 400);

  // (1) O Sócio, com as duas etapas: conferido aqui e de novo no banco.
  const asUser = createClient(supabaseUrl, anonKey, { global: { headers: { Authorization: authHeader } } });
  const { data: claims, error: claimsError } = await asUser.auth.getClaims(authHeader.replace("Bearer ", ""));
  const callerId = typeof claims?.claims?.sub === "string" ? claims.claims.sub : null;
  if (claimsError || !callerId) return jsonResponse({ error: "Sessão inválida. Faça login novamente." }, 401);
  const socio = verificada(claims?.claims) ? await acessoArkefit(asUser, claims?.claims, "socio") : false;
  if (socio === null) return jsonResponse({ error: "Não foi possível conferir o acesso." }, 500);
  if (!socio) return jsonResponse({ error: "Só o Sócio da ArkeFit, com as duas etapas, autoriza o repasse." }, 403);

  // (2) A reserva no banco: valor recontado, destino travado, auditoria.
  const admin = createClient(supabaseUrl, serviceRoleKey);
  const { data: reserva, error: erroReserva } = await admin.rpc("reservar_transferencia_repasse", {
    _repasse_id: repasseId,
    _valor_conferido: valorConferido,
    _ator: callerId,
  });
  if (erroReserva) {
    if (erroReserva.code === "P0001") return jsonResponse({ error: erroReserva.message }, 409);
    if (erroReserva.code === "P0002") return jsonResponse({ error: "Repasse não encontrado." }, 404);
    if (erroReserva.code === "42501") return jsonResponse({ error: "Só o Sócio da ArkeFit autoriza o repasse." }, 403);
    console.error("parceira-repasse-transferir: falha na reserva", resumoDoErro(erroReserva));
    return jsonResponse({ error: "Não foi possível reservar o repasse. Nada foi transferido." }, 500);
  }
  const r = reserva as { referencia: string; valor: number; periodo: string; chave: string; tipo: string; status_parceira: string };

  const registrar = async (transferId: string | null, falha: string | null) => {
    const { error } = await admin.rpc("registrar_transferencia_repasse", {
      _repasse_id: repasseId,
      _referencia: r.referencia,
      _transfer_id: transferId,
      _falha: falha,
    });
    if (error) console.error("parceira-repasse-transferir: falha ao registrar", resumoDoErro(error));
    return !error;
  };

  // (3) O PIX, da conta da ArkeFit (a parceira em trial é homologação: sandbox).
  const ambiente = ambienteAsaas(r.status_parceira, (n) => Deno.env.get(n));
  if ("erro" in ambiente) {
    await registrar(null, "Configuração do Asaas incompleta.");
    return jsonResponse({ error: ambiente.erro }, 500);
  }
  const resultado = await criarTransferenciaPix(
    ambiente.api,
    { "Content-Type": "application/json", access_token: ambiente.chave },
    {
      valor: Number(r.valor),
      chave: r.chave,
      tipo: r.tipo as TipoChavePix,
      referencia: r.referencia,
      descricao: `ArkeFit - repasse das indicações de ${String(r.periodo).slice(0, 7)}`,
    },
  );

  // (4) O id, ou a falha (volta à conferência).
  if (!resultado.ok) {
    console.error("parceira-repasse-transferir: Asaas recusou", resultado.status);
    await registrar(null, resultado.erro);
    return jsonResponse({ error: `O Asaas recusou a transferência: ${resultado.erro} O repasse voltou para a conferência.` }, 502);
  }
  if (!(await registrar(resultado.transferencia.id, null))) {
    return jsonResponse(
      {
        error: "A transferência foi criada no Asaas, mas não foi gravada aqui. Não autorize de novo: confira no Asaas.",
        transfer_id: resultado.transferencia.id,
      },
      500,
    );
  }
  return jsonResponse({ ok: true, transfer_id: resultado.transferencia.id, status: resultado.transferencia.status ?? null });
});
