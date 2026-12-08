import { createClient } from "npm:@supabase/supabase-js@2";
import { verificarCaptcha } from "../_shared/captcha.ts";
import { hojeBrasilia } from "../_shared/data.ts";
import { erroDataNascimento } from "../_shared/nascimento.ts";
import { servir } from "../_shared/servir.ts";
import { resumoDoErro } from "../_shared/resumoDoErro.ts";
import { ambienteAsaas } from "../_shared/asaas.ts";
import { EMAIL_RE, criarContaDeAluno, erroCpfMatricula, hashDoIp, ipDoCliente } from "../_shared/entradaPublica.ts";
import {
  chamarAsaas,
  criarOuAdotarAssinatura,
  obterOuCriarCustomer,
  somenteDigitos,
} from "../asaas-create-subscription/fluxo.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};
const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

type Pedido = {
  full_name?: string;
  email?: string;
  telefone?: string;
  cpf?: string;
  data_nascimento?: string;
  nivel?: string;
  captcha_token?: string;
  aceite_termos?: boolean;
};

/**
 * A assinatura do Método ARKE pelo link (`app.arkefit.com.br/#/metodo`, 08/12/2026):
 * a pessoa se cadastra na organização do Método direto, escolhe o Integrado ou o
 * Elite e recebe o link de pagamento da primeira mensalidade. Mesmas travas da
 * matrícula pública (limite por IP, Turnstile, CPF, nascimento, aceite), e a conta
 * nasce sem senha (`_shared/entradaPublica.ts`).
 *
 * O preço é o da organização do Método direto (Precificação), lido aqui: o que a
 * tela manda não conta. Assinatura inteira da ArkeFit, sem split, como a venda pela
 * Visão Master. Se o Asaas falha, a conta recém-criada é desfeita, para a pessoa
 * poder tentar de novo com o mesmo e-mail.
 */
servir("metodo-assinar", async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return jsonResponse({ error: "Method not allowed" }, 405);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceRoleKey) return jsonResponse({ error: "Configuração do servidor incompleta." }, 500);
  const admin = createClient(supabaseUrl, serviceRoleKey);

  // O mesmo limite por IP da matrícula pública (migration 20261127010000), com falha aberta.
  let tentativaId: number | null = null;
  const ip = ipDoCliente(req);
  if (ip) {
    const { data, error } = await admin.rpc("registrar_tentativa_matricula", { _ip_hash: await hashDoIp(ip, serviceRoleKey) });
    if (error) console.error("Limitador indisponível, seguindo sem limite:", resumoDoErro(error));
    else if (data === null) return jsonResponse({ error: "Muitas tentativas a partir desta rede. Aguarde alguns minutos e tente de novo." }, 429);
    else tentativaId = Number(data);
  }

  const p: Pedido = await req.json().catch(() => ({}));
  const fullName = p.full_name?.trim();
  const email = p.email?.trim().toLowerCase();
  const telefone = p.telefone?.trim() || null;
  const cpf = p.cpf?.trim() || null;
  const nivel = p.nivel === "elite" ? "elite" : p.nivel === "integrado" ? "integrado" : null;
  const dataNascimento = typeof p.data_nascimento === "string" ? p.data_nascimento.trim() : "";

  if (!nivel) return jsonResponse({ error: "Escolha o Integrado ou o Elite." }, 400);
  if (!fullName) return jsonResponse({ error: "Nome completo é obrigatório." }, 400);
  if (!email || !EMAIL_RE.test(email)) return jsonResponse({ error: "E-mail inválido." }, 400);
  if (somenteDigitos(telefone).length < 10) return jsonResponse({ error: "Informe o celular com DDD." }, 400);
  const cpfErro = erroCpfMatricula(cpf);
  if (cpfErro) return jsonResponse({ error: cpfErro }, 400);
  const nascimentoErro = erroDataNascimento(dataNascimento, hojeBrasilia());
  if (nascimentoErro) return jsonResponse({ error: nascimentoErro }, 400);
  if (p.aceite_termos !== true) {
    return jsonResponse({ error: "Aceite os Termos de Uso e a Política de Privacidade para continuar." }, 400);
  }

  const segredoCaptcha = Deno.env.get("TURNSTILE_SECRET_KEY");
  if (segredoCaptcha) {
    const captcha = await verificarCaptcha(p.captcha_token, ip, segredoCaptcha);
    if (captcha === "recusado") {
      return jsonResponse({ error: "Não conseguimos confirmar a verificação de segurança. Recarregue a página e tente de novo." }, 400);
    }
    if (captcha === "indisponivel") console.error("Turnstile indisponível; seguindo sem captcha.");
  }

  const { data: org, error: orgError } = await admin
    .from("organizations")
    .select("id, status")
    .eq("metodo_direto", true)
    .maybeSingle();
  if (orgError || !org) {
    console.error("metodo-assinar: organização do Método direto", resumoDoErro(orgError));
    return jsonResponse({ error: "A assinatura online está indisponível no momento." }, 503);
  }
  const { data: preco, error: precoError } = await admin
    .from("organization_planos_precificacao")
    .select("valor_varejo")
    .eq("organization_id", org.id)
    .eq("nivel_atacado", nivel)
    .maybeSingle();
  const valor = Number(preco?.valor_varejo);
  if (precoError || !(valor > 0)) {
    console.error("metodo-assinar: preço do nível", resumoDoErro(precoError));
    return jsonResponse({ error: "A assinatura online está indisponível no momento." }, 503);
  }
  // O Asaas é conferido antes de criar a conta: configuração faltando não deixa conta para trás.
  const ambiente = ambienteAsaas(org.status, (n) => Deno.env.get(n));
  if ("erro" in ambiente) return jsonResponse({ error: ambiente.erro }, 500);

  const conta = await criarContaDeAluno(admin, {
    organizationId: org.id,
    email,
    fullName,
    telefone,
    cpf: cpf!,
    dataNascimento,
    userAgent: req.headers.get("user-agent")?.slice(0, 300) ?? null,
    extrasAluno: { nivel_atacado: nivel, metodo_arke_status: "ativo", metodo_arke_ativado_em: new Date().toISOString() },
  }, Deno.env.get("SITE_URL"));
  if ("erro" in conta) return jsonResponse({ error: conta.erro }, conta.status);
  const desfazer = async () => {
    await admin.auth.admin.deleteUser(conta.userId).catch((e) => console.error("metodo-assinar: desfazer conta", resumoDoErro(e)));
  };

  const headers = { "Content-Type": "application/json", access_token: ambiente.chave };
  const customer = await obterOuCriarCustomer(ambiente.api, headers, {
    alunoId: conta.alunoId,
    nome: fullName,
    cpf: somenteDigitos(cpf),
    telefone: somenteDigitos(telefone) || null,
  });
  if ("erro" in customer) {
    await desfazer();
    return jsonResponse({ error: customer.erro }, 502);
  }
  const primeiroVencimento = hojeBrasilia();
  const resultado = await criarOuAdotarAssinatura(ambiente.api, headers, {
    customerId: customer.id,
    referencia: `metodo:${conta.alunoId}`,
    valorCobrado: valor,
    primeiroVencimento,
    descricao: `ARKE — Método online — nível ${nivel}`,
    walletIdAcademia: null,
    valorLiquidoAcademia: 0,
  });
  if ("erro" in resultado) {
    await desfazer();
    return jsonResponse({ error: resultado.erro }, 502);
  }
  const assinatura = resultado.assinatura;

  // Método direto: o repasse é o valor inteiro (`repasse_arke`), travado na assinatura.
  const { error: gravarError } = await admin.from("aluno_assinaturas").upsert(
    {
      organization_id: org.id,
      aluno_id: conta.alunoId,
      nivel_atacado: nivel,
      valor_cobrado: valor,
      valor_repasse_arke: valor,
      status: "ativa",
      trial_fim: null,
      asaas_subscription_id: assinatura.id,
      proxima_cobranca: assinatura.nextDueDate ?? primeiroVencimento,
    },
    { onConflict: "aluno_id" },
  );
  if (gravarError) {
    // A assinatura existe no Asaas: não desfaz a conta, a reconciliação adota pela referência.
    console.error("metodo-assinar: gravar a assinatura", resumoDoErro(gravarError));
  }

  if (tentativaId !== null) {
    const { error } = await admin.rpc("concluir_tentativa_matricula", { _id: tentativaId, _organization_id: org.id });
    if (error) console.error("Falha ao marcar tentativa concluída:", resumoDoErro(error));
  }

  // O link da primeira mensalidade (PIX, boleto ou cartão, a pessoa escolhe no Asaas).
  const pagamentos = await chamarAsaas<{ data?: { invoiceUrl?: string }[] }>(
    `${ambiente.api}/payments?subscription=${encodeURIComponent(assinatura.id)}&limit=1`,
    { headers },
  );
  const pagamentoUrl = pagamentos.ok ? pagamentos.corpo?.data?.[0]?.invoiceUrl ?? null : null;
  if (!pagamentoUrl) console.error("metodo-assinar: link da primeira cobrança não veio", pagamentos.status);

  return jsonResponse({ ok: true, email_enviado: conta.emailEnviado, pagamento_url: pagamentoUrl, valor });
});
