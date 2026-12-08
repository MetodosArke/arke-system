import { createClient } from "npm:@supabase/supabase-js@2";
import { servir } from "../_shared/servir.ts";
import { resumoDoErro } from "../_shared/resumoDoErro.ts";
import { diaBrasilia, hojeBrasilia } from "../_shared/data.ts";
import { sugerirTreino, TITULO_TREINO_SUGERIDO } from "./fluxo.ts";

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

// Resolve o "app vazio" do primeiro acesso: chamada pelo próprio aluno logo
// depois do Mapa (AlunoMapa no Free, Onboarding no Método), OU pela equipe em
// lote depois de uma importação (AdminImportarAlunos.tsx, payload { aluno_id }).
// Com Mapa, publica o treino sugerido montado por regra (fluxo.ts, aprovado
// pelo Jean em 08/12/2026), ou avisa a equipe quando o Mapa pede conversa
// antes. Sem Mapa (importação), o modelo "Adaptação A" da academia, como antes.
// Usa service_role: nem o aluno nem a importação publicam treino direto.
servir("publicar-treino-boas-vindas", async (req: Request) => {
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
    const asUser = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const token = authHeader.replace("Bearer ", "");
    const { data: claimsData, error: claimsError } = await asUser.auth.getClaims(token);
    const callerId = typeof claimsData?.claims?.sub === "string" ? claimsData.claims.sub : null;
    if (claimsError || !callerId) {
      return jsonResponse({ error: "Sessão inválida. Faça login novamente." }, 401);
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey);

    let alunoIdAlvo: string | null = null;
    try {
      const body = await req.json();
      if (body && typeof body.aluno_id === "string") alunoIdAlvo = body.aluno_id;
    } catch {
      // sem body = chamada do aluno pra si mesmo (fluxo de onboarding), segue normal.
    }

    let aluno: { id: string; organization_id: string; metodo_arke_status: string } | null = null;

    if (alunoIdAlvo) {
      // Chamada em nome de outro aluno (import em massa) — só staff da
      // organização dele pode disparar.
      const { data: alunoAlvo, error: alunoAlvoError } = await adminClient
        .from("alunos")
        .select("id, organization_id, metodo_arke_status")
        .eq("id", alunoIdAlvo)
        .maybeSingle();
      if (alunoAlvoError) {
        console.error("Error loading aluno alvo", resumoDoErro(alunoAlvoError));
        return jsonResponse({ error: "Erro ao carregar o cadastro do aluno." }, 500);
      }
      if (!alunoAlvo) {
        return jsonResponse({ error: "Aluno não encontrado." }, 404);
      }
      const { data: membership } = await adminClient
        .from("organization_members")
        .select("role")
        .eq("user_id", callerId)
        .eq("organization_id", alunoAlvo.organization_id)
        .eq("status", "active")
        .in("role", ["gestor", "professor", "recepcao", "nutricionista"])
        .maybeSingle();
      if (!membership) {
        return jsonResponse({ error: "Sem permissão para publicar treino para este aluno." }, 403);
      }
      aluno = alunoAlvo;
    } else {
      const { data: alunoProprio, error: alunoError } = await adminClient
        .from("alunos")
        .select("id, organization_id, metodo_arke_status")
        .eq("user_id", callerId)
        .maybeSingle();
      if (alunoError) {
        console.error("Error loading aluno", resumoDoErro(alunoError));
        return jsonResponse({ error: "Erro ao carregar o cadastro do aluno." }, 500);
      }
      if (!alunoProprio) {
        return jsonResponse({ error: "Cadastro de aluno não encontrado." }, 404);
      }
      aluno = alunoProprio;
    }

    // Idempotente: se já existe treino ativo (ex.: o professor já
    // publicou algo, ou o aluno recarregou a tela), não sobrepõe nada.
    const { data: treinoExistente, error: treinoExistenteError } = await adminClient
      .from("treinos")
      .select("id")
      .eq("aluno_id", aluno.id)
      .eq("status", "ativo")
      .limit(1)
      .maybeSingle();
    if (treinoExistenteError) {
      console.error("Error checking existing treino", resumoDoErro(treinoExistenteError));
      return jsonResponse({ error: "Erro ao verificar treino existente." }, 500);
    }
    if (treinoExistente) {
      return jsonResponse({ published: false, reason: "already_has_active_treino" });
    }

    // O treino sugerido (08/12/2026): montado por regra a partir do último
    // Mapa do aluno (fluxo.ts). Vale também para o Método: o banco deixa só
    // este treino, sem pessoa, nascer sem o CREF (definir_dono_da_prescricao),
    // e ele não avança a fase; o resto continua com o mentor.
    const { data: ultimoMapa, error: mapaError } = await adminClient
      .from("mapas")
      .select("id")
      .eq("aluno_id", aluno.id)
      .order("respondido_em", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (mapaError) {
      console.error("Error loading mapa", resumoDoErro(mapaError));
      return jsonResponse({ error: "Erro ao carregar o Mapa do aluno." }, 500);
    }
    if (ultimoMapa) {
      const { data: resp, error: respError } = await adminClient
        .from("mapa_respostas")
        .select("respostas")
        .eq("mapa_id", ultimoMapa.id)
        .maybeSingle();
      if (respError) {
        console.error("Error loading mapa_respostas", resumoDoErro(respError));
        return jsonResponse({ error: "Erro ao carregar o Mapa do aluno." }, 500);
      }
      const sugestao = sugerirTreino((resp?.respostas ?? {}) as Record<string, number[] | string>);
      if (sugestao.tipo === "orientacao") {
        // O motivo não diz a condição: a tarefa é de saúde, mas o texto é neutro.
        const { error: tarefaError } = await adminClient.from("tarefas").insert({
          organization_id: aluno.organization_id,
          aluno_id: aluno.id,
          motivo: "O Mapa pede uma conversa antes do primeiro treino: monte o treino com o aluno.",
          prioridade: "alta",
          sla_prazo: new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString(),
          origem_evento: `treino_sugerido:${aluno.id}`,
          tipo: "dor",
        });
        if (tarefaError && tarefaError.code !== "23505") {
          console.error("Error creating tarefa", resumoDoErro(tarefaError));
          return jsonResponse({ error: "Erro ao avisar a equipe." }, 500);
        }
        return jsonResponse({ published: false, reason: "precisa_orientacao" });
      }

      const nomes = [...new Set(sugestao.itens.map((i) => i.nome))];
      const { data: acervo, error: acervoError } = await adminClient
        .from("exercicios_biblioteca")
        .select("id, nome, grupo_muscular, grupos_musculares, equipamento, video_url, descricao_execucao, gif_url")
        .is("organization_id", null)
        .in("nome", nomes);
      if (acervoError) {
        console.error("Error loading acervo", resumoDoErro(acervoError));
        return jsonResponse({ error: "Erro ao carregar o acervo." }, 500);
      }
      const porNome = new Map((acervo ?? []).map((e) => [e.nome, e]));
      // O mesmo formato do snapshot de publicar_treino_do_zero.
      const snapshot = sugestao.itens
        .filter((i) => porNome.has(i.nome))
        .map((i, n) => {
          const e = porNome.get(i.nome)!;
          return {
            ordem: n,
            divisao: i.divisao,
            nome_exercicio: e.nome,
            grupo_muscular: e.grupos_musculares?.length ? e.grupos_musculares : [e.grupo_muscular],
            equipamento: e.equipamento,
            exercicio_id: e.id,
            series: i.series,
            repeticoes: i.repeticoes,
            descanso_seg: i.descanso_seg,
            series_detalhe: null,
            observacoes: i.observacoes,
            video_url: e.video_url,
            descricao_execucao: e.descricao_execucao,
            gif_url: e.gif_url,
          };
        });
      if (snapshot.length > 0) {
        const { data: treino, error: treinoError } = await adminClient
          .from("treinos")
          .insert({
            organization_id: aluno.organization_id,
            aluno_id: aluno.id,
            modelo_id: null,
            titulo: TITULO_TREINO_SUGERIDO,
            snapshot_conteudo: snapshot,
            publicado_por: null,
            validade_inicio: hojeBrasilia(),
            validade_fim: diaBrasilia(28),
          })
          .select("id")
          .single();
        if (treinoError) {
          console.error("Error publishing treino sugerido", resumoDoErro(treinoError));
          return jsonResponse({ error: "Erro ao publicar o treino sugerido." }, 500);
        }
        return jsonResponse({ published: true, treino_id: treino.id, sugerido: true });
      }
    }

    // Sem Mapa (a importação em lote): o modelo genérico da academia, como
    // antes. No Método, o banco o recusaria; quem prescreve é o mentor.
    if (aluno.metodo_arke_status === "ativo") {
      return jsonResponse({ published: false, reason: "metodo_arke" });
    }

    const { data: modelo, error: modeloError } = await adminClient
      .from("modelos_treino")
      .select("id")
      .eq("organization_id", aluno.organization_id)
      .eq("titulo", "Adaptação A")
      .maybeSingle();
    if (modeloError) {
      console.error("Error loading modelo de boas-vindas", resumoDoErro(modeloError));
      return jsonResponse({ error: "Erro ao carregar o modelo de treino." }, 500);
    }
    if (!modelo) {
      // Organização sem o template padrão (ex.: apagado manualmente) —
      // não é motivo pra falhar o onboarding, só não publica nada.
      return jsonResponse({ published: false, reason: "no_default_template" });
    }

    const { data: treinoId, error: publicarError } = await adminClient.rpc("publicar_treino", {
      _aluno_id: aluno.id,
      _modelo_id: modelo.id,
      _titulo: "Treino de Boas-vindas — Adaptação",
    });
    if (publicarError) {
      console.error("Error publishing welcome treino", resumoDoErro(publicarError));
      return jsonResponse({ error: "Erro ao publicar o treino de boas-vindas." }, 500);
    }

    return jsonResponse({ published: true, treino_id: treinoId });
  } catch (error) {
    console.error("Unexpected error in publicar-treino-boas-vindas", resumoDoErro(error));
    return jsonResponse({ error: "Erro inesperado ao publicar o treino de boas-vindas." }, 500);
  }
});
