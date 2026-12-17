import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import { rotaDoPainel } from "./acessoPainel";

/**
 * Revisão de rotas e destinos (07/12/2026). Todo destino que o app escreve no
 * código tem de existir em `src/App.tsx` e levar a pessoa a uma área onde ela
 * entra:
 * - `navigate(`, `<Link to=`, o menu (`menuPainel.ts`, as barras laterais), o
 *   `destino` da Próxima Ação, o `/#/…` dos avisos no celular, o `rota:` e o
 *   `linkDoApp(` das edge functions e os links dos e-mails;
 * - o aluno só vê /app; a equipe da academia, /admin; a Visão Master,
 *   /superadmin. Cada edge function declara abaixo para onde manda;
 * - o link de e-mail e de aviso leva o `#` (o app usa HashRouter: sem ele, o
 *   link abre a raiz e a tela não é achada);
 * - âncora de seção só por rolagem (`href="#secao"` trocaria a rota) e para um
 *   id que existe.
 *
 * Os parâmetros (`:id`) casam com qualquer trecho; `${…}` no destino também.
 */
const RAIZ = join(__dirname, "..", "..");
const ler = (...p: string[]) => readFileSync(join(RAIZ, ...p), "utf8").replace(/\r\n/g, "\n");

function arquivos(pasta: string): string[] {
  return readdirSync(pasta).flatMap((n) => {
    if (n === "node_modules") return [];
    const caminho = join(pasta, n);
    if (statSync(caminho).isDirectory()) return arquivos(caminho);
    return /\.(ts|tsx)$/.test(n) && !/\.test\./.test(n) ? [caminho] : [];
  });
}
const rel = (c: string) => relative(RAIZ, c).split("\\").join("/");

// ── As rotas declaradas em App.tsx ─────────────────────────────────────────
const AREAS = ["app", "admin", "superadmin"] as const;
type Area = (typeof AREAS)[number];

function rotasDoApp(): string[] {
  const rotas: string[] = [];
  let pai = "";
  for (const m of ler("src", "App.tsx").matchAll(/<Route\s+(?:path="([^"]*)"|index)/g)) {
    const p = m[1];
    if (p === undefined) rotas.push(pai || "/");
    else if (p === "*") continue;
    else if (p.startsWith("/")) {
      rotas.push(p);
      if ((AREAS as readonly string[]).includes(p.slice(1))) pai = p;
    } else rotas.push(`${pai}/${p}`);
  }
  return rotas;
}
const ROTAS = rotasDoApp();

function casa(destino: string, rota: string): boolean {
  const a = destino.split("/");
  const b = rota.split("/");
  return a.length === b.length && a.every((s, i) => b[i].startsWith(":") || s === b[i] || s.includes("${"));
}
const existe = (destino: string) => ROTAS.some((r) => casa(destino, r));

// ── Os destinos escritos no código ─────────────────────────────────────────
// Depois de aspas, crase, `#` (o HashRouter) ou `}` (o fim de `${site}`).
const DESTINO =
  /(?<=["'`#}])(\/(?:app|admin|superadmin|p|mapa|responsavel|auth|termos|privacidade|contrato-academia|checkin|contato)(?:[/?#][^\s"'`)<>,;]*)?)/g;

type Achado = { arquivo: string; linha: number; destino: string; limpo: string; aposChave: boolean };

function destinosDe(arquivo: string): Achado[] {
  const achados: Achado[] = [];
  ler(arquivo)
    .split("\n")
    .forEach((texto, i) => {
      const t = texto.trim();
      if (t.startsWith("//") || t.startsWith("*") || t.startsWith("/*")) return;
      for (const m of texto.matchAll(DESTINO)) {
        const destino = m[1];
        // O ponto e os dois-pontos do fim são da frase, não do destino.
        const limpo = destino.split(/[?#]/)[0].replace(/[/.:]+$/, "");
        // `/p` e `/auth` sozinhos são pedaço de caminho ("/p/" + slug), não destino.
        if (!limpo || /^\/(p|auth|mapa|responsavel)$/.test(limpo)) continue;
        // O Auth do Supabase (`/auth/v1/verify`) é do servidor, não uma tela do app.
        if (limpo.startsWith("/auth/v1/")) continue;
        achados.push({ arquivo, linha: i + 1, destino, limpo, aposChave: texto[(m.index ?? 0) - 1] === "}" });
      }
    });
  return achados;
}

const FONTES = [
  ...arquivos(join(RAIZ, "src")).filter((c) => !/integrations[\\/]supabase[\\/]types\.ts$/.test(c)),
  ...arquivos(join(RAIZ, "supabase", "functions")),
].map(rel);
const ACHADOS = FONTES.flatMap(destinosDe);
const EM_FUNCAO = (a: Achado) => a.arquivo.startsWith("supabase/functions/");
const FUNCOES_DO_SERVIDOR = FONTES.filter((f) => f.startsWith("supabase/functions/")).map((f) => ({ f, texto: ler(f) }));

const areaDe = (limpo: string): Area | null => {
  const primeira = limpo.split("/")[1];
  return (AREAS as readonly string[]).includes(primeira) ? (primeira as Area) : null;
};
const onde = (a: Achado) => `${a.arquivo}:${a.linha} ${a.destino}`;

describe("os destinos existem em App.tsx", () => {
  it("achou as rotas e os destinos (a varredura não ficou cega)", () => {
    expect(ROTAS).toContain("/app/treinos");
    expect(ROTAS).toContain("/admin/alunos");
    expect(ROTAS).toContain("/superadmin/mentoria/aluno/:alunoId");
    expect(ROTAS).toContain("/p/:slug/primeiro-acesso");
    expect(ACHADOS.length).toBeGreaterThan(150);
  });

  it("nenhum navigate, Link, menu, Próxima Ação, aviso ou e-mail leva a uma tela que não existe", () => {
    expect(ACHADOS.filter((a) => !existe(a.limpo)).map(onde)).toEqual([]);
  });
});

describe("cada perfil só é levado a uma área onde entra", () => {
  const SO_APP = [/^src\/pages\/app\//, /^src\/components\/(app|aluno)\//, /^src\/lib\/(proximaAcao|eventoAcompanhamento)\.ts$/];
  const SO_ADMIN = [/^src\/pages\/admin\//, /^src\/components\/admin\//, /^src\/lib\/(menuPainel|acessoPainel)\.ts$/, /^src\/components\/layout\/AdminSidebar\.tsx$/];
  const SO_SUPERADMIN = [
    /^src\/pages\/superadmin\//,
    /^src\/components\/superadmin\//,
    /^src\/components\/layout\/SuperAdminSidebar\.tsx$/,
    /^src\/lib\/acessosArkefit\.ts$/,
  ];
  // A Visão Master simula uma pessoa: abre o app dela (`window.location.assign`), de propósito.
  const SIMULA = /^src\/pages\/superadmin\/SuperAdminDashboard\.tsx$/;

  const forasDe = (padroes: RegExp[], area: Area) =>
    ACHADOS.filter((a) => padroes.some((p) => p.test(a.arquivo)) && !SIMULA.test(a.arquivo) && areaDe(a.limpo) && areaDe(a.limpo) !== area).map(onde);

  it("as telas do aluno só levam ao /app", () => {
    expect(forasDe(SO_APP, "app")).toEqual([]);
  });

  it("as telas da academia só levam ao /admin", () => {
    expect(forasDe(SO_ADMIN, "admin")).toEqual([]);
  });

  it("as telas da Visão Master só levam ao /superadmin (fora a simulação de perfil)", () => {
    expect(forasDe(SO_SUPERADMIN, "superadmin")).toEqual([]);
  });

  it("todo destino do painel tem a regra de quem o abre em acessoPainel.ts (rota fora da tabela não abre)", () => {
    const semRegra = ACHADOS.filter((a) => areaDe(a.limpo) === "admin" && !EM_FUNCAO(a) && !a.arquivo.endsWith("App.tsx") && !/ajuda\/\$\{/.test(a.limpo))
      .filter((a) => rotaDoPainel(a.limpo.replace(/\$\{[^}]*\}/g, "x")) === null)
      .map(onde);
    expect(semRegra).toEqual([]);
  });

  it("a fila só oferece Prescrever treino ou dieta a quem abre essa tela (o professor não abre Dietas, a nutricionista não abre Treinos)", () => {
    const fila = ler("src", "pages", "admin", "AdminDashboard.tsx");
    expect(fila).toMatch(/ACOES_RAPIDAS\[tarefa\.tipo\]\s*\.filter\(\(acao\) => podePrescrever\(acao, contexto\)\)/);
  });

  // Para onde cada edge function manda em e-mail e aviso no celular. Função nova
  // com destino entra aqui: é a hora de pensar em quem recebe.
  const FUNCOES: Record<string, Area[]> = {
    "agente-implantacao": ["admin", "superadmin"], // a gestão da academia; e o resumo à equipe da ArkeFit
    "alertar-catracas": ["admin", "superadmin"], // o gestor da academia; e a equipe da ArkeFit
    "alertar-rotinas": ["superadmin"],
    "asaas-conta-academia": ["superadmin"],
    "assistente-academia": ["superadmin"], // o chamado vai ao Suporte
    avisar: ["app", "superadmin"], // o aluno; e o mentor (pré-consulta, check-in)
    "aviso-cobranca-atrasada": ["app"],
    "aviso-preconsulta": ["app"],
    "aviso-retencao-aluno": ["app"],
    "briefing-semanal": ["admin"],
    "encerramento-organizacao": ["app"], // o aviso do aluno; ao gestor vai só e-mail
    "enviar-comunicado": ["admin", "app"], // por público: equipe → /admin, aluno → /app
    "equipe-arkefit-convidar": ["superadmin"],
    "lead-site": ["superadmin"],
    "prime-webhook": ["superadmin"],
    "send-chat-push": ["app", "superadmin"], // o aluno; e o mentor
    vigia: ["superadmin"],
    "vigia-resumo": ["superadmin"],
    "agente-financeiro": ["superadmin"],
  };

  it("cada edge function leva o destino só à área de quem recebe, e declara a área", () => {
    const erros: string[] = [];
    for (const a of ACHADOS.filter((x) => EM_FUNCAO(x) && areaDe(x.limpo) && !x.arquivo.endsWith("_shared/linkDoApp.ts"))) {
      const funcao = a.arquivo.split("/")[2];
      const permitidas = FUNCOES[funcao];
      if (!permitidas) erros.push(`${funcao}: destino ${a.destino} sem a função declarada em FUNCOES`);
      else if (!permitidas.includes(areaDe(a.limpo)!)) erros.push(`${onde(a)}: ${funcao} só manda para ${permitidas.join(", ")}`);
    }
    expect(erros).toEqual([]);
  });

  it("o aviso do aluno nunca leva à Visão Master nem ao painel", () => {
    for (const f of ["aviso-cobranca-atrasada", "aviso-preconsulta", "aviso-retencao-aluno"]) {
      for (const a of ACHADOS.filter((x) => x.arquivo.startsWith(`supabase/functions/${f}/`))) {
        expect(areaDe(a.limpo) ?? "app", onde(a)).toBe("app");
      }
    }
  });
});

describe("o link de e-mail e de aviso leva o #", () => {
  it("nas edge functions, depois do endereço do app vem /#/ (o HashRouter), nunca a rota direta", () => {
    expect(ACHADOS.filter((a) => EM_FUNCAO(a) && a.aposChave && areaDe(a.limpo)).map(onde)).toEqual([]);
  });

  it("o aviso no celular leva /#/ na frente (o service worker abre origem + url)", () => {
    const certos = FUNCOES_DO_SERVIDOR.flatMap(({ texto }) => texto.match(/\burl:\s*["']\/#\/(app|admin|superadmin)/g) ?? []);
    expect(certos.length).toBeGreaterThan(5);
    // `url: "/app"`, sem o #, abriria a raiz do app.
    const sem = FUNCOES_DO_SERVIDOR.flatMap(({ f, texto }) => (texto.match(/\burl:\s*["'`]\/(app|admin|superadmin)\b.*/g) ?? []).map((l) => `${f}: ${l}`));
    expect(sem).toEqual([]);
  });
});

describe("as âncoras de seção", () => {
  it('nenhum href="#secao" solto: no HashRouter ele troca a rota (use a rolagem)', () => {
    const soltos = FONTES.flatMap((f) =>
      ler(f)
        .split("\n")
        .map((l, i) => ({ l, i }))
        .filter(({ l }) => /href=(?:\{`|["'])#[^/$"'`]/.test(l) && !l.includes("href={`#${para}`}")) // a Ancora da Landing rola e cancela o clique
        .map(({ i }) => `${f}:${i + 1}`),
    );
    expect(soltos).toEqual([]);
  });

  it("a Landing rola para ids que existem", () => {
    const landing = ler("src", "pages", "public", "Landing.tsx");
    const ids = [...landing.matchAll(/<Ancora\s[^>]*?para="([^"]+)"/g)].map((m) => m[1]);
    expect(ids.length).toBeGreaterThan(5);
    for (const id of new Set(ids)) expect(landing, id).toMatch(new RegExp(`\\bid="${id}"`));
  });

  it("os cartões da Visão Geral que rolam até uma seção apontam para um id que existe", () => {
    const tela = ler("src", "pages", "superadmin", "SuperAdminDashboard.tsx");
    const ids = [...tela.matchAll(/para=(?:\{[^}]*?)?"#([\w-]+)"/g)].map((m) => m[1]);
    expect(ids.length).toBeGreaterThan(0);
    for (const id of new Set(ids)) expect(tela, id).toMatch(new RegExp(`\\bid="${id}"`));
  });

  it("a Próxima Ação e o cartão do evento rolam até um bloco que existe", () => {
    const proxima = ler("src", "lib", "proximaAcao.ts");
    const dashboard = ler("src", "pages", "app", "AlunoDashboard.tsx");
    const ancoras = [...proxima.matchAll(/ancora:\s*"([\w-]+)"/g)].map((m) => m[1]);
    expect(ancoras.length).toBeGreaterThan(0);
    for (const a of ancoras) expect(dashboard, a).toMatch(new RegExp(`\\bid="${a}"`));
    const treinos = ler("src", "pages", "app", "AlunoTreinos.tsx");
    expect(treinos).toMatch(/id=\{CONVERSA_COM_O_MENTOR\}/);
    expect(treinos).toMatch(/id=\{CONVERSA_COM_A_ACADEMIA\}/);
  });
});
