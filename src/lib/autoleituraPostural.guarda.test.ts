import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { CHAVES_MEDIDA } from "./leituraPostural";

/**
 * Autoleitura postural no Mapa público (01/12/2026). Trava:
 * - o token de uso único: só o hash no banco, 30 minutos, um por Mapa,
 *   consumido na gravação; emitido só para o Mapa do link, de adulto, de um
 *   lead, gravado agora há pouco;
 * - as duas funções só para a service role;
 * - a lista de achados do banco é a da regra;
 * - a edge function liga a leitura pelo token, nunca por id de lead vindo do
 *   navegador, e passa pela conferência, pelo freio e pelo captcha;
 * - a página pública não lê tabela, não tem PDF e não sobe foto.
 */
const RAIZ = join(__dirname, "..", "..");
const ler = (...p: string[]) => readFileSync(join(RAIZ, ...p), "utf8").replace(/\r\n/g, "\n");
const MIGRATIONS = join(RAIZ, "supabase", "migrations");
const sqls = readdirSync(MIGRATIONS).filter((n) => n.endsWith(".sql")).sort().map((n) => ler("supabase", "migrations", n));

function ultimaDefinicao(funcao: string): string {
  const re = new RegExp(String.raw`create or replace function public\.${funcao}\([\s\S]*?\n\$\$;`, "g");
  let achada = "";
  for (const s of sqls) for (const d of s.match(re) ?? []) achada = d;
  return achada;
}
const todas = sqls.join("\n");

describe("o token da autoleitura", () => {
  const tabela = /create table public\.mapa_leitura_tokens \(([\s\S]*?)\n\);/.exec(todas)?.[1] ?? "";

  it("guarda só o hash, um por Mapa, com prazo e marca de uso", () => {
    expect(tabela).toMatch(/token_sha256 text primary key/);
    expect(tabela).toMatch(/mapa_id uuid not null unique/);
    expect(tabela).toMatch(/expira_em timestamptz not null/);
    expect(tabela).toMatch(/usado_em timestamptz/);
    expect(tabela).not.toMatch(/^\s*token\s/m);
    expect(todas).toMatch(/alter table public\.mapa_leitura_tokens enable row level security;/);
    expect(todas).not.toMatch(/create policy [^;]* on public\.mapa_leitura_tokens/);
  });

  it("a emissão: o Mapa do link, de adulto, de um lead, recém-gravado, 30 minutos", () => {
    const emitir = ultimaDefinicao("emitir_token_leitura_do_mapa");
    expect(emitir).toMatch(/v_mapa\.origem <> 'link'/);
    expect(emitir).toMatch(/v_mapa\.aluno_id is not null/);
    expect(emitir).toMatch(/num_nonnulls\(v_mapa\.lead_id, v_mapa\.lead_comercial_id\) <> 1/);
    expect(emitir).toMatch(/v_mapa\.faixa_idade not between 1 and 5/);
    expect(emitir).toMatch(/respondido_em < now\(\) - interval '5 minutes'/);
    expect(emitir).toMatch(/gen_random_bytes\(32\)/);
    expect(emitir).toMatch(/encode\(sha256\(convert_to\(v_token, 'UTF8'\)\), 'hex'\)/);
    expect(emitir).toMatch(/now\(\) \+ interval '30 minutes'/);
  });

  it("a gravação consome o token (vencido, usado ou inventado: recusa) e tira o lead do Mapa", () => {
    const gravar = ultimaDefinicao("gravar_leitura_postural_do_mapa");
    expect(gravar).toMatch(/for update/);
    expect(gravar).toMatch(/v_token\.usado_em is not null or v_token\.expira_em < now\(\)/);
    expect(gravar).toMatch(/set usado_em = now\(\)/);
    expect(gravar).toMatch(/v_mapa\.lead_id, v_mapa\.lead_comercial_id/);
    expect(gravar).not.toMatch(/_lead_id|_lead_comercial_id/);
    expect(gravar).toMatch(/fotos_guardadas\)\s+values[\s\S]*false\)/);
  });

  it("a lista de achados do banco é a da regra", () => {
    const gravar = ultimaDefinicao("gravar_leitura_postural_do_mapa");
    const lista = /not in \(([\s\S]*?)\)\s*\) then\s+raise exception 'Achado fora da regra/.exec(gravar)?.[1] ?? "";
    expect([...lista.matchAll(/'([a-z_]+)'/g)].map((m) => m[1]).sort()).toEqual([...CHAVES_MEDIDA].sort());
  });

  it("as duas funções são só da service role", () => {
    for (const [f, args] of [
      ["emitir_token_leitura_do_mapa", "uuid"],
      ["gravar_leitura_postural_do_mapa", "text, text, jsonb, jsonb, jsonb, jsonb, text"],
    ]) {
      const assinatura = `public.${f}(${args})`.replace(/[().]/g, "\\$&");
      expect(todas, f).toMatch(new RegExp(`revoke execute on function ${assinatura} from public, anon, authenticated;`));
      expect(todas, f).toMatch(new RegExp(`grant execute on function ${assinatura} to service_role;`));
    }
  });

  it("só a autoleitura do lead fica sem autor; a do aluno, nunca", () => {
    expect(todas).toMatch(/leituras_posturais_autor check \(feita_por is not null or \(aluno_id is null and aceite_em is not null\)\)/);
  });
});

describe("a edge function do link", () => {
  const codigo = ler("supabase", "functions", "mapa-publico", "index.ts");
  const leitura = codigo.slice(codigo.indexOf("async function gravarLeitura"));

  it("emite o token depois de gravar o Mapa e o devolve", () => {
    expect(codigo).toMatch(/rpc\("emitir_token_leitura_do_mapa", \{ _mapa_id: mapaId \}\)/);
    expect(codigo).toMatch(/leitura_token: leituraToken/);
  });

  it("a leitura: confere, freia, pede o captcha e grava só pela função do banco, pelo token", () => {
    const ordem = ["validarLeituraDoMapa(corpo)", "dentroDoFreio(", "verificarCaptcha(", 'rpc("gravar_leitura_postural_do_mapa"'].map((t) => leitura.indexOf(t));
    expect(ordem.every((i) => i > 0)).toBe(true);
    expect([...ordem].sort((a, b) => a - b)).toEqual(ordem);
    expect(leitura).toMatch(/_token: pedido\.token/);
    expect(codigo).not.toMatch(/corpo\.lead|lead_id/);
    expect(codigo).not.toMatch(/from\("leituras_posturais"\)/);
  });

  it("a leitura devolve o interruptor da estimativa do corpo; erro na leitura conta como desligado", () => {
    expect(leitura).toMatch(/rpc\("estimativa_corporal_visivel"\)/);
    expect(leitura).toMatch(/estimativa_visivel: !erroVisivel && visivel === true/);
  });
});

describe("a página pública", () => {
  const pagina = ler("src", "pages", "public", "MapaPublico.tsx");
  const auto = ler("src", "components", "mapa", "AutoleituraPostural.tsx");
  const camera = ler("src", "components", "mapa", "CameraComTimer.tsx");
  const previa = ler("src", "components", "mapa", "PreviaDoMapa.tsx");

  it("não lê tabela nem tem o relatório em PDF", () => {
    for (const [nome, t] of [["MapaPublico", pagina], ["PreviaDoMapa", previa]]) {
      expect(t, nome).not.toMatch(/\.from\(|RelatorioDoMapa|ResultadoMapa|window\.print/);
    }
    expect(previa).not.toMatch(/supabase/);
  });

  it("a leitura não sobe foto: nada de storage, upload nem a foto pixelada", () => {
    for (const [nome, t] of [["AutoleituraPostural", auto], ["CameraComTimer", camera]]) {
      expect(t, nome).not.toMatch(/\.storage\b|\.upload\(|fotoComRostoPixelado|supabase/);
    }
  });

  it("a linha do aceite fica logo acima do botão \"Começar as fotos\"", () => {
    const linha = auto.indexOf("linhaDoAceitePosturalLead(quem)");
    const botao = auto.indexOf('aria-hidden="true" /> Começar as fotos');
    expect(linha).toBeGreaterThan(0);
    expect(botao).toBeGreaterThan(linha);
    expect(auto.slice(linha, botao)).not.toMatch(/<p|<ul|<li/);
  });

  it("a leitura e a prévia são preguiçosas (o MediaPipe e a Roda não entram com a página)", () => {
    expect(pagina).toMatch(/paginaPreguicosa\(\(\) => import\("@\/components\/mapa\/AutoleituraPostural"\)\)/);
    expect(pagina).toMatch(/paginaPreguicosa\(\(\) => import\("@\/components\/mapa\/PreviaDoMapa"\)\)/);
    expect(pagina).not.toMatch(/from "@\/components\/mapa\/(AutoleituraPostural|PreviaDoMapa)"/);
  });

  it("a estimativa do corpo na prévia só sai com o interruptor que a edge function devolveu", () => {
    expect(pagina).toMatch(/estimativa_visivel\?: boolean/);
    expect(pagina).toMatch(/estimativaVisivel=\{estimativaVisivel\}/);
    expect(previa).toMatch(/leitura && estimativaVisivel && <EstimativaParaAPessoa/);
  });
});
