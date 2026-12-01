import { createClient } from "npm:@supabase/supabase-js@2";
import { hojeBrasilia } from "../_shared/data.ts";
import { servir } from "../_shared/servir.ts";
import {
  ambienteDoAviso,
  escopoDoAvisoDaAcademia,
  organizacaoDoEndereco,
  pistaDaReferencia,
  referenciaDaContaDaAcademia,
} from "./fluxo.ts";
import { resumoDoErro } from "../_shared/resumoDoErro.ts";
import { hashDoTokenWebhook, iguaisEmTempoConstante } from "../_shared/webhookAcademia.ts";

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

// Comparação em tempo constante — evita que diferenças no tempo de resposta
// de uma comparação de string comum (que sai no primeiro byte diferente)
// vazem informação sobre o ASAAS_WEBHOOK_SECRET byte a byte.
function timingSafeEqual(a: string, b: string): boolean {
  const bufA = new TextEncoder().encode(a);
  const bufB = new TextEncoder().encode(b);
  if (bufA.length !== bufB.length) return false;
  let resultado = 0;
  for (let i = 0; i < bufA.length; i++) {
    resultado |= bufA[i] ^ bufB[i];
  }
  return resultado === 0;
}

// Eventos de pagamento do Asaas que efetivamente mudam o status da assinatura/pagamento.
// https://docs.asaas.com/docs/webhook-events
const EVENTOS_CONFIRMADOS = new Set(["PAYMENT_CONFIRMED", "PAYMENT_RECEIVED"]);
const EVENTOS_ATRASADOS = new Set(["PAYMENT_OVERDUE"]);
const EVENTOS_ESTORNADOS = new Set(["PAYMENT_REFUNDED", "PAYMENT_CHARGEBACK_REQUESTED"]);
// Cobranca **removida**, que nao e estorno de dinheiro: e o que o Asaas manda
// para cada cobranca pendente quando a assinatura e cancelada. Tratar as duas
// como estorno confundia "nao ha o que pagar" com "houve devolucao" — e, com a
// condicao antiga do B2C, fazia cancelar uma assinatura BLOQUEAR o aluno.
const EVENTOS_REMOVIDOS = new Set(["PAYMENT_DELETED"]);

// Eventos que apenas **emitem** a cobrança, sem mudar o status de quem já
// pagou ou deixou de pagar. Não entram em EVENTOS_* acima de propósito: nada
// neles muda a situação da assinatura.
//
// Eles eram ignorados por completo, e isso abria o buraco que a rede de
// segurança B2C precisa fechar. Como a linha em `pagamentos` só nascia no
// primeiro evento que mudava status, um PAYMENT_OVERDUE perdido deixava a
// cobrança sem linha nenhuma — e uma verificação de "venceu e ninguém
// confirmou" não tem o que verificar se a cobrança não existe no banco.
// Registrando a emissão como `pendente` com o vencimento do Asaas, toda
// cobrança esperada passa a ter registro, e o vencimento vencido fala por si.
const EVENTOS_EMITIDOS = new Set(["PAYMENT_CREATED", "PAYMENT_UPDATED"]);

// Webhook do Asaas: recebe eventos de pagamento, registra em log de auditoria
// (idempotente por asaas_event_id/asaas_payment_id) e atualiza pagamentos e
// o status da assinatura do aluno. Não usa o JWT do Supabase — a autenticação
// é feita pelo token compartilhado configurado no próprio Asaas
// (header "asaas-access-token"), comparado ao secret ASAAS_WEBHOOK_SECRET.
/** Data `AAAA-MM-DD` de um campo do Asaas, ou nula. */
function dataDoAsaas(valor: unknown): string | null {
  return typeof valor === "string" && /^\d{4}-\d{2}-\d{2}/.test(valor) ? valor.slice(0, 10) : null;
}

// O supabase-js não lança erro: devolve `error`. Sem conferir, uma gravação
// que falhava (uma restrição do banco, por exemplo) seguia em frente e o aviso
// era marcado como processado. Aqui a falha vira exceção: o aviso fica com o
// erro registrado e sem `processado`, e o Vigia e a conferência diária o pegam.
async function exigir<T extends { error: unknown }>(consulta: PromiseLike<T>): Promise<T> {
  const resultado = await consulta;
  if (resultado.error) {
    const e = resultado.error as { code?: string; message?: string };
    throw new Error(`Falha no banco: ${e.code ?? ""} ${e.message ?? ""}`.trim());
  }
  return resultado;
}

servir("asaas-webhook", async (req: Request) => {
  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const webhookSecret = Deno.env.get("ASAAS_WEBHOOK_SECRET");
  // Segredo próprio da homologação. O Asaas não devolve o token configurado
  // (só `hasAuthToken`), então o sandbox não tem como reusar o de produção —
  // e não deveria: é credencial de teste, mais exposta por natureza.
  const webhookSecretSandbox = Deno.env.get("ASAAS_SANDBOX_WEBHOOK_SECRET");

  if (!supabaseUrl || !serviceRoleKey) {
    console.error("Missing required Supabase environment variables");
    return jsonResponse({ error: "Configuração do servidor incompleta." }, 500);
  }
  if (!webhookSecret) {
    console.error("ASAAS_WEBHOOK_SECRET não configurada");
    return jsonResponse({ error: "Webhook não configurado." }, 500);
  }

  const tokenRecebido = req.headers.get("asaas-access-token");
  const admin = createClient(supabaseUrl, serviceRoleKey);

  // Com `?org=<id>`, o aviso vem da conta Asaas da própria academia (a
  // cobrança na conta da academia, `organizations.cobranca_conta_academia`)
  // e só vale o token dela, conferido pelo hash guardado no registro do
  // webhook (`asaas_webhook_academia`). O ambiente é o do registro. Sem
  // `org`, valem os segredos da ArkeFit, como sempre: qual dos dois validou
  // decide o que o evento pode tocar.
  const endereco = organizacaoDoEndereco(req.url);
  if ("invalido" in endereco) {
    return jsonResponse({ error: "Assinatura do webhook inválida." }, 401);
  }
  const orgDoToken = endereco.org;
  let origemEvento: "producao" | "sandbox" | null = null;
  if (orgDoToken) {
    if (tokenRecebido) {
      const { data: registro, error: erroRegistro } = await admin
        .from("asaas_webhook_academia")
        .select("token_hash, ambiente")
        .eq("organization_id", orgDoToken)
        .maybeSingle();
      if (erroRegistro) {
        // Falha nossa não é token errado: o 500 faz o Asaas tentar de novo.
        console.error("Falha ao conferir o webhook da academia", resumoDoErro(erroRegistro));
        return jsonResponse({ error: "Falha ao conferir o webhook." }, 500);
      }
      if (registro && iguaisEmTempoConstante(await hashDoTokenWebhook(tokenRecebido), String(registro.token_hash))) {
        origemEvento = registro.ambiente === "sandbox" ? "sandbox" : "producao";
      }
    }
  } else {
    origemEvento = !tokenRecebido
      ? null
      : timingSafeEqual(tokenRecebido, webhookSecret)
        ? "producao"
        : webhookSecretSandbox && timingSafeEqual(tokenRecebido, webhookSecretSandbox)
          ? "sandbox"
          : null;
  }
  if (!origemEvento) {
    return jsonResponse({ error: "Assinatura do webhook inválida." }, 401);
  }

  let payload: Record<string, unknown>;
  try {
    payload = await req.json();
  } catch {
    return jsonResponse({ error: "Payload inválido." }, 400);
  }

  const tipoEvento = String(payload.event ?? "");
  const payment = (payload.payment ?? {}) as Record<string, unknown>;

  // A conta da academia também recebe as cobranças que ela faz por fora do
  // ARKE. Essas não são nossas: não são gravadas nem processadas.
  if (orgDoToken && !referenciaDaContaDaAcademia(payment.externalReference ? String(payment.externalReference) : null)) {
    return jsonResponse({ ok: true, ignorado: "cobrança fora do ARKE" });
  }
  const asaasPaymentId = payment.id ? String(payment.id) : null;
  const invoiceUrl = payment.invoiceUrl ? String(payment.invoiceUrl) : null;
  // Base da rede de segurança contra webhook perdido: sem a data de
  // vencimento não há como perguntar "esta cobrança venceu e ninguém
  // confirmou".
  const vencimento = payment.dueDate ? String(payment.dueDate) : null;
  // A data do pagamento é a do Asaas, e não a do dia em que o aviso chega.
  // A conferência diária e o Vigia reenviam avisos guardados, e no cartão o
  // PAYMENT_RECEIVED chega uns 30 dias depois do PAYMENT_CONFIRMED: com a data
  // do relógio, o pagamento mudava de mês na receita. `clientPaymentDate` é
  // quando o cliente pagou; no cartão, `paymentDate` fica vazio até o crédito.
  const dataDoPagamento =
    dataDoAsaas(payment.clientPaymentDate) ?? dataDoAsaas(payment.confirmedDate) ?? dataDoAsaas(payment.paymentDate) ?? hojeBrasilia();
  // Taxa que o Asaas descontou: sai da parte da ArkeFit (a academia recebe o
  // split em valor fixo), e é o que separa receita bruta de líquida. Na
  // emissão o netValue é estimado; na confirmação, definitivo — cada evento
  // regrava. Sem os dois números, fica de fora em vez de virar zero.
  const valorBruto = payment.value;
  const valorLiquido = payment.netValue;
  const taxaGateway =
    typeof valorBruto === "number" && typeof valorLiquido === "number" && valorLiquido > 0
      ? Math.max(0, Math.round((valorBruto - valorLiquido) * 100) / 100)
      : undefined;
  // Asaas não garante um id de evento estável em todos os planos; usamos
  // event+payment.id como chave de idempotência quando não houver um id próprio.
  // O aviso de transferência (o repasse da parceira, Módulo Parceiro) não tem
  // payment: a chave de idempotência usa o id da transferência.
  const transferencia = (payload.transfer ?? null) as Record<string, unknown> | null;
  const transferId = transferencia?.id ? String(transferencia.id) : null;
  const asaasEventId = payload.id ? String(payload.id) : `${tipoEvento}:${asaasPaymentId ?? transferId ?? "sem-payment"}`;

  // 1) Log de auditoria primeiro (sempre grava, mesmo que o processamento falhe depois)
  const { data: eventoExistente } = await admin
    .from("asaas_webhook_events")
    .select("id, processado")
    .eq("asaas_event_id", asaasEventId)
    .maybeSingle();

  if (eventoExistente?.processado) {
    // Idempotência: evento já processado, responde 200 sem repetir efeitos colaterais.
    return jsonResponse({ ok: true, idempotente: true });
  }

  const { data: eventoRegistrado, error: logError } = await admin
    .from("asaas_webhook_events")
    .upsert(
      {
        asaas_event_id: asaasEventId,
        asaas_payment_id: asaasPaymentId,
        tipo_evento: tipoEvento,
        payload,
      },
      { onConflict: "asaas_event_id" }
    )
    .select("id")
    .single();

  if (logError || !eventoRegistrado) {
    console.error("Falha ao registrar evento de webhook", resumoDoErro(logError));
    return jsonResponse({ error: "Falha ao registrar evento." }, 500);
  }

  // Desfecho do evento, gravado junto com `processado`. Sem isto,
  // "processado" só quer dizer "a função terminou sem exceção": um evento
  // cujo payment_id não casa com nenhuma cobrança do banco percorre todos
  // os ramos, não atualiza nada e fica marcado igual a um que funcionou.
  // O painel de webhooks da Visão Master lê esta coluna para separar os dois.
  const concluir = async (resultado: string) => {
    await admin
      .from("asaas_webhook_events")
      .update({ processado: true, processed_at: new Date().toISOString(), resultado })
      .eq("id", eventoRegistrado.id);
  };

  // Trava de ambiente: evento do sandbox só toca organização em homologação,
  // evento de produção só toca organização real (a regra está em
  // `ambienteDoAviso`, no fluxo.ts).
  //
  // Não é defesa contra colisão de id (o espaço do Asaas torna isso irreal) —
  // é contenção de raio. O segredo do sandbox é credencial de teste e vive
  // mais exposta; sem esta trava, quem o obtivesse poderia forjar um
  // PAYMENT_CONFIRMED para a cobrança de um aluno pagante de verdade e lhe
  // dar acesso de graça. Com ela, o estrago para em organizações em trial.
  //
  // A organização sai de tudo o que o aviso alcança: a assinatura, a
  // referência e a cobrança que já existe no banco com aquele id de
  // pagamento. Até 06/10/2026 só as duas primeiras contavam, e o aviso que
  // não achava organização passava; e uma consulta que falhava virava "sem
  // organização" e desligava a trava. Agora a consulta que falha lança, e o
  // aviso fica sem processar, com o erro.
  const referencia = payment.externalReference ? String(payment.externalReference) : null;
  const subscriptionDoEvento = payment.subscription ? String(payment.subscription) : null;
  //
  // O mesmo levantamento diz, para o aviso que veio da conta da academia
  // (`?org=`), se ele alcança o Método, o B2B, ou uma cobrança que mora na
  // conta da ArkeFit (`conta_asaas`): `escopoDoAvisoDaAcademia` recusa.
  type Linha = { organization_id?: unknown; id?: unknown; conta_asaas?: unknown; matricula_id?: unknown };
  const alcanceDoAviso = async () => {
    const ids = new Set<string>();
    const contas: (string | null)[] = [];
    const anotar = (linhas: Linha[] | null | undefined, campo: "organization_id" | "id") => {
      for (const l of linhas ?? []) if (l[campo]) ids.add(String(l[campo]));
    };
    const anotarConta = (linhas: Linha[] | null | undefined) => {
      for (const l of linhas ?? []) contas.push(l.conta_asaas === undefined || l.conta_asaas === null ? null : String(l.conta_asaas));
    };
    const pista = pistaDaReferencia(referencia);
    if (pista?.tipo === "organizacao") ids.add(pista.id);
    const vazio = { data: [] as Linha[] };
    const [metodo, b2b, plano, porReferencia, b2bPago, avulsaPaga, mensalidadePaga, metodoPago] = await Promise.all([
      subscriptionDoEvento
        ? exigir(admin.from("aluno_assinaturas").select("organization_id").eq("asaas_subscription_id", subscriptionDoEvento))
        : vazio,
      subscriptionDoEvento
        ? exigir(admin.from("organizations").select("id").eq("asaas_subscription_id_b2b", subscriptionDoEvento))
        : vazio,
      subscriptionDoEvento
        ? exigir(admin.from("aluno_matriculas_academia").select("organization_id, conta_asaas").eq("asaas_subscription_id", subscriptionDoEvento))
        : vazio,
      pista?.tipo === "avulsa"
        ? exigir(admin.from("cobrancas_avulsas").select("organization_id, conta_asaas").eq("id", pista.id))
        : pista?.tipo === "aluno"
          ? exigir(admin.from("alunos").select("organization_id").eq("id", pista.id))
          : vazio,
      asaasPaymentId ? exigir(admin.from("cobrancas_b2b").select("organization_id").eq("asaas_payment_id", asaasPaymentId)) : vazio,
      asaasPaymentId ? exigir(admin.from("cobrancas_avulsas").select("organization_id, conta_asaas").eq("asaas_payment_id", asaasPaymentId)) : vazio,
      asaasPaymentId ? exigir(admin.from("mensalidades").select("organization_id, matricula_id").eq("asaas_payment_id", asaasPaymentId)) : vazio,
      asaasPaymentId ? exigir(admin.from("pagamentos").select("organization_id").eq("asaas_payment_id", asaasPaymentId)) : vazio,
    ]);
    anotar(b2b.data, "id");
    for (const r of [metodo, plano, porReferencia, b2bPago, avulsaPaga, mensalidadePaga, metodoPago]) anotar(r.data, "organization_id");
    anotarConta(plano.data);
    anotarConta(avulsaPaga.data);
    if (pista?.tipo === "avulsa") anotarConta(porReferencia.data);
    // A mensalidade mora onde a matrícula dela nasceu.
    const matriculas = ((mensalidadePaga.data ?? []) as Linha[]).map((m) => m.matricula_id).filter(Boolean).map(String);
    if (matriculas.length) {
      const { data: daMensalidade } = await exigir(admin.from("aluno_matriculas_academia").select("conta_asaas").in("id", matriculas));
      anotarConta(daMensalidade as Linha[] | null);
    }
    const tocaB2b = (b2b.data ?? []).length > 0 || (b2bPago.data ?? []).length > 0;
    const tocaMetodo = (metodo.data ?? []).length > 0 || (metodoPago.data ?? []).length > 0;
    if (ids.size === 0) return { status: [] as (string | null)[], organizacoes: [] as string[], tocaB2b, tocaMetodo, contas };
    const { data: orgs } = await exigir(admin.from("organizations").select("id, status").in("id", [...ids]));
    const status = new Map((orgs ?? []).map((o): [string, string] => [String(o.id), String(o.status)]));
    // Organização que o aviso aponta e que não existe conta como "não é homologação".
    return { status: [...ids].map((id) => status.get(id) ?? null), organizacoes: [...ids], tocaB2b, tocaMetodo, contas };
  };

  // O repasse da parceira (Módulo Parceiro, 01/12/2026): a transferência PIX
  // sai da conta da ArkeFit, então o aviso vale só sem `?org=`. A trava de
  // ambiente é a da parceira do repasse (em trial, o sandbox), e vem antes de
  // gravar. Quem marca pago ou falhou é o banco, só a partir de `transferindo`.
  const tratarTransferencia = async () => {
    if (orgDoToken || !transferId) {
      await concluir("transferencia_fora_da_conta_arkefit");
      return jsonResponse({ ok: true, ignorado: "transferência fora da conta da ArkeFit" });
    }
    const { data: repasse } = await exigir(admin.from("repasses_parceira").select("id, organization_id").eq("asaas_transfer_id", transferId).maybeSingle());
    const { data: orgRepasse } = repasse
      ? await exigir(admin.from("organizations").select("status").eq("id", repasse.organization_id).maybeSingle())
      : { data: null };
    const ambienteTransferencia = ambienteDoAviso(origemEvento, repasse ? [orgRepasse ? String(orgRepasse.status) : null] : []);
    if (!ambienteTransferencia.ok) {
      await concluir(ambienteTransferencia.resultado);
      return jsonResponse({ ok: true, ignorado: "ambiente incompatível" });
    }
    if (!repasse) {
      await concluir("sem_correspondencia");
      return jsonResponse({ ok: true, resultado: "sem_correspondencia" });
    }
    const motivo = transferencia?.failReason ? String(transferencia.failReason).slice(0, 300) : null;
    const { data: desfecho } = await exigir(admin.rpc("atualizar_repasse_por_transferencia", {
      _transfer_id: transferId,
      _evento: tipoEvento,
      _motivo: motivo,
    }));
    await concluir(String(desfecho));
    return jsonResponse({ ok: true, resultado: desfecho });
  };

  try {
    // Sem payment.id não há o que casar; o evento fica registrado só como log.
    // O aviso de transferência tem o caminho dele (o repasse da parceira).
    if (tipoEvento.startsWith("TRANSFER_")) return await tratarTransferencia();
    let resultado = "sem_payment_id";

    const alcance = await alcanceDoAviso();
    // O aviso da conta da academia só mexe em cobrança dela, que mora na conta dela.
    if (orgDoToken) {
      const escopo = escopoDoAvisoDaAcademia({
        orgDoToken,
        referencia,
        organizacoes: alcance.organizacoes,
        tocaB2b: alcance.tocaB2b,
        tocaMetodo: alcance.tocaMetodo,
        contasDasCobrancas: alcance.contas,
      });
      if (!escopo.ok) {
        await concluir(escopo.resultado);
        return jsonResponse({ ok: true, ignorado: "fora da conta da academia" });
      }
    }
    const ambiente = ambienteDoAviso(origemEvento, alcance.status);
    if (!ambiente.ok) {
      await concluir(ambiente.resultado);
      return jsonResponse({ ok: true, ignorado: "ambiente incompatível" });
    }

    if (asaasPaymentId) {
      let novoStatus: "confirmado" | "atrasado" | "estornado" | "cancelado" | null = null;
      if (EVENTOS_CONFIRMADOS.has(tipoEvento)) novoStatus = "confirmado";
      else if (EVENTOS_ATRASADOS.has(tipoEvento)) novoStatus = "atrasado";
      else if (EVENTOS_ESTORNADOS.has(tipoEvento)) novoStatus = "estornado";
      else if (EVENTOS_REMOVIDOS.has(tipoEvento)) novoStatus = "cancelado";

      // Cobrança B2B (ARKE cobrando a própria academia/studio, emitida via
      // asaas-emitir-cobranca-b2b) — id de pagamento nunca colide com o do
      // fluxo B2C abaixo, então checar aqui primeiro e, se achar, não passa
      // pelo restante do bloco (aluno_assinaturas não tem nada a ver com isso).
      const { data: cobrancaB2bExistente } = await exigir(admin
        .from("cobrancas_b2b")
        .select("id")
        .eq("asaas_payment_id", asaasPaymentId)
        .maybeSingle());

      if (cobrancaB2bExistente) {
        if (novoStatus) {
          await exigir(admin
            .from("cobrancas_b2b")
            .update({
              status: novoStatus,
              invoice_url: invoiceUrl ?? undefined,
              taxa_gateway: taxaGateway,
              // Sem a data de liquidação, a série histórica de receita
              // teria que cair no mês de emissão da cobrança, não no mês
              // em que o dinheiro entrou.
              data_pagamento: novoStatus === "confirmado" ? dataDoPagamento : null,
            })
            .eq("id", cobrancaB2bExistente.id));
        } else if (EVENTOS_EMITIDOS.has(tipoEvento)) {
          // Emissão fora de ordem (chegou depois do status): atualiza
          // vencimento e fatura, nunca o status — mesma regra do `soEmissao`
          // do Método ARKE, pelo mesmo motivo.
          await exigir(admin
            .from("cobrancas_b2b")
            .update({ vencimento: vencimento ?? undefined, invoice_url: invoiceUrl ?? undefined })
            .eq("id", cobrancaB2bExistente.id));
        }
        await concluir(novoStatus ? "cobranca_b2b_atualizada" : EVENTOS_EMITIDOS.has(tipoEvento) ? "cobranca_b2b_emitida" : "evento_ignorado");
        return jsonResponse({ ok: true });
      }

      // Mensalidade B2B recorrente (asaas-assinatura-b2b): as cobranças nascem
      // no Asaas, não aqui, então a primeira notícia de cada uma é o webhook.
      // A emissão vira linha `pendente` com o vencimento do Asaas — é o que
      // permite a organizacao_inadimplente_b2b() enxergar a cobrança vencida
      // mesmo que o PAYMENT_OVERDUE se perca.
      const subscriptionB2b = payment.subscription ? String(payment.subscription) : null;
      if (subscriptionB2b) {
        const { data: orgB2b } = await exigir(admin
          .from("organizations")
          .select("id")
          .eq("asaas_subscription_id_b2b", subscriptionB2b)
          .maybeSingle());
        if (orgB2b) {
          const statusB2b = novoStatus ?? (EVENTOS_EMITIDOS.has(tipoEvento) ? "pendente" : null);
          if (statusB2b) {
            const tipo = String(payment.billingType ?? "UNDEFINED");
            await exigir(admin.from("cobrancas_b2b").upsert(
              {
                organization_id: orgB2b.id,
                valor: Number(payment.value ?? 0),
                descricao: payment.description ? String(payment.description) : "Mensalidade ARKE",
                forma_pagamento: ["PIX", "CREDIT_CARD", "BOLETO"].includes(tipo) ? tipo : "UNDEFINED",
                status: statusB2b,
                asaas_customer_id: payment.customer ? String(payment.customer) : null,
                asaas_payment_id: asaasPaymentId,
                invoice_url: invoiceUrl,
                vencimento: vencimento ?? undefined,
                taxa_gateway: taxaGateway,
                data_pagamento: statusB2b === "confirmado" ? dataDoPagamento : null,
              },
              { onConflict: "asaas_payment_id" }
            ));
          }
          await concluir(statusB2b === "pendente" ? "cobranca_b2b_emitida" : statusB2b ? "cobranca_b2b_criada" : "evento_ignorado");
          return jsonResponse({ ok: true });
        }
      }

      // Cobrança avulsa da academia (taxa de matrícula, avaliação, personal —
      // ver asaas-cobranca-avulsa). Casa pelo id do pagamento e, na falta dele,
      // pela referência `avulsa:<id>`: se a emissão deu certo no Asaas e a
      // gravação do id falhou deste lado, é a primeira notícia que completa a
      // linha. Vencida abre tarefa de cobrança, mas NÃO marca o aluno como
      // inadimplente — a situação acompanha a mensalidade, que é o contrato.
      const idAvulsa = referencia?.match(/^avulsa:([0-9a-f-]{36})$/i)?.[1] ?? null;
      let { data: avulsa } = await exigir(admin
        .from("cobrancas_avulsas")
        .select("id, asaas_payment_id, emitida_em")
        .eq("asaas_payment_id", asaasPaymentId)
        .maybeSingle());
      if (!avulsa && idAvulsa) {
        ({ data: avulsa } = await exigir(admin
          .from("cobrancas_avulsas")
          .select("id, asaas_payment_id, emitida_em")
          .eq("id", idAvulsa)
          .maybeSingle()));
      }
      if (avulsa) {
        const completar = {
          ...(avulsa.asaas_payment_id ? {} : { asaas_payment_id: asaasPaymentId }),
          ...(avulsa.emitida_em ? {} : { emitida_em: new Date().toISOString() }),
          invoice_url: invoiceUrl ?? undefined,
        };
        if (novoStatus) {
          await exigir(admin
            .from("cobrancas_avulsas")
            .update({
              ...completar,
              status: novoStatus,
              data_pagamento: novoStatus === "confirmado" ? dataDoPagamento : null,
              taxa_gateway: taxaGateway,
            })
            .eq("id", avulsa.id));
          if (novoStatus === "atrasado") {
            await exigir(admin.rpc("abrir_tarefa_avulsa_atrasada", { _cobranca_id: avulsa.id }));
          }
        } else if (EVENTOS_EMITIDOS.has(tipoEvento)) {
          // Emissão fora de ordem não mexe no status: mesma regra do `soEmissao`.
          await exigir(admin
            .from("cobrancas_avulsas")
            .update({ ...completar, vencimento: vencimento ?? undefined })
            .eq("id", avulsa.id));
        }
        await concluir(novoStatus ? "avulsa_atualizada" : EVENTOS_EMITIDOS.has(tipoEvento) ? "avulsa_emitida" : "evento_ignorado");
        return jsonResponse({ ok: true });
      }

      // Mensalidade da academia (plano próprio dela, ver
      // academia-criar-matricula) — outro fluxo que não tem nada a ver com
      // aluno_assinaturas/pagamentos (Método ARKE), checa aqui antes de
      // cair no bloco de adesão ao método.
      const { data: mensalidadeExistente } = await exigir(admin
        .from("mensalidades")
        .select("id, matricula_id")
        .eq("asaas_payment_id", asaasPaymentId)
        .maybeSingle());

      if (mensalidadeExistente) {
        // Cartão recusado na mensalidade da academia: mesma regra do Método
        // (não corta acesso; marca e abre tarefa), com a tarefa da academia.
        if (tipoEvento === "PAYMENT_CREDIT_CARD_CAPTURE_REFUSED") {
          if (mensalidadeExistente.matricula_id) {
            await exigir(admin
              .from("aluno_matriculas_academia")
              .update({ cartao_recusado_em: new Date().toISOString() })
              .eq("id", mensalidadeExistente.matricula_id));
            await exigir(admin.rpc("abrir_tarefa_cartao_recusado_mensalidade", {
              _matricula_id: mensalidadeExistente.matricula_id,
              _asaas_payment_id: asaasPaymentId,
            }));
          }
          if (invoiceUrl) await exigir(admin.from("mensalidades").update({ invoice_url: invoiceUrl }).eq("id", mensalidadeExistente.id));
          await concluir(mensalidadeExistente.matricula_id ? "cartao_recusado" : "sem_correspondencia");
          return jsonResponse({ ok: true });
        }
        if (novoStatus === "confirmado" && mensalidadeExistente.matricula_id) {
          await exigir(admin.from("aluno_matriculas_academia").update({ cartao_recusado_em: null }).eq("id", mensalidadeExistente.matricula_id));
        }
        if (novoStatus) {
          await exigir(admin
            .from("mensalidades")
            .update({
              status: novoStatus,
              data_pagamento: novoStatus === "confirmado" ? dataDoPagamento : null,
              invoice_url: invoiceUrl ?? undefined,
              taxa_gateway: taxaGateway,
            })
            .eq("id", mensalidadeExistente.id));

          if (novoStatus === "atrasado") {
            await exigir(admin.rpc("abrir_tarefa_mensalidade_atrasada", { _mensalidade_id: mensalidadeExistente.id }));
          }

          // O pagamento cai quase sempre aqui, e não no ramo que cria a
          // mensalidade: o `PAYMENT_CREATED` já criou a linha. Sem esta
          // chamada, quem pagava o PIX às 10h continuava barrado no app e na
          // catraca até a rotina da madrugada (auditoria de 05/10/2026).
          await exigir(admin.rpc("sincronizar_situacao_por_mensalidade"));
        }
        await concluir(novoStatus ? "mensalidade_atualizada" : "evento_ignorado");
        return jsonResponse({ ok: true });
      }

      // Daqui para baixo é o Método ARKE (aluno_assinaturas/pagamentos), e só
      // aqui a emissão importa: `statusArke` cobre um evento a mais que
      // `novoStatus`. Os blocos B2B e de mensalidade acima não registram a
      // emissão — cada um tem o próprio ciclo; em comum com este, só gravam
      // a taxa do gateway.
      const statusArke: "confirmado" | "atrasado" | "estornado" | "cancelado" | "pendente" | null =
        novoStatus ?? (EVENTOS_EMITIDOS.has(tipoEvento) ? "pendente" : null);

      const { data: pagamentoExistente } = await exigir(admin
        .from("pagamentos")
        .select("id, aluno_assinatura_id")
        .eq("asaas_payment_id", asaasPaymentId)
        .maybeSingle());

      // Recusa na cobrança recorrente do cartão. Não muda o status da
      // cobrança nem corta o acesso — ela ainda não venceu, e quem corta por
      // vencimento é aluno_inadimplente_b2c. O que muda é que a academia
      // precisa agir agora: o aluno quer continuar e o cartão falhou (venceu,
      // estourou o limite, foi trocado). Vira tarefa na fila, e o link da
      // fatura fica guardado para o aluno pagar pela página enquanto isso.
      if (tipoEvento === "PAYMENT_CREDIT_CARD_CAPTURE_REFUSED") {
        let assinaturaId: string | null = pagamentoExistente?.aluno_assinatura_id ?? null;
        const subscriptionId = payment.subscription ? String(payment.subscription) : null;
        if (!assinaturaId && subscriptionId) {
          const { data: porAssinatura } = await exigir(admin
            .from("aluno_assinaturas")
            .select("id")
            .eq("asaas_subscription_id", subscriptionId)
            .maybeSingle());
          assinaturaId = porAssinatura?.id ?? null;
        }
        if (assinaturaId) {
          await exigir(admin
            .from("aluno_assinaturas")
            .update({
              cartao_recusado_em: new Date().toISOString(),
              ...(invoiceUrl ? { fatura_pendente_url: invoiceUrl } : {}),
            })
            .eq("id", assinaturaId));
          await exigir(admin.rpc("abrir_tarefa_cartao_recusado", {
            _aluno_assinatura_id: assinaturaId,
            _asaas_payment_id: asaasPaymentId,
          }));
        }
        await concluir(assinaturaId ? "cartao_recusado" : "sem_correspondencia");
        return jsonResponse({ ok: true });
      }

      if (pagamentoExistente && statusArke) {
        // Um PAYMENT_UPDATED pode chegar depois da confirmação (e o Asaas não
        // garante ordem de entrega). Deixar a emissão sobrescrever o status
        // devolveria a cobrança para `pendente` e, com o vencimento no
        // passado, bloquearia um aluno que já pagou — o defeito oposto ao que
        // este trabalho conserta, e pior, porque atinge quem está em dia.
        const soEmissao = statusArke === "pendente";
        const { data: gravado } = await exigir(admin
          .from("pagamentos")
          .update({
            ...(soEmissao ? {} : {
              status: statusArke,
              data_pagamento: statusArke === "confirmado" ? dataDoPagamento : null,
            }),
            vencimento: vencimento ?? undefined,
            invoice_url: invoiceUrl ?? undefined,
            taxa_gateway: taxaGateway,
            // O valor tambem muda: alterar o preco da assinatura reemite a
            // cobranca pendente com outro valor, e sem isto o banco seguia
            // mostrando o antigo enquanto o aluno recebia a fatura nova.
            valor: typeof valorBruto === "number" ? valorBruto : undefined,
          })
          .eq("id", pagamentoExistente.id)
          .select("status")
          .maybeSingle());
        // A assinatura segue o status que ficou gravado, e não o do aviso: um
        // PAYMENT_OVERDUE velho, reenviado depois do pagamento, tem a transição
        // recusada pelo banco (trg_transicao_cobranca) e não pode marcar a
        // assinatura como atrasada, que bloquearia quem pagou.
        const statusGravado = (gravado?.status as string | undefined) ?? novoStatus;

        // `cancelado` fica de fora de proposito: a cobranca sumiu porque a
        // assinatura foi encerrada, e marcar "atrasada" af diria que o aluno deve
        // algo que nao existe mais. Quem grava o fim da relacao e o cancelamento.
        if (novoStatus && statusGravado === novoStatus && (novoStatus === "atrasado" || novoStatus === "estornado")) {
          // Guarda o link da fatura para o App do Aluno redirecionar à
          // quitação (gate de inadimplência em /app).
          await exigir(admin
            .from("aluno_assinaturas")
            .update({ status: "atrasada", fatura_pendente_url: invoiceUrl })
            // Pausada ou cancelada fica como está: pagar uma cobrança antiga não
            // reativa no banco uma assinatura que no Asaas segue parada.
            .in("status", ["ativa", "atrasada"])
            .eq("id", pagamentoExistente.aluno_assinatura_id));
        } else if (novoStatus === "confirmado" && statusGravado === "confirmado") {
          // Pagamento confirmado: libera o acesso imediatamente, limpando
          // a fatura pendente.
          await exigir(admin
            .from("aluno_assinaturas")
            .update({ status: "ativa", fatura_pendente_url: null, cartao_recusado_em: null })
            // Pausada ou cancelada fica como está: pagar uma cobrança antiga não
            // reativa no banco uma assinatura que no Asaas segue parada.
            .in("status", ["ativa", "atrasada"])
            .eq("id", pagamentoExistente.aluno_assinatura_id));
        }
        resultado = statusArke === "pendente" ? "pagamento_arke_emitido" : "pagamento_arke_atualizado";
      } else if (!pagamentoExistente && statusArke) {
        // Primeira notificação desse pagamento: cria o registro a partir da
        // assinatura já existente (Método ARKE via asaas-create-subscription
        // ou mensalidade da academia via academia-criar-matricula).
        const subscriptionId = payment.subscription ? String(payment.subscription) : null;
        if (subscriptionId) {
          const { data: assinatura } = await exigir(admin
            .from("aluno_assinaturas")
            .select("id, organization_id, valor_cobrado, nivel_atacado, valor_repasse_arke")
            .eq("asaas_subscription_id", subscriptionId)
            .maybeSingle());

          if (assinatura) {
            const valor = Number(payment.value ?? assinatura.valor_cobrado);
            // O repasse travado na criação é o que o split do Asaas pratica.
            // Assinatura anterior a esse registro cai no custo de atacado.
            let valorRepasseArke = assinatura.valor_repasse_arke === null ? null : Number(assinatura.valor_repasse_arke);
            if (valorRepasseArke === null) {
              const { data: calculado } = await exigir(admin.rpc("repasse_arke", {
                _organization_id: assinatura.organization_id,
                _valor_cobrado: valor,
                _nivel_atacado: assinatura.nivel_atacado,
              }));
              valorRepasseArke = Number(calculado ?? 0);
            }

            // upsert (não insert): duas entregas duplicadas do webhook podem
            // passar pelo check de "processado" quase ao mesmo tempo (janela
            // entre a leitura e a gravação da flag). Com insert puro, a
            // segunda bateria na constraint única de asaas_payment_id e
            // cairia no catch como erro; com upsert ela só sobrescreve com
            // o mesmo resultado, mantendo a idempotência de fato.
            await exigir(admin.from("pagamentos").upsert(
              {
                organization_id: assinatura.organization_id,
                aluno_assinatura_id: assinatura.id,
                valor,
                valor_repasse_arke: valorRepasseArke,
                valor_liquido_academia: Math.round((valor - valorRepasseArke) * 100) / 100,
                taxa_gateway: taxaGateway,
                status: statusArke,
                asaas_payment_id: asaasPaymentId,
                vencimento,
                data_pagamento: statusArke === "confirmado" ? dataDoPagamento : null,
                invoice_url: invoiceUrl,
              },
              { onConflict: "asaas_payment_id" }
            ));

            if (novoStatus === "atrasado" || novoStatus === "estornado") {
              await exigir(admin
                .from("aluno_assinaturas")
                .update({ status: "atrasada", fatura_pendente_url: invoiceUrl })
                // Pausada ou cancelada fica como está: pagar uma cobrança antiga não
                // reativa no banco uma assinatura que no Asaas segue parada.
                .in("status", ["ativa", "atrasada"])
                .eq("id", assinatura.id));
            } else if (novoStatus === "confirmado") {
              await exigir(admin
                .from("aluno_assinaturas")
                .update({ status: "ativa", fatura_pendente_url: null, cartao_recusado_em: null })
                // Pausada ou cancelada fica como está: pagar uma cobrança antiga não
                // reativa no banco uma assinatura que no Asaas segue parada.
                .in("status", ["ativa", "atrasada"])
                .eq("id", assinatura.id));
            }
            resultado = statusArke === "pendente" ? "pagamento_arke_emitido" : "pagamento_arke_criado";
          } else {
            // Não é assinatura do Método ARKE — tenta como matrícula de
            // plano próprio da academia.
            const { data: matricula } = await exigir(admin
              .from("aluno_matriculas_academia")
              .select("id, organization_id, aluno_id, valor_repasse_arke, valor_liquido_academia")
              .eq("asaas_subscription_id", subscriptionId)
              .maybeSingle());

            if (matricula) {
              const valor = Number(payment.value ?? 0);
              const vencimentoMensalidade = vencimento ?? hojeBrasilia();
              const competencia = `${vencimentoMensalidade.slice(0, 7)}-01`;

              // upsert por (matricula_id, competencia): mesma janela de
              // idempotência descrita acima, mas usando a chave natural da
              // mensalidade em vez do asaas_payment_id (que só é
              // preenchido aqui, pela primeira vez). O repasse/líquido vem
              // do snapshot gravado na matrícula (é o que o split do Asaas
              // já define desde a criação da assinatura, não recalcula a
              // cada evento).
              const { data: mensalidadeCriada } = await exigir(admin
                .from("mensalidades")
                .upsert(
                  {
                    organization_id: matricula.organization_id,
                    matricula_id: matricula.id,
                    aluno_id: matricula.aluno_id,
                    competencia,
                    valor,
                    valor_repasse_arke: matricula.valor_repasse_arke,
                    valor_liquido_academia: matricula.valor_liquido_academia,
                    taxa_gateway: taxaGateway,
                    vencimento: vencimentoMensalidade,
                    asaas_payment_id: asaasPaymentId,
                    invoice_url: invoiceUrl,
                    // Emissao nao tem status proprio: a coluna e NOT NULL mas
                    // tem default `pendente`, entao a saida e **omitir** a
                    // chave — nao manda-la nula. Era essa a razao de a
                    // mensalidade ficar fora da rede de seguranca, e ela nao
                    // se sustentava. Omitir tambem impede que um evento fora
                    // de ordem rebaixe uma mensalidade ja paga.
                    ...(novoStatus
                      ? { status: novoStatus, data_pagamento: novoStatus === "confirmado" ? dataDoPagamento : null }
                      : {}),
                  },
                  { onConflict: "matricula_id,competencia" }
                )
                .select("id")
                .single());

              if (novoStatus === "atrasado" && mensalidadeCriada) {
                await exigir(admin.rpc("abrir_tarefa_mensalidade_atrasada", { _mensalidade_id: mensalidadeCriada.id }));
              }

              // A situacao do aluno acompanha a cobranca em vez de ganhar um
              // caminho de bloqueio proprio: assim vale a tolerancia de 5
              // dias, a contagem regressiva e o encerramento das automacoes
              // que ja existem. A sincronizacao no banco decide quem marcar e
              // quem liberar, e so desfaz a marca que ela mesma criou — marca
              // feita a mao pela recepcao, por outro motivo, fica de pe.
              if (novoStatus === "atrasado" || novoStatus === "confirmado") {
                await exigir(admin.rpc("sincronizar_situacao_por_mensalidade"));
              }
              resultado = novoStatus ? "mensalidade_criada" : "mensalidade_emitida";
            } else {
              // Nem assinatura do Método ARKE nem matrícula de plano da
              // academia. Sintoma clássico de wallet/subscription apontando
              // para outro ambiente do Asaas — o evento chega, é aceito e
              // não muda nada.
              resultado = "sem_correspondencia";
            }
          }
        } else {
          // Cobrança avulsa, sem assinatura por trás: nada para vincular.
          resultado = "sem_correspondencia";
        }
      } else {
        // Tipo de evento que não muda status nem emite cobrança (PAYMENT_
        // ANTICIPATED, PAYMENT_RESTORED...): registrado no log, sem efeito por
        // definição. PAYMENT_CREATED/PAYMENT_UPDATED saíram desta lista — hoje
        // registram a cobrança emitida no fluxo do Método ARKE.
        resultado = "evento_ignorado";
      }
    }

    await concluir(resultado);

    return jsonResponse({ ok: true, resultado });
  } catch (error) {
    console.error("Erro ao processar webhook do Asaas", resumoDoErro(error));
    await admin
      .from("asaas_webhook_events")
      .update({ erro: String(error) })
      .eq("id", eventoRegistrado.id);
    // Responde 200 para o Asaas não ficar reentregando indefinidamente um
    // evento cujo log já foi gravado; o erro fica registrado para investigação.
    return jsonResponse({ ok: false, erro_interno: true });
  }
});
