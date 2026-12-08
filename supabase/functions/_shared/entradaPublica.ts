import type { SupabaseClient } from "npm:@supabase/supabase-js@2";
import { linkDoApp } from "./linkDoApp.ts";
import { resumoDoErro } from "./resumoDoErro.ts";
import {
  CONTA_JA_EXISTE,
  ORIGEM_MATRICULA_PUBLICA,
  ROTA_DEFINIR_SENHA,
  contaJaExiste,
} from "../matricula-publica/fluxo.ts";

// As entradas públicas do aluno (matrícula pelo link da academia, `matricula-publica`,
// e a assinatura do Método pelo link, `metodo-assinar`): o IP para o limite, o CPF
// e a conta que nasce sem senha. Saiu de `matricula-publica` em 08/12/2026, quando
// a segunda entrada chegou, para as duas seguirem a mesma regra.

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * CPF da matrícula: obrigatório e com dígito verificador conferido.
 *
 * Duplicado de `src/lib/cpf.ts` de propósito: edge function roda em Deno e não
 * importa do bundle do app. O banco também tem `public.cpf_valido()`, e é ele quem
 * garante a validade; isto existe para a mensagem chegar ao aluno em português.
 */
export function erroCpfMatricula(valor: string | null): string | null {
  const cpf = (valor ?? "").replace(/\D/g, "");
  if (!cpf) return "Informe o CPF — é obrigatório para a matrícula.";
  if (cpf.length !== 11) return "CPF deve ter 11 dígitos.";
  if (/^(\d)\1{10}$/.test(cpf)) return "CPF inválido — confira os dígitos.";
  const digito = (base: string, pesoInicial: number) => {
    let soma = 0;
    for (let i = 0; i < base.length; i++) soma += Number(base[i]) * (pesoInicial - i);
    const resto = (soma * 10) % 11;
    return resto >= 10 ? 0 : resto;
  };
  if (digito(cpf.slice(0, 9), 10) !== Number(cpf[9])) return "CPF inválido — confira os dígitos.";
  if (digito(cpf.slice(0, 10), 11) !== Number(cpf[10])) return "CPF inválido — confira os dígitos.";
  return null;
}

/** IP de quem chamou, para o limite de taxa: o primeiro de `x-forwarded-for`. */
export function ipDoCliente(req: Request): string | null {
  const encaminhado = req.headers.get("x-forwarded-for");
  if (encaminhado) return encaminhado.split(",")[0].trim() || null;
  return req.headers.get("cf-connecting-ip") ?? req.headers.get("x-real-ip");
}

/**
 * IP é dado pessoal: o banco guarda só o hash, com uma pimenta que não sai daqui
 * (a service role key). Sem ela, o hash de IPv4 se reverte por força bruta.
 */
export async function hashDoIp(ip: string, pimenta: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${pimenta}:${ip}`));
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export type DadosDoAluno = {
  organizationId: string;
  email: string;
  fullName: string;
  telefone: string | null;
  cpf: string;
  dataNascimento: string;
  userAgent: string | null;
  /** Colunas a mais de `alunos` (o nível e a adesão ao Método, na assinatura pelo link). */
  extrasAluno?: Record<string, unknown>;
};

/**
 * Cria a conta do aluno sem senha e sem o e-mail confirmado (ninguém entra antes
 * de abrir o link do e-mail), o perfil, o vínculo, o aluno e o aceite dos documentos
 * vigentes, e manda o link de criar a senha. Em falha, desfaz o que criou.
 */
export async function criarContaDeAluno(
  admin: SupabaseClient,
  d: DadosDoAluno,
  siteUrl: string | undefined,
): Promise<{ userId: string; alunoId: string; emailEnviado: boolean } | { erro: string; status: number }> {
  const { data: created, error: createError } = await admin.auth.admin.createUser({
    email: d.email,
    user_metadata: { full_name: d.fullName },
    app_metadata: { origem: ORIGEM_MATRICULA_PUBLICA },
  });
  if (createError || !created.user) {
    console.error("entrada pública: falha ao criar a conta", resumoDoErro(createError));
    if (contaJaExiste(createError)) return { erro: CONTA_JA_EXISTE, status: 409 };
    // A mensagem do Auth não vai à tela: pode trazer o e-mail.
    return { erro: "Não foi possível criar a conta com esse e-mail. Confira o endereço e tente de novo.", status: 400 };
  }

  const userId = created.user.id;
  const desfazer = async () => {
    await admin.from("organization_members").delete().eq("user_id", userId).eq("organization_id", d.organizationId);
    await admin.auth.admin.deleteUser(userId).catch((e) => console.error("rollback deleteUser", resumoDoErro(e)));
  };

  const { error: profileError } = await admin
    .from("profiles")
    .upsert({ user_id: userId, full_name: d.fullName, phone: d.telefone, cpf: d.cpf, status: "active" }, { onConflict: "user_id" });
  if (profileError) {
    console.error("Error upserting profile", resumoDoErro(profileError));
    await desfazer();
    return { erro: "Erro ao preparar o perfil do usuário.", status: 500 };
  }

  const { error: membershipError } = await admin
    .from("organization_members")
    .insert({ organization_id: d.organizationId, user_id: userId, role: "aluno", status: "active" });
  if (membershipError) {
    console.error("Error inserting organization_members", resumoDoErro(membershipError));
    await desfazer();
    return { erro: "Erro ao vincular o usuário à academia.", status: 500 };
  }

  const { data: aluno, error: alunoError } = await admin
    .from("alunos")
    .insert({ organization_id: d.organizationId, user_id: userId, data_nascimento: d.dataNascimento, ...(d.extrasAluno ?? {}) })
    .select("id")
    .single();
  if (alunoError || !aluno) {
    console.error("Error inserting aluno", resumoDoErro(alunoError));
    await desfazer();
    return { erro: "Erro ao criar o cadastro de aluno.", status: 500 };
  }

  // Aceite dos documentos vigentes. Falha aqui não desfaz: é pedido de novo no primeiro login.
  const { data: docs } = await admin
    .from("documentos_legais")
    .select("id, tipo, publicado_em")
    .in("tipo", ["termos_uso", "privacidade"])
    .order("publicado_em", { ascending: false });
  const vigentes = ["termos_uso", "privacidade"]
    .map((t) => docs?.find((doc) => doc.tipo === t)?.id)
    .filter((id): id is string => !!id);
  if (vigentes.length) {
    const { error: aceiteError } = await admin
      .from("aceites_documentos")
      .insert(vigentes.map((documento_id) => ({ documento_id, user_id: userId, user_agent: d.userAgent })));
    if (aceiteError) console.error("Falha ao registrar o aceite:", aceiteError.code);
  }

  // O link de criar a senha, pelo caminho do primeiro acesso. Abrir o link confirma o
  // e-mail; se o envio falhar, a tela aponta o primeiro acesso, que pede de novo.
  const { error: envioError } = await admin.auth.resetPasswordForEmail(d.email, {
    redirectTo: linkDoApp(siteUrl, ROTA_DEFINIR_SENHA),
  });
  if (envioError) console.error("entrada pública: o link de criar a senha não saiu", resumoDoErro(envioError));

  return { userId, alunoId: aluno.id, emailEnviado: !envioError };
}
