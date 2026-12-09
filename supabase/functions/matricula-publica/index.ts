import { createClient } from "npm:@supabase/supabase-js@2";
import { verificarCaptcha } from "../_shared/captcha.ts";
import { hojeBrasilia } from "../_shared/data.ts";
import { erroDataNascimento } from "../_shared/nascimento.ts";
import { servir } from "../_shared/servir.ts";
import { resumoDoErro } from "../_shared/resumoDoErro.ts";
import { TELA_ANTIGA, veioDaTelaAntiga } from "./fluxo.ts";
import { EMAIL_RE, criarContaDeAluno, erroCpfMatricula, hashDoIp, ipDoCliente } from "../_shared/entradaPublica.ts";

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

const MUITAS_TENTATIVAS =
  "Muitas tentativas de matrícula a partir desta rede. Aguarde alguns minutos e tente de novo — " +
  "se estiver na academia, a recepção pode ajudar a concluir.";

// --- Captcha (Cloudflare Turnstile) -----------------------------------------
//
// Segunda camada, por cima do limite por IP: o limite segura o script que sai
// de um endereço só, o captcha segura o que se espalha por muitos. Ligado pelo
// secret TURNSTILE_SECRET_KEY — sem ele a matrícula segue como antes, e a tela
// só mostra o widget com VITE_TURNSTILE_SITE_KEY. Turnstile, e não reCAPTCHA:
// não pede ao aluno para clicar em imagens e não usa cookie de rastreamento.
//
// Falha aberta quando a Cloudflare não responde, pelo mesmo motivo do limitador:
// indisponibilidade de terceiro não pode fechar a matrícula no dia em que a
// academia divulga o link. Token ausente ou recusado, esse sim, barra.
// A verificação mora em _shared/captcha.ts, igual para os três endpoints públicos.

type MatriculaPayload = {
  slug: string;
  full_name: string;
  email: string;
  telefone?: string;
  cpf?: string;
  // AAAA-MM-DD. Obrigatória desde 06/10/2026: diz quem é menor de idade, e
  // para o menor saúde, biometria e IA esperam o aceite do responsável.
  data_nascimento?: string;
  captcha_token?: string;
  aceite_termos?: boolean;
};

// Auto-matrícula pública (rota /p/:slug): qualquer visitante pode se
// matricular como aluno da organização do slug, sem convite da academia.
//
// A conta nasce SEM senha e sem o e-mail confirmado (07/10/2026, ver
// ./fluxo.ts): a pessoa recebe no e-mail o link de criar a senha, o mesmo do
// primeiro acesso, e só entra depois dele. Quem digita o e-mail de outra
// pessoa não recebe o link e não tem como entrar na conta.
servir("matricula-publica", async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

  if (!supabaseUrl || !serviceRoleKey) {
    console.error("Missing required Supabase environment variables");
    return jsonResponse({ error: "Configuração do servidor incompleta." }, 500);
  }

  const admin = createClient(supabaseUrl, serviceRoleKey);

  // Limite por IP antes de qualquer validação: um script que martela o
  // endpoint com lixo também precisa ser contido, não só o que acerta o
  // formato. Os números e o porquê de serem folgados (Wi-Fi da academia sai
  // todo pelo mesmo IP) estão na migration 20261127010000.
  //
  // Falha do limitador libera em vez de travar: se o banco estiver com
  // problema, a matrícula falharia de qualquer jeito logo adiante, e travar
  // aqui só trocaria uma mensagem honesta por uma falsa de "muitas
  // tentativas".
  let tentativaId: number | null = null;
  const ip = ipDoCliente(req);
  if (ip) {
    const { data, error } = await admin.rpc("registrar_tentativa_matricula", {
      _ip_hash: await hashDoIp(ip, serviceRoleKey),
    });
    if (error) {
      console.error("Limitador da matrícula indisponível, seguindo sem limite:", resumoDoErro(error));
    } else if (data === null) {
      return jsonResponse({ error: MUITAS_TENTATIVAS }, 429);
    } else {
      tentativaId = Number(data);
    }
  } else {
    console.error("Requisição sem IP identificável; limite por IP não aplicado.");
  }

  try {
    const payload: Partial<MatriculaPayload> = await req.json();
    // A tela de antes desta regra manda a senha e entra com ela em seguida:
    // recusa antes de criar qualquer coisa (ver ./fluxo.ts).
    if (veioDaTelaAntiga(payload)) return jsonResponse({ error: TELA_ANTIGA }, 400);

    const slug = payload.slug?.trim().toLowerCase();
    const fullName = payload.full_name?.trim();
    const email = payload.email?.trim().toLowerCase();
    const telefone = payload.telefone?.trim() || null;
    const cpf = payload.cpf?.trim() || null;

    if (!slug) return jsonResponse({ error: "Academia inválida." }, 400);
    if (!fullName) return jsonResponse({ error: "Nome completo é obrigatório." }, 400);
    if (!email || !EMAIL_RE.test(email)) return jsonResponse({ error: "E-mail inválido." }, 400);
    // CPF é obrigatório na matrícula: ela é o cadastro que gera cobrança, e o
    // gateway não emite cobrança sem CPF. A tela também confere, mas é aqui
    // que a regra vale — a tela pode ser contornada, a função é o caminho.
    const cpfErro = erroCpfMatricula(cpf);
    if (cpfErro) return jsonResponse({ error: cpfErro }, 400);
    const dataNascimento = typeof payload.data_nascimento === "string" ? payload.data_nascimento.trim() : "";
    const nascimentoErro = erroDataNascimento(dataNascimento, hojeBrasilia());
    if (nascimentoErro) return jsonResponse({ error: nascimentoErro }, 400);
    if (payload.aceite_termos !== true) {
      return jsonResponse({ error: "Aceite os Termos de Uso e a Política de Privacidade para continuar." }, 400);
    }

    const segredoCaptcha = Deno.env.get("TURNSTILE_SECRET_KEY");
    if (segredoCaptcha) {
      const captcha = await verificarCaptcha(payload.captcha_token, ip, segredoCaptcha);
      if (captcha === "recusado") {
        return jsonResponse({ error: "Não conseguimos confirmar a verificação de segurança. Recarregue a página e tente de novo." }, 400);
      }
      if (captcha === "indisponivel") console.error("Turnstile indisponível; seguindo sem captcha nesta matrícula.");
    }

    const { data: org, error: orgError } = await admin
      .from("organizations")
      .select("id, status, onboarding_completed")
      .eq("slug", slug)
      .maybeSingle();

    if (orgError) {
      console.error("Error loading organization", resumoDoErro(orgError));
      return jsonResponse({ error: "Erro ao buscar a academia." }, 500);
    }
    if (!org || !["ativo", "trial"].includes(org.status)) {
      return jsonResponse({ error: "Academia não encontrada ou não está aceitando matrículas no momento." }, 404);
    }
    // D5: aluno no app só depois do onboarding da academia concluído.
    if (!org.onboarding_completed && org.status !== "trial") {
      return jsonResponse(
        { error: "A academia ainda está finalizando a configuração do app. As matrículas online abrem em breve." },
        409
      );
    }

    // Teto de volume por academia, que independe de quantos IPs o atacante
    // tenha. Sem ele, cada conta falsa conta contra o `limite_alunos` do
    // plano — o ataque trancaria a matrícula de quem é aluno de verdade.
    const { data: orgPermitida, error: orgLimiteError } = await admin.rpc("matricula_publica_org_permitida", {
      _organization_id: org.id,
    });
    if (orgLimiteError) {
      console.error("Teto por organização indisponível, seguindo sem ele:", resumoDoErro(orgLimiteError));
    } else if (orgPermitida === false) {
      return jsonResponse(
        { error: "Esta academia recebeu muitas matrículas na última hora. Tente de novo em alguns minutos." },
        429
      );
    }

    // A conta nasce sem senha e sem o e-mail confirmado (ver ./fluxo.ts e
    // _shared/entradaPublica.ts). Matrícula pública é matrícula no plano Free
    // (22/09/2026): o Método é somado depois, pela academia ou pelo link do Método.
    const conta = await criarContaDeAluno(admin, {
      organizationId: org.id,
      email,
      fullName,
      telefone,
      cpf: cpf!,
      dataNascimento,
      userAgent: req.headers.get("user-agent")?.slice(0, 300) ?? null,
    }, Deno.env.get("SITE_URL"));
    if ("erro" in conta) return jsonResponse({ error: conta.erro }, conta.status);

    if (tentativaId !== null) {
      // Não bloqueia a resposta se falhar: a matrícula já existe, e perder
      // uma marcação só afrouxa o limite em uma unidade.
      const { error: conclusaoError } = await admin.rpc("concluir_tentativa_matricula", {
        _id: tentativaId,
        _organization_id: org.id,
      });
      if (conclusaoError) console.error("Falha ao marcar tentativa concluída:", resumoDoErro(conclusaoError));
    }

    return jsonResponse({ ok: true, email_enviado: conta.emailEnviado });
  } catch (error) {
    console.error("Unexpected error in matricula-publica", resumoDoErro(error));
    return jsonResponse({ error: "Erro inesperado ao processar a matrícula." }, 500);
  }
});
