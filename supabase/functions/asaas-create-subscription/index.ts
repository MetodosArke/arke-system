import { createClient } from "npm:@supabase/supabase-js@2";
import {
  criarOuAdotarAssinatura,
  hojeEmBrasilia,
  obterOuCriarCustomer,
  parceiraDaAssinatura,
  repasseDoSplit,
  somenteDigitos,
} from "./fluxo.ts";
import { ambienteAsaas } from "../_shared/asaas.ts";
import { dentroDoFreio, MENSAGEM_FREIO, regrasAsaas } from "../_shared/freio.ts";
import { MENSAGEM_SO_QUEM_COBRA, podeCobrarNaAcademia } from "../_shared/papelCobranca.ts";
import { servir } from "../_shared/servir.ts";
import { acessoArkefit } from "../_shared/acessoArkefit.ts";
import { verificada } from "../_shared/verificacao.ts";
import { resumoDoErro } from "../_shared/resumoDoErro.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

type CreateSubscriptionPayload = {
  aluno_id: string;
  valor_cobrado: number;
};

// As chamadas ao Asaas moram em ./fluxo.ts — sem Deno e sem Supabase — para
// que `npm run sandbox:assinatura` exercite este mesmo código contra o
// sandbox, e não uma cópia escrita para o teste.
//
// O que fica aqui são as decisões de negócio que precisam acontecer ANTES de
// tocar no gateway: adesão ativa ao Método, assinatura já existente, conta de
// recebimentos da academia, onboarding concluído, CPF do aluno e valor que
// cubra o repasse. Uma assinatura criada no Asaas e recusada depois vira
// órfã cobrando todo mês.

// Cria a assinatura recorrente do aluno no Asaas, com split
// automático: o valor cobrado do aluno é dividido entre o repasse de
// atacado à ARKE (custo do nivel_atacado + taxa de processamento) e o valor líquido que
// fica com a academia, via wallet_id configurada em `organizations`.
servir("asaas-create-subscription", async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  const authHeader = req.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) {
    return jsonResponse({ error: "Sessão inválida. Faça login novamente." }, 401);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    console.error("Missing required Supabase environment variables");
    return jsonResponse({ error: "Configuração do servidor incompleta." }, 500);
  }

  try {
    const { aluno_id, valor_cobrado }: CreateSubscriptionPayload = await req.json();
    if (!aluno_id || !valor_cobrado || valor_cobrado <= 0) {
      return jsonResponse({ error: "aluno_id e valor_cobrado (> 0) são obrigatórios." }, 400);
    }

    // Cliente com o JWT do chamador: as leituras passam pela regra de acesso
    // de cada tabela. Quem pode cobrar é conferido à parte, logo depois de
    // achar o aluno: a regra de leitura deixa o próprio aluno ler o cadastro
    // e a academia dele.
    const asUser = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: claimsData, error: claimsError } = await asUser.auth.getClaims(authHeader.replace("Bearer ", ""));
    const callerId = typeof claimsData?.claims?.sub === "string" ? claimsData.claims.sub : null;
    if (claimsError || !callerId) {
      return jsonResponse({ error: "Sessão inválida. Faça login novamente." }, 401);
    }

    // O aluno é lido com a service role só para saber a academia dele, e quem
    // pode cobrar é conferido logo em seguida: a gestão e a recepção dela, o
    // Sócio, ou a área Comercial da ArkeFit, que vende o Método pela Visão
    // Master (11/11/2026). Pela regra de leitura, o nível Comercial não lê o
    // aluno que ainda não é do Método.
    const admin = createClient(supabaseUrl, serviceRoleKey);
    const { data: aluno, error: alunoError } = await admin
      .from("alunos")
      .select("id, organization_id, nivel_atacado, user_id, metodo_arke_status, parceira_id")
      .eq("id", aluno_id)
      .maybeSingle();

    if (alunoError || !aluno) {
      return jsonResponse({ error: "Aluno não encontrado ou sem permissão de acesso." }, 404);
    }

    if (!(await podeCobrarNaAcademia(admin, callerId, aluno.organization_id, claimsData?.claims))) {
      // O nível só vale com as duas etapas: conferido aqui e de novo no banco.
      const comercial = verificada(claimsData?.claims) ? await acessoArkefit(asUser, claimsData?.claims, "comercial") : false;
      if (comercial === null) return jsonResponse({ error: "Não foi possível conferir o acesso." }, 500);
      if (!comercial) return jsonResponse({ error: MENSAGEM_SO_QUEM_COBRA }, 403);
    }
    if (!(await dentroDoFreio(admin, regrasAsaas(callerId, aluno.organization_id)))) {
      return jsonResponse({ error: MENSAGEM_FREIO }, 429);
    }

    // A adesão ao Método é o que autoriza a cobrança. `nivel_atacado` fica
    // preenchido mesmo em aluno `sem_adesao`, então usá-lo sozinho permitia
    // emitir assinatura — e liquidar o repasse de atacado à ARKE — de um
    // produto não contratado.
    //
    // A checagem vem antes de qualquer chamada ao Asaas de propósito: existe
    // a mesma guarda no banco (trigger trg_assinatura_exige_adesao), mas ela
    // só dispararia depois da assinatura já ter sido criada lá, deixando
    // órfão no gateway.
    if (aluno.metodo_arke_status !== "ativo") {
      return jsonResponse(
        {
          error:
            "Este aluno não tem adesão ativa ao Método ARKE. Ative a adesão antes de gerar a cobrança.",
        },
        422
      );
    }

    // Assinatura ativa já registrada: recusa antes de tocar no gateway. Sem
    // isto, cada chamada criava uma assinatura nova e a anterior seguia
    // cobrando no Asaas, órfã. Trial (sem id no Asaas) não conta: é
    // justamente o caso de converter o trial em assinatura paga.
    const { data: assinaturaAtual } = await admin
      .from("aluno_assinaturas")
      .select("status, asaas_subscription_id")
      .eq("aluno_id", aluno.id)
      .maybeSingle();
    if (
      assinaturaAtual?.asaas_subscription_id &&
      ["ativa", "atrasada"].includes(assinaturaAtual.status)
    ) {
      return jsonResponse(
        { error: "Este aluno já tem assinatura do Método ARKE ativa. Não é preciso gerar outra." },
        409
      );
    }

    const { data: org, error: orgError } = await admin
      .from("organizations")
      .select("id, nome, asaas_wallet_id, onboarding_completed, status, metodo_direto")
      .eq("id", aluno.organization_id)
      .single();

    if (orgError || !org) {
      return jsonResponse({ error: "Organização não encontrada." }, 404);
    }
    // O aluno do Método direto (sem academia) mora na organização da ArkeFit:
    // sem carteira de academia e sem split; a assinatura fica inteira com a ArkeFit.
    const direto = org.metodo_direto === true;
    if (!direto && !org.asaas_wallet_id) {
      return jsonResponse(
        { error: "A academia ainda não configurou a conta de recebimentos no Asaas (Onboarding → Recebimentos)." },
        422
      );
    }
    // D5: cobrança de aluno só com o onboarding da academia concluído
    // (organização em trial é homologação e passa).
    if (!direto && !org.onboarding_completed && org.status !== "trial") {
      return jsonResponse(
        { error: "Conclua o onboarding da academia (Painel → Onboarding) antes de cobrar alunos pelo ARKE." },
        422
      );
    }

    // Módulo Parceiro (01/12/2026): o aluno do Método direto indicado por uma
    // academia parceira leva a comissão dela, travada na assinatura. No split,
    // a assinatura sai com o split percentual para a carteira da parceira; no
    // repasse, sem split (a ArkeFit paga por PIX, com a aprovação do Sócio).
    // A regra mora em `parceiraDaAssinatura` (fluxo.ts), espelho de
    // `src/lib/comissaoParceira.ts` e de `public.comissao_parceira()`.
    let parceira: ReturnType<typeof parceiraDaAssinatura> = null;
    if (direto && aluno.parceira_id) {
      const { data: org_parceira, error: erroParceira } = await admin
        .from("organizations")
        .select("id, parceira, status, forma_recebimento_parceira, asaas_wallet_id, comissao_parceira_percentual")
        .eq("id", aluno.parceira_id)
        .maybeSingle();
      if (erroParceira) {
        console.error("Falha ao ler a parceira", resumoDoErro(erroParceira));
        return jsonResponse({ error: "Não foi possível ler a academia parceira do aluno." }, 500);
      }
      if (org_parceira?.parceira) {
        parceira = parceiraDaAssinatura({
          direto,
          parceiraId: org_parceira.id,
          ativa: org_parceira.status === "ativo" || org_parceira.status === "trial",
          forma: org_parceira.forma_recebimento_parceira,
          carteira: org_parceira.asaas_wallet_id,
          percentual: org_parceira.comissao_parceira_percentual === null ? null : Number(org_parceira.comissao_parceira_percentual),
        });
      }
    }

    // Qual Asaas: organização em trial é homologação e fala com o sandbox;
    // organização ativa fala com produção. Sem isto, exercitar a corrente
    // inteira de cobrança exigiria criar cobrança de verdade na conta de
    // verdade. Ver `_shared/asaas.ts`.
    const ambiente = ambienteAsaas(org.status, (n) => Deno.env.get(n));
    if ("erro" in ambiente) {
      return jsonResponse({ error: ambiente.erro }, 500);
    }
    const asaasApiUrl = ambiente.api;
    const asaasApiKey = ambiente.chave;

    const { data: profile } = await admin
      .from("profiles")
      .select("full_name, cpf, phone")
      .eq("user_id", aluno.user_id)
      .maybeSingle();

    // O Asaas não cria cliente sem CPF. Melhor dizer isso agora, com o
    // caminho para resolver, do que devolver o erro do gateway lá adiante.
    const cpf = somenteDigitos(profile?.cpf);
    if (cpf.length !== 11) {
      return jsonResponse(
        {
          error:
            "Cadastre o CPF do aluno (ficha do aluno) antes de gerar a cobrança — o Asaas exige CPF para emitir a assinatura.",
        },
        422
      );
    }

    // A assinatura vale do dia em que é criada: a primeira cobrança vence no
    // ato. Até 21/09/2026 ela vencia no fim de um "trial" de 15 dias — um
    // período grátis para todo aluno, quando trial é só ferramenta de teste
    // atribuída pelo Super Admin (iniciar_trial_metodo_arke, sem Asaas).
    const primeiroVencimento = hojeEmBrasilia();

    // A taxa do Asaas sai da parte da ArkeFit (a academia recebe o split em
    // valor fixo), então ela entra no preço de atacado: custo do nível + taxa
    // de processamento sobre o valor cobrado — a mesma taxa configurável que a
    // mensalidade de plano próprio já usa. Sobre o valor cobrado, e não fixa,
    // porque a academia define o varejo e a parte percentual acompanha.
    const { data: repasseCalculado, error: repasseError } = await admin.rpc("repasse_arke", {
      _organization_id: org.id,
      _valor_cobrado: Number(valor_cobrado),
      // Integrado e Elite custam coisas diferentes de servir, entao cada um
      // pode ter excecao propria; sem excecao vale o negociado com a academia.
      _nivel_atacado: aluno.nivel_atacado,
    });
    if (repasseError) {
      console.error("Falha ao calcular o repasse", resumoDoErro(repasseError));
      return jsonResponse({ error: "Não foi possível calcular o repasse ARKE." }, 500);
    }
    // Nulo = repasse nao negociado com esta academia. Recusar e melhor que
    // assumir um padrao: um padrao cobraria o aluno com uma divisao que
    // ninguem acordou, e o erro so apareceria no extrato.
    if (repasseCalculado === null || repasseCalculado === undefined) {
      return jsonResponse(
        { error: "Esta academia ainda não tem o repasse do Método negociado. Configure em Visão Master → ficha da organização." },
        422
      );
    }
    const valorRepasseArke = Math.round(Number(repasseCalculado) * 100) / 100;
    const valorLiquidoAcademia = Math.round((Number(valor_cobrado) - valorRepasseArke) * 100) / 100;

    if (valorLiquidoAcademia < 0) {
      return jsonResponse(
        {
          error: `O valor cobrado (${Number(valor_cobrado).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}) é menor que o repasse ARKE (${valorRepasseArke.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}, já com a taxa de processamento).`,
        },
        422
      );
    }

    // --- Chamada ao Asaas: cria (ou reaproveita) o customer e a assinatura ---
    const asaasHeaders = {
      "Content-Type": "application/json",
      access_token: asaasApiKey,
    };

    const customer = await obterOuCriarCustomer(asaasApiUrl, asaasHeaders, {
      alunoId: aluno.id,
      nome: profile?.full_name ?? "Aluno ARKE",
      cpf,
      telefone: somenteDigitos(profile?.phone) || null,
    });
    if ("erro" in customer) {
      return jsonResponse({ error: customer.erro }, 502);
    }

    // Adota em vez de duplicar: se o Asaas já tem assinatura ativa do Método
    // para este aluno — o caso de ter criado lá e falhado ao gravar aqui —,
    // é ela que vale. O prefixo separa do plano próprio da academia, que usa
    // `plano:` para o mesmo aluno.
    const referencia = `metodo:${aluno.id}`;
    const resultado = await criarOuAdotarAssinatura(asaasApiUrl, asaasHeaders, {
      customerId: customer.id,
      referencia,
      valorCobrado: valor_cobrado,
      primeiroVencimento,
      descricao: direto ? `ARKE — Método online — nível ${aluno.nivel_atacado}` : `ARKE — ${org.nome} — nível ${aluno.nivel_atacado}`,
      walletIdAcademia: direto ? null : org.asaas_wallet_id,
      valorLiquidoAcademia,
      splitParceira: parceira?.split ?? null,
    });
    if ("erro" in resultado) {
      return jsonResponse({ error: resultado.erro }, 502);
    }
    const subscription = resultado.assinatura;
    const jaExistente = resultado.adotada ? resultado.assinatura : null;
    // Na adoção vale o split que já está lá: a trava do split só se ele tem a parceira.
    const travaParceira =
      parceira &&
      (!jaExistente ||
        parceira.trava.forma_recebimento_parceira === "repasse" ||
        (jaExistente.split ?? []).some((s) => !!s.percentualValue && s.walletId === parceira?.split?.walletId))
        ? parceira.trava
        : { parceira_id: null, comissao_parceira_percentual: null, forma_recebimento_parceira: null };

    // --- Persistência (service role: grava independente de RLS, já validamos acima) ---
    const { data: assinatura, error: upsertError } = await admin
      .from("aluno_assinaturas")
      .upsert(
        {
          organization_id: aluno.organization_id,
          aluno_id: aluno.id,
          nivel_atacado: aluno.nivel_atacado,
          valor_cobrado: jaExistente ? Number(jaExistente.value) : valor_cobrado,
          // Travado aqui porque o split fica fixo no Asaas: o webhook usa este
          // valor, não o custo ou a taxa do dia. Na adoção, vale o split que
          // já está lá.
          valor_repasse_arke: (jaExistente && repasseDoSplit(jaExistente)) ?? valorRepasseArke,
          status: "ativa",
          // Convertendo um trial em assinatura paga, o prazo dele não vale mais.
          trial_fim: null,
          asaas_subscription_id: subscription.id,
          proxima_cobranca: subscription.nextDueDate ?? primeiroVencimento,
          ...travaParceira,
        },
        { onConflict: "aluno_id" }
      )
      .select()
      .single();

    if (upsertError) {
      console.error("Erro ao gravar assinatura", resumoDoErro(upsertError));
      return jsonResponse(
        {
          error:
            "A assinatura foi criada no Asaas, mas não foi gravada aqui. Tente de novo: a assinatura já criada será reaproveitada, sem duplicar.",
        },
        500
      );
    }

    return jsonResponse({ assinatura, asaas_subscription_id: subscription.id });
  } catch (error) {
    console.error("asaas-create-subscription error", resumoDoErro(error));
    return jsonResponse({ error: "Erro inesperado ao criar assinatura." }, 500);
  }
});
