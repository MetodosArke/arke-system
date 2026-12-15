import { createClient } from "npm:@supabase/supabase-js@2";
import { verificada } from "../_shared/verificacao.ts";
import { acessoArkefit } from "../_shared/acessoArkefit.ts";
import { ambienteAsaas } from "../_shared/asaas.ts";
import { emitirCobrancaB2b, garantirClienteB2b } from "../_shared/pagamentos/b2b.ts";
import { hojeBrasilia } from "../_shared/data.ts";
import { servir } from "../_shared/servir.ts";
import { resumoDoErro } from "../_shared/resumoDoErro.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

// Todo erro de negócio (validação, permissão, Asaas) volta com HTTP 200 e
// `{ error }` no corpo — nunca um status não-2xx. supabase-js `functions.invoke`
// só devolve o corpo em `data` numa resposta 2xx; num não-2xx ele descarta o
// corpo e troca `error` por um FunctionsHttpError genérico ("Edge Function
// returned a non-2xx status code"), que era exatamente a mensagem que a UI
// mostrava em vez do motivo real recusado pelo Asaas (ex.: "CPF/CNPJ
// inválido"). O frontend já trata `data.error` como falha (`if (data?.error)
// throw new Error(data.error)`), então HTTP 200 com `error` no corpo é o
// único jeito de a mensagem específica chegar ao toast.
const errorResponse = (mensagem: string, detalhe?: unknown) =>
  new Response(JSON.stringify(detalhe !== undefined ? { error: mensagem, detalhe } : { error: mensagem }), {
    status: 200,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

type FormaPagamento = "PIX" | "CREDIT_CARD";
const FORMAS_VALIDAS = new Set<FormaPagamento>(["PIX", "CREDIT_CARD"]);

type EmitirCobrancaPayload = {
  organization_id: string;
  valor: number;
  descricao: string;
  forma_pagamento: FormaPagamento;
};

const somenteDigitos = (valor: string) => valor.replace(/\D/g, "");

const hojeISO = hojeBrasilia;


// Módulo Definitivo de Cobrança B2B: a ARKE cobra a própria academia/studio
// (mensalidade SaaS, taxa de implantação etc.) — direção oposta do split
// de aluno em asaas-create-subscription (lá a academia recebe, aqui a
// ARKE recebe o valor inteiro, sem split, na conta dona da ASAAS_API_KEY).
servir("asaas-emitir-cobranca-b2b", async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return errorResponse("Method not allowed");
  }

  const authHeader = req.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) {
    return errorResponse("Sessão inválida. Faça login novamente.");
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    console.error("Missing required Supabase environment variables");
    return errorResponse("Configuração do servidor incompleta.");
  }

  try {
    const payload: Partial<EmitirCobrancaPayload> = await req.json();
    const organizationId = payload.organization_id?.trim();
    const valor = Number(payload.valor);
    const descricao = payload.descricao?.trim();
    const formaPagamento = payload.forma_pagamento;

    if (!organizationId) return errorResponse("organization_id é obrigatório.");
    if (!Number.isFinite(valor) || valor <= 0) {
      return errorResponse("Valor inválido. Informe um valor maior que zero.");
    }
    if (!descricao) return errorResponse("Descrição / motivo da cobrança é obrigatório.");
    if (!formaPagamento || !FORMAS_VALIDAS.has(formaPagamento)) {
      return errorResponse("Forma de pagamento inválida. Use PIX ou CREDIT_CARD.");
    }

    const asUser = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const token = authHeader.replace("Bearer ", "");
    const { data: claimsData, error: claimsError } = await asUser.auth.getClaims(token);
    const callerId = typeof claimsData?.claims?.sub === "string" ? claimsData.claims.sub : null;
    if (claimsError || !callerId) {
      return errorResponse("Sessão inválida. Faça login novamente.");
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey);

    // Os níveis da equipe ArkeFit (08/10/2026): a cobrança B2B é da área
    // `financeiro` (o Financeiro e o Sócio). A pergunta vai ao banco com a
    // sessão de quem chama (`acesso_arkefit`), que exige as duas etapas.
    const pode = verificada(claimsData?.claims) ? await acessoArkefit(asUser, claimsData?.claims, "financeiro") : false;
    if (pode === null) {
      console.error("asaas-emitir-cobranca-b2b: falha ao conferir o acesso");
      return errorResponse("Erro ao validar permissões.");
    }
    if (!pode) {
      return errorResponse("Apenas a equipe da ArkeFit com acesso ao financeiro emite cobranças B2B.");
    }

    const { data: org, error: orgError } = await adminClient
      .from("organizations")
      .select("id, nome, status, cnpj_cpf, telefone, asaas_customer_id_b2b")
      .eq("id", organizationId)
      .maybeSingle();

    if (orgError) {
      console.error("Error loading organization", resumoDoErro(orgError));
      return errorResponse("Erro ao carregar a organização.");
    }
    if (!org) return errorResponse("Organização não encontrada.");
    // Organização em trial é homologação: fala com o sandbox do Asaas.
    const ambiente = ambienteAsaas(org.status, (n) => Deno.env.get(n));
    if ("erro" in ambiente) {
      return jsonResponse({ error: ambiente.erro }, 500);
    }
    const asaasApiUrl = ambiente.api;
    const asaasApiKey = ambiente.chave;


    const cnpjCpfLimpo = org.cnpj_cpf ? somenteDigitos(org.cnpj_cpf) : "";
    if (cnpjCpfLimpo.length !== 11 && cnpjCpfLimpo.length !== 14) {
      return errorResponse(
        "Cadastre o CNPJ/CPF da organização (aba Informações) antes de emitir uma cobrança — o Asaas exige o documento fiscal do cliente."
      );
    }

    const telefoneLimpo = org.telefone ? somenteDigitos(org.telefone) : "";
    if (telefoneLimpo.length < 10) {
      return errorResponse(
        "Cadastre um telefone válido da organização (aba Informações) antes de emitir uma cobrança — o Asaas exige um telefone de contato do cliente."
      );
    }

    // Reaproveita o customer já salvo; senão busca (org:<id>, depois CNPJ) ou cria,
    // pelo mesmo caminho da assinatura B2B (_shared/pagamentos/b2b.ts).
    let asaasCustomerId = org.asaas_customer_id_b2b;
    if (!asaasCustomerId) {
      // E-mail do gestor ativo mais antigo como contato (a organização não tem e-mail próprio).
      const { data: gestorMembership } = await adminClient
        .from("organization_members")
        .select("user_id")
        .eq("organization_id", org.id)
        .eq("role", "gestor")
        .eq("status", "active")
        .order("created_at", { ascending: true })
        .limit(1)
        .maybeSingle();
      let gestorEmail: string | undefined;
      if (gestorMembership) {
        const { data: gestorUser } = await adminClient.auth.admin.getUserById(gestorMembership.user_id);
        gestorEmail = gestorUser?.user?.email;
      }
      if (!gestorEmail) {
        return errorResponse(
          "Não foi possível localizar o e-mail do gestor dessa organização — cadastre um gestor ativo antes de emitir a primeira cobrança."
        );
      }
      const cliente = await garantirClienteB2b(asaasApiUrl, asaasApiKey, {
        orgId: org.id,
        nome: org.nome,
        cpfCnpj: cnpjCpfLimpo,
        email: gestorEmail,
        telefone: telefoneLimpo,
      });
      if (!cliente.ok) return errorResponse(cliente.erro);
      asaasCustomerId = cliente.id;
      await adminClient.from("organizations").update({ asaas_customer_id_b2b: asaasCustomerId }).eq("id", org.id);
    }

    const emitida = await emitirCobrancaB2b(asaasApiUrl, asaasApiKey, {
      customer: asaasCustomerId,
      valor,
      vencimento: hojeISO(),
      descricao,
      forma: formaPagamento,
      orgId: org.id,
    });
    if (!emitida.ok) return errorResponse(emitida.erro);
    const payment = { id: emitida.id, invoiceUrl: emitida.invoiceUrl };
    const pixCopiaCola = emitida.pixCopiaCola;
    const pixQrCodeBase64 = emitida.pixQrCodeBase64;

    const { data: cobranca, error: insertError } = await adminClient
      .from("cobrancas_b2b")
      .insert({
        organization_id: org.id,
        valor,
        descricao,
        forma_pagamento: formaPagamento,
        status: "pendente",
        asaas_customer_id: asaasCustomerId,
        asaas_payment_id: payment.id,
        invoice_url: payment.invoiceUrl ?? null,
        pix_copia_cola: pixCopiaCola,
        pix_qr_code_base64: pixQrCodeBase64,
        criado_por: callerId,
      })
      .select()
      .single();

    if (insertError) {
      console.error("Erro ao gravar cobranca_b2b", resumoDoErro(insertError));
      return jsonResponse({
        error: "Cobrança criada no Asaas, mas falhou ao gravar no banco.",
        invoice_url: payment.invoiceUrl ?? null,
        pix_copia_cola: pixCopiaCola,
        pix_qr_code_base64: pixQrCodeBase64,
      });
    }

    return jsonResponse({ cobranca });
  } catch (error) {
    console.error("asaas-emitir-cobranca-b2b error", resumoDoErro(error));
    return errorResponse("Erro inesperado ao emitir a cobrança.");
  }
});
