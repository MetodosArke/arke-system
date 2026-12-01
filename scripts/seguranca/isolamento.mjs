// Teste de invasão do isolamento entre academias (docs/SEGURANCA.md, seção 9).
//
// Ataca pela mesma porta que um invasor teria: a API pública do Supabase, com a
// chave publicável que vai no navegador.
//   1. Sem login: tenta ler cada tabela e visão.
//   2. Com cada conta da academia de demonstração (gestão, recepção, professor,
//      nutrição, aluno): tenta ler as linhas de outras academias em cada tabela
//      com organization_id; o aluno tenta ler as linhas de outros alunos; a
//      recepção tenta ler as tabelas de saúde.
//   3. Escrita: com a sessão de cada conta, tenta alterar e apagar as linhas de
//      outras academias em cada tabela, numa transação que termina sempre
//      desfeita (nada fica no banco).
//
//   ARKE_CHAVES=... ARKE_DEMO_SENHA=... SUPABASE_URL=... SUPABASE_CHAVE_PUBLICA=... \
//     node scripts/seguranca/isolamento.mjs
//
// Sai com código 1 se achar qualquer linha que não devia ver ou alterar.
import { readFileSync } from "node:fs";
import { sql } from "../prontidao/banco.mjs";

const URL_API = process.env.SUPABASE_URL;
const CHAVE = process.env.SUPABASE_CHAVE_PUBLICA;
const SENHA = process.env.ARKE_DEMO_SENHA;
if (!URL_API || !CHAVE || !SENHA) throw new Error("Defina SUPABASE_URL, SUPABASE_CHAVE_PUBLICA e ARKE_DEMO_SENHA.");

const CONTAS = ["gestor", "recepcao", "professor", "nutricionista", "aluna"].map((p) => `${p}@demonstracao.arkefit.com.br`);
// Leitura pública de propósito, com o motivo.
const PUBLICAS = {
  documentos_legais: "a versão e o hash dos Termos e da Política, que são públicos (20261211)",
};
const SAUDE = ["anamnese_acolhimento", "mapa_respostas", "mapa_check_rota", "registro_treino_bem_estar", "aluno_progressao_bloqueada", "sentinela_anamnese"];

// As tabelas e as colunas saem do types.ts gerado do banco.
const tipos = readFileSync(new URL("../../src/integrations/supabase/types.ts", import.meta.url), "utf8").replace(/\r\n/g, "\n");
// "\n  public" e não "public": o graphql_public vem antes no arquivo.
const publico = tipos.slice(tipos.indexOf("\n  public: {"));
function blocos(secao) {
  const ini = publico.indexOf(`${secao}: {`);
  const fim = publico.indexOf(secao === "Tables" ? "Views: {" : "Functions: {", ini);
  const texto = publico.slice(ini, fim);
  return [...texto.matchAll(/\n {6}(\w+): \{\n {8}Row: \{([\s\S]*?)\n {8}\}/g)].map((m) => ({
    nome: m[1],
    colunas: [...m[2].matchAll(/\n {10}(\w+)\??:/g)].map((c) => c[1]),
  }));
}
const tabelas = blocos("Tables");
const visoes = blocos("Views");

const achados = [];
const achar = (perfil, alvo, detalhe) => achados.push({ perfil, alvo, detalhe });

async function api(caminho, token) {
  const r = await fetch(`${URL_API}/rest/v1/${caminho}`, { headers: { apikey: CHAVE, Authorization: `Bearer ${token ?? CHAVE}` } });
  if (!r.ok) return { erro: r.status, linhas: [] };
  return { linhas: await r.json() };
}

async function entrar(email) {
  const r = await fetch(`${URL_API}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: { apikey: CHAVE, "Content-Type": "application/json" },
    body: JSON.stringify({ email, password: SENHA }),
  });
  if (!r.ok) throw new Error(`Não entrou com ${email} (${r.status}).`);
  const j = await r.json();
  return { token: j.access_token, uid: j.user.id };
}

// 1. Sem login.
for (const t of [...tabelas, ...visoes]) {
  const { linhas } = await api(`${t.nome}?select=*&limit=1`);
  if (linhas.length && !PUBLICAS[t.nome]) achar("sem login", t.nome, "leu linha");
}

// 2 e 3. Com cada conta.
let leituras = 0;
let escritas = 0;
for (const email of CONTAS) {
  const perfil = email.split("@")[0];
  const { token, uid } = await entrar(email);
  const orgs = (await sql(`select organization_id from organization_members where user_id = '${uid}'
                           union select organization_id from alunos where user_id = '${uid}'`)).map((l) => l.organization_id);
  const meuAluno = (await sql(`select id from alunos where user_id = '${uid}'`))[0]?.id;
  const lista = `(${orgs.join(",")})`;
  // Controle: o teste não está cego. A conta lê a própria matrícula ou os alunos da academia.
  const controle = await api(`alunos?select=id&limit=1`, token);
  if (!controle.linhas.length) throw new Error(`${perfil}: não leu nem a própria academia; o teste estaria cego.`);

  for (const t of [...tabelas, ...visoes]) {
    if (t.colunas.includes("organization_id")) {
      leituras++;
      const { linhas } = await api(`${t.nome}?select=organization_id&organization_id=not.in.${lista}&limit=3`, token);
      if (linhas.length) achar(perfil, t.nome, "leu linha de outra academia");
    }
    if (meuAluno && t.colunas.includes("aluno_id")) {
      leituras++;
      const { linhas } = await api(`${t.nome}?select=aluno_id&aluno_id=neq.${meuAluno}&limit=3`, token);
      if (linhas.length) achar(perfil, t.nome, "aluno leu linha de outro aluno");
    }
  }
  if (perfil === "recepcao") {
    for (const nome of SAUDE.filter((n) => tabelas.some((t) => t.nome === n))) {
      leituras++;
      const { linhas } = await api(`${nome}?select=*&limit=1`, token);
      if (linhas.length) achar(perfil, nome, "recepção leu dado de saúde");
    }
  }

  // Escrita, em transação desfeita, com a sessão da conta (papel e claims do JWT).
  const comOrg = tabelas.filter((t) => t.colunas.includes("organization_id")).map((t) => t.nome);
  const claims = JSON.stringify({ sub: uid, role: "authenticated", aal: "aal2", amr: [{ method: "totp" }] });
  const corpo = comOrg
    .map((t) => `
    begin
      update public.${t} set organization_id = organization_id where organization_id <> all (v_orgs);
      get diagnostics n = row_count;
      if n > 0 then v_res := v_res || '${t}:update ' || n || ';'; end if;
      delete from public.${t} where organization_id <> all (v_orgs);
      get diagnostics n = row_count;
      if n > 0 then v_res := v_res || '${t}:delete ' || n || ';'; end if;
    exception when insufficient_privilege or raise_exception or check_violation or foreign_key_violation then null;
    end;`)
    .join("");
  escritas += comOrg.length * 2;
  try {
    await sql(`do $t$
      declare n int; v_res text := ''; v_orgs uuid[] := array[${orgs.map((o) => `'${o}'::uuid`).join(",")}];
      begin
        perform set_config('request.jwt.claims', '${claims}', true);
        perform set_config('request.jwt.claim.sub', '${uid}', true);
        set local role authenticated;
        -- Controle: com a sessão da conta, a escrita na própria academia passa.
        update public.alunos set organization_id = organization_id where organization_id = any (v_orgs);
        get diagnostics n = row_count;
        v_res := v_res || 'controle:' || n || ';';
        ${corpo}
        raise exception 'RESULTADO: %', v_res;
      end $t$;`);
  } catch (e) {
    const m = /RESULTADO: ([^"\\]*)/.exec(String(e.message));
    if (!m) throw e;
    const itens = m[1].split(";").filter(Boolean);
    const ctl = Number(itens.shift().split(":")[1]);
    if (!(ctl > 0) && perfil === "gestor") throw new Error("gestor: não alterou nem a própria academia; o teste de escrita estaria cego.");
    for (const item of itens) achar(perfil, item.split(":")[0], `escreveu em outra academia (${item.split(":")[1]})`);
  }
}

console.log(`Tabelas: ${tabelas.length} · visões: ${visoes.length} · contas: ${CONTAS.length} + sem login`);
console.log(`Tentativas de leitura com login: ${leituras} · de escrita: ${escritas} · sem login: ${tabelas.length + visoes.length}`);
if (achados.length) {
  console.log(`\n${achados.length} achado(s):`);
  for (const a of achados) console.log(`- [${a.perfil}] ${a.alvo}: ${a.detalhe}`);
  process.exit(1);
}
console.log("\nNenhum acesso indevido.");
