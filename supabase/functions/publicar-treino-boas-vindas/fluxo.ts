/**
 * O treino sugerido do aluno novo (aprovado pelo Jean em 08/12/2026, sem
 * mudança): montado por regra a partir do Mapa ARKE, sem IA. A lista, as
 * faixas, a divisão e as trocas são fixas; nada sai delas.
 *
 * Fontes: ACSM, "Progression Models in Resistance Training for Healthy
 * Adults" (2009); ACSM, Position Stand de treino resistido (2026); OMS,
 * Diretrizes sobre atividade física (2020).
 *
 * Sem Deno e sem Supabase: o teste do app (`src/lib/treinoSugerido.test.ts`)
 * exercita este arquivo.
 */

export const TITULO_TREINO_SUGERIDO = "Treino sugerido — Adaptação";

export type Regiao = "joelho" | "quadril" | "lombar" | "tornozelo" | "ombro" | "punho" | "pescoco";

type Exercicio = { nome: string; carrega: Regiao[]; alternativa?: { nome: string; carrega: Regiao[] } };

const E = {
  legPress: { nome: "Leg press 45°", carrega: ["joelho", "quadril"], alternativa: { nome: "Agachamento no banco (sentar e levantar)", carrega: ["joelho", "quadril"] } },
  extensora: { nome: "Cadeira extensora", carrega: ["joelho"], alternativa: { nome: "Agachamento isométrico na parede", carrega: ["joelho"] } },
  flexora: { nome: "Mesa flexora", carrega: ["joelho"], alternativa: { nome: "Ponte de glúteo", carrega: ["quadril", "lombar"] } },
  ponte: { nome: "Ponte de glúteo", carrega: ["quadril", "lombar"], alternativa: { nome: "Abdução de quadril na máquina", carrega: ["quadril"] } },
  abducao: { nome: "Abdução de quadril na máquina", carrega: ["quadril"], alternativa: { nome: "Abdução de quadril deitado de lado", carrega: ["quadril"] } },
  panturrilha: { nome: "Panturrilha sentado", carrega: ["tornozelo"], alternativa: { nome: "Panturrilha em pé com apoio", carrega: ["tornozelo"] } },
  supino: { nome: "Supino na máquina", carrega: ["ombro", "punho"], alternativa: { nome: "Flexão de braço com apoio elevado", carrega: ["ombro", "punho"] } },
  desenvolvimento: { nome: "Desenvolvimento na máquina", carrega: ["ombro", "pescoco"], alternativa: { nome: "Elevação lateral com halteres", carrega: ["ombro"] } },
  triceps: { nome: "Tríceps corda no pulley", carrega: ["punho", "ombro"], alternativa: { nome: "Tríceps no banco (pés apoiados)", carrega: ["punho", "ombro"] } },
  puxada: { nome: "Puxada frontal (pulley)", carrega: ["ombro"], alternativa: { nome: "Puxada com elástico", carrega: ["ombro"] } },
  remada: { nome: "Remada na máquina", carrega: ["lombar", "punho"], alternativa: { nome: "Remada com elástico", carrega: ["punho"] } },
  rosca: { nome: "Rosca alternada com halteres", carrega: ["punho"], alternativa: { nome: "Rosca no cabo", carrega: ["punho"] } },
  prancha: { nome: "Prancha com os joelhos apoiados", carrega: ["ombro", "lombar"], alternativa: { nome: "Dead bug", carrega: ["lombar"] } },
  deadBug: { nome: "Dead bug", carrega: ["lombar"], alternativa: { nome: "Abdominal supra", carrega: ["pescoco"] } },
  birdDog: { nome: "Bird dog (quatro apoios)", carrega: ["punho"], alternativa: { nome: "Dead bug", carrega: ["lombar"] } },
} satisfies Record<string, Exercicio>;

const ESTEIRA: Exercicio = { nome: "Esteira caminhando", carrega: ["joelho", "tornozelo"], alternativa: { nome: "Bicicleta ergométrica", carrega: ["joelho"] } };
const ELIPTICO = "Elíptico";
export const MOBILIDADE = "Mobilidade de quadril e coluna";

/** A ordem de prioridade de cada treino; entram os primeiros que couberem. */
const CORPO_A = [E.legPress, E.supino, E.puxada, E.ponte, E.desenvolvimento, E.prancha, E.panturrilha];
const CORPO_B = [E.extensora, E.remada, E.flexora, E.supino, E.abducao, E.deadBug, E.rosca];
const SUPERIOR = [E.supino, E.puxada, E.desenvolvimento, E.remada, E.triceps, E.rosca, E.birdDog];
const INFERIOR = [E.legPress, E.flexora, E.ponte, E.extensora, E.abducao, E.panturrilha, E.deadBug];

/** Pergunta 24, na ordem das opções ("Outro lugar" não tem região). */
const REGIAO_DA_OPCAO_24: (Regiao | null)[] = ["pescoco", "ombro", "lombar", "quadril", "joelho", "tornozelo", "punho", null];
const NOME_REGIAO: Record<Regiao, string> = {
  joelho: "joelho", quadril: "quadril", lombar: "costas ou lombar", tornozelo: "tornozelo ou pé",
  ombro: "ombros", punho: "punho ou cotovelo", pescoco: "pescoço",
};

export type ItemSugerido = {
  nome: string;
  divisao: "A" | "B" | "C";
  series: number;
  repeticoes: string;
  descanso_seg: number;
  observacoes: string | null;
};

export type Sugestao =
  | { tipo: "orientacao" }
  | { tipo: "treino"; itens: ItemSugerido[]; linhas: string[] };

type Respostas = Record<string, number[] | string>;

function marcadas(r: Respostas, n: number): number[] {
  const v = r[String(n)];
  return Array.isArray(v) ? v : [];
}

// ── O banco de fichas (08/12/2026) ──────────────────────────────────────────
// A mesma regra serve às três fases da jornada de treino e aos perfis do Mapa:
// o Método ARKE (as fases) com a leitura por perfil (a visão do Pierre), em
// conteúdo nosso. Começa pequeno e cresce: cada fase e cada perfil é uma linha.

export type FaseTreino = "adaptacao" | "base" | "evolucao";
export type PerfilTreino = "cuidado_especial" | "recomeco" | "rotina_intensa" | "equilibrio" | "vitalidade" | "alta_performance";

export const NOME_FASE: Record<FaseTreino, string> = { adaptacao: "Adaptação", base: "Base", evolucao: "Evolução" };

/** Séries, repetições, descanso e a orientação de cada fase (ACSM 2009/2026). */
const FASES: Record<FaseTreino, { series: number; repeticoes: string; descanso: number; obs: string }> = {
  adaptacao: { series: 2, repeticoes: "12 a 15", descanso: 75, obs: "A partir da 3ª semana, faça 3 séries. Pare com 3 a 4 repetições sobrando." },
  base: { series: 3, repeticoes: "10 a 12", descanso: 90, obs: "Pare com 2 a 3 repetições sobrando. Subiu as repetições com folga, aumente a carga." },
  evolucao: { series: 4, repeticoes: "8 a 10", descanso: 120, obs: "Pare com 1 a 2 repetições sobrando. Anote a carga e tente superar na semana seguinte." },
};

/**
 * O que cada perfil muda na ficha. Recomeço e Cuidado Especial não passam da
 * Base sem o professor decidir; Rotina Intensa ganha treino mais curto e
 * descanso menor; Alta Performance, um exercício a mais; Vitalidade, o
 * equilíbrio e a repetição mais alta.
 */
const PERFIS_TREINO: Record<PerfilTreino, { exercicios: number; descanso: number; teto: FaseTreino | null; linha: string | null }> = {
  cuidado_especial: { exercicios: -1, descanso: 15, teto: "adaptacao", linha: "Progressão lenta: confira com o professor a cada semana." },
  recomeco: { exercicios: 0, descanso: 0, teto: "base", linha: "A constância vale mais que a carga nesta fase." },
  rotina_intensa: { exercicios: -1, descanso: -15, teto: null, linha: "Treino curto e completo: dá para fazer nos dias corridos." },
  equilibrio: { exercicios: 0, descanso: 0, teto: null, linha: null },
  vitalidade: { exercicios: 0, descanso: 0, teto: "base", linha: "Equilíbrio e força para o dia a dia vêm antes da carga." },
  alta_performance: { exercicios: 1, descanso: 0, teto: null, linha: null },
};

const ORDEM_FASES: FaseTreino[] = ["adaptacao", "base", "evolucao"];

/** A fase pelo tempo de treino: até 4 semanas Adaptação, até 12 Base, depois Evolução. */
export function faseDasSemanas(semanas: number): FaseTreino {
  return semanas < 4 ? "adaptacao" : semanas < 12 ? "base" : "evolucao";
}

/** A fase que vale, com o teto do perfil. */
export function faseComTeto(fase: FaseTreino, perfil: PerfilTreino | null): FaseTreino {
  const teto = perfil ? PERFIS_TREINO[perfil].teto : null;
  if (!teto) return fase;
  return ORDEM_FASES.indexOf(fase) > ORDEM_FASES.indexOf(teto) ? teto : fase;
}

function forca(nome: string, divisao: ItemSugerido["divisao"], fase: FaseTreino, perfil: PerfilTreino | null): ItemSugerido {
  const f = FASES[fase];
  let repeticoes = f.repeticoes;
  if (perfil === "vitalidade" && fase !== "adaptacao") repeticoes = "10 a 12";
  const descanso = Math.max(45, f.descanso + (perfil ? PERFIS_TREINO[perfil].descanso : 0));
  return { nome, divisao, series: f.series, repeticoes, descanso_seg: descanso, observacoes: f.obs };
}

function escolher(lista: Exercicio[], quantos: number, dor: Set<Regiao>, emLocal: (nome: string) => string | null): string[] {
  const nomes: string[] = [];
  for (const e of lista) {
    if (nomes.length >= quantos) break;
    let nome: string | null = e.nome;
    if (e.carrega.some((r) => dor.has(r))) {
      nome = e.alternativa && !e.alternativa.carrega.some((r) => dor.has(r)) ? e.alternativa.nome : null;
    }
    if (nome) nome = emLocal(nome);
    if (nome && !nomes.includes(nome)) nomes.push(nome);
  }
  return nomes;
}

function aerobio(dor: Set<Regiao>): string | null {
  if (!ESTEIRA.carrega.some((r) => dor.has(r))) return ESTEIRA.nome;
  if (!ESTEIRA.alternativa!.carrega.some((r) => dor.has(r))) return ESTEIRA.alternativa!.nome;
  return dor.has("joelho") ? null : ELIPTICO;
}

// ── Onde treina (10/12/2026) ────────────────────────────────────────────────
// A pergunta 41 do Mapa diz o local; a 42, os acessórios de casa. A ficha é a
// mesma regra, e cada exercício de máquina troca pelo equivalente do local,
// tirado do acervo que o Jean aprovou em 10/12. Com mais de um local, vale o
// mais equipado; sem a pergunta (Mapas antigos), a academia, como antes.

export type LocalTreino = "academia" | "box" | "studio" | "casa_acessorios" | "casa_corpo";

/** A pergunta 41, na ordem das opções. */
const LOCAL_DA_OPCAO_41: LocalTreino[] = ["academia", "casa_corpo", "casa_acessorios", "studio", "box"];
const MAIS_EQUIPADO: LocalTreino[] = ["academia", "box", "studio", "casa_acessorios", "casa_corpo"];

/** O que serve em qualquer lugar, só com o corpo: não troca. */
const SO_COM_O_CORPO = new Set<string>([
  "Agachamento no banco (sentar e levantar)", "Agachamento isométrico na parede", "Ponte de glúteo",
  "Abdução de quadril deitado de lado", "Panturrilha em pé com apoio", "Flexão de braço com apoio elevado",
  "Tríceps no banco (pés apoiados)", "Prancha com os joelhos apoiados", "Dead bug", "Abdominal supra",
  "Bird dog (quatro apoios)", MOBILIDADE,
]);

const CASA_CORPO: Record<string, string | null> = {
  "Leg press 45°": "Agachamento no banco (sentar e levantar)",
  "Cadeira extensora": "Agachamento isométrico na parede",
  "Mesa flexora": "Levantamento terra unilateral sem peso",
  "Abdução de quadril na máquina": "Abdução de quadril deitado de lado",
  "Panturrilha sentado": "Panturrilha em pé com apoio",
  "Supino na máquina": "Flexão de braço com apoio elevado",
  "Desenvolvimento na máquina": "Super-homem W para Y",
  "Elevação lateral com halteres": "Deslizamento escapular na parede",
  "Tríceps corda no pulley": "Tríceps no banco (pés apoiados)",
  "Puxada frontal (pulley)": "Remada invertida entre cadeiras",
  "Puxada com elástico": "Super-homem W para Y",
  "Remada na máquina": "Super-homem",
  // A remada com elástico é a troca de quem tem dor na lombar: não vira exercício de lombar.
  "Remada com elástico": "Deslizamento escapular na parede",
  // Sem peso não há rosca: o exercício sai da ficha.
  "Rosca alternada com halteres": null,
  "Rosca no cabo": null,
  "Esteira caminhando": "Marcha estacionária",
  "Bicicleta ergométrica": "Marcha sentado na cadeira",
  "Elíptico": "Marcha sentado na cadeira",
};

/** Com elástico (ou miniband), por cima da casa só com o corpo. */
const CASA_ELASTICO: Record<string, string | null> = {
  "Leg press 45°": "Agachamento com elástico",
  "Mesa flexora": "Stiff com elástico",
  "Supino na máquina": "Supino em pé com elástico",
  "Desenvolvimento na máquina": "Desenvolvimento com elástico",
  "Tríceps corda no pulley": "Tríceps coice com elástico",
  "Puxada frontal (pulley)": "Puxada com elástico",
  "Puxada com elástico": "Puxada com elástico",
  "Remada na máquina": "Remada sentado com elástico",
  "Remada com elástico": "Remada com elástico",
  "Rosca alternada com halteres": "Rosca com elástico",
  "Rosca no cabo": "Rosca com elástico",
};
const CASA_MINIBAND: Record<string, string | null> = {
  "Abdução de quadril na máquina": "Abdução em pé com miniband",
  "Ponte de glúteo": "Ponte de glúteo com miniband",
};

const STUDIO: Record<string, string | null> = {
  "Leg press 45°": "Agachamento goblet com halter",
  "Cadeira extensora": "Subida no banco com halteres",
  "Mesa flexora": "Levantamento terra romeno com halteres",
  "Abdução de quadril na máquina": "Caminhada lateral com miniband",
  "Panturrilha sentado": "Panturrilha em pé com halteres",
  "Supino na máquina": "Supino com halteres",
  "Desenvolvimento na máquina": "Desenvolvimento alternado com halteres",
  "Tríceps corda no pulley": "Tríceps francês sentado",
  "Puxada frontal (pulley)": "Remada no TRX",
  "Puxada com elástico": "Remada no TRX",
  "Remada na máquina": "Remada curvada com halteres",
  "Remada com elástico": "Remada no TRX",
  "Rosca alternada com halteres": "Rosca alternada com halteres",
  "Rosca no cabo": "Rosca alternada com halteres",
  "Elevação lateral com halteres": "Elevação lateral com halteres",
  "Esteira caminhando": "Marcha estacionária",
  "Bicicleta ergométrica": "Marcha sentado na cadeira",
  "Elíptico": "Marcha sentado na cadeira",
};

const BOX: Record<string, string | null> = {
  ...STUDIO,
  "Leg press 45°": "Agachamento goblet com kettlebell",
  "Cadeira extensora": "Subida no caixote",
  "Mesa flexora": "Levantamento terra com kettlebell",
  "Abdução de quadril na máquina": "Abdução de quadril deitado de lado",
  "Panturrilha sentado": "Panturrilha em pé com apoio",
  "Supino na máquina": "Supino reto com barra",
  "Desenvolvimento na máquina": "Desenvolvimento com barra",
  "Tríceps corda no pulley": "Tríceps no banco (pés apoiados)",
  "Puxada frontal (pulley)": "Remada invertida nas argolas",
  "Puxada com elástico": "Remada invertida nas argolas",
  "Remada na máquina": "Remada curvada com barra",
  "Remada com elástico": "Remada no TRX",
};

/** O local que vale e as trocas dele, pelas perguntas 41 e 42. */
export function localDoMapa(r: Respostas): { local: LocalTreino; trocas: Record<string, string | null> } {
  const marcados = marcadas(r, 41).map((o) => LOCAL_DA_OPCAO_41[o]).filter(Boolean);
  const local = MAIS_EQUIPADO.find((l) => marcados.includes(l)) ?? "academia";
  if (local === "academia") return { local, trocas: {} };
  if (local === "box") return { local, trocas: BOX };
  if (local === "studio") return { local, trocas: STUDIO };
  if (local === "casa_corpo") return { local, trocas: CASA_CORPO };
  // Casa com acessórios: sem a 42 (o Mapa Essencial), conta o elástico, o mais comum.
  const acessorios = marcadas(r, 42);
  const elastico = acessorios.length === 0 || acessorios.includes(0);
  return {
    local,
    trocas: { ...CASA_CORPO, ...(elastico ? CASA_ELASTICO : {}), ...(acessorios.includes(1) ? CASA_MINIBAND : {}) },
  };
}

/** O nome no local, ou nulo quando o exercício não tem como ser feito lá. */
function noLocal(nome: string, local: LocalTreino, trocas: Record<string, string | null>): string | null {
  if (local === "academia") return nome;
  if (nome in trocas) return trocas[nome];
  return SO_COM_O_CORPO.has(nome) ? nome : null;
}

/** Monta a sugestão a partir das respostas do Mapa (os índices das opções). */
export function sugerirTreino(
  r: Respostas,
  opcoes: { fase?: FaseTreino; perfil?: PerfilTreino | null } = {},
): Sugestao {
  const perfil = opcoes.perfil ?? null;
  const fase = faseComTeto(opcoes.fase ?? "adaptacao", perfil);
  const condicoes = marcadas(r, 25);
  const dorNivel = marcadas(r, 23)[0] ?? 0;
  // Coração (2), gestação ou pós-parto (5), cirurgia recente (6), dor forte e
  // "preciso de orientação" para um movimento: o treino não sai sozinho.
  if ([2, 5, 6].some((c) => condicoes.includes(c)) || dorNivel === 3 || marcadas(r, 27)[0] === 2) {
    return { tipo: "orientacao" };
  }

  const dor = new Set<Regiao>();
  if (dorNivel > 0) {
    for (const o of marcadas(r, 24)) {
      const regiao = REGIAO_DA_OPCAO_24[o];
      if (regiao) dor.add(regiao);
    }
  }

  const dias = marcadas(r, 12)[0] ?? 0; // 0: 1 a 2; 1: 3; 2: 4; 3: 5 ou mais
  const tempo = marcadas(r, 13)[0] ?? 1; // sem a pergunta (Essencial): 30 a 45 min
  const quantos = Math.min(7, Math.max(3, ([4, 5, 6, 7][tempo] ?? 5) + (perfil ? PERFIS_TREINO[perfil].exercicios : 0)));

  // Na Evolução, quem treina 4 ou mais dias divide em três: superior, inferior e o corpo todo.
  const divisoes: [ItemSugerido["divisao"], Exercicio[]][] =
    dias === 0 ? [["A", CORPO_A]]
    : dias === 1 ? [["A", CORPO_A], ["B", CORPO_B]]
    : fase === "evolucao" ? [["A", SUPERIOR], ["B", INFERIOR], ["C", CORPO_B]]
    : [["A", SUPERIOR], ["B", INFERIOR]];

  const { local, trocas } = localDoMapa(r);
  const emLocal = (nome: string) => noLocal(nome, local, trocas);
  const aero = aerobio(dor);
  const cardio = aero ? emLocal(aero) : null;
  const itens: ItemSugerido[] = [];
  for (const [div, lista] of divisoes) {
    itens.push({ nome: MOBILIDADE, divisao: div, series: 1, repeticoes: "5 min", descanso_seg: 0, observacoes: "Aquecimento: 5 min de cardio leve e mobilidade." });
    for (const nome of escolher(lista, quantos, dor, emLocal)) itens.push(forca(nome, div, fase, perfil));
    if (cardio) itens.push({ nome: cardio, divisao: div, series: 1, repeticoes: "10 a 20 min", descanso_seg: 0, observacoes: "Em ritmo de conversa." });
  }
  if (dias === 3 && fase !== "evolucao") {
    itens.push({ nome: MOBILIDADE, divisao: "C", series: 1, repeticoes: "10 min", descanso_seg: 0, observacoes: null });
    if (cardio) itens.push({ nome: cardio, divisao: "C", series: 1, repeticoes: "20 a 30 min", descanso_seg: 0, observacoes: "Em ritmo de conversa." });
  }

  const linhas: string[] = [];
  if (dias === 1) linhas.push("Alterne A, B e A nesta semana, e B, A e B na próxima.");
  if (dias >= 2 && fase === "evolucao") linhas.push("Faça A, B e C em sequência, recomeçando do A.");
  else if (dias >= 2) linhas.push("Faça A e B duas vezes na semana cada um." + (dias === 3 ? " O C é o dia de aeróbio e mobilidade." : ""));
  const linhaPerfil = perfil ? PERFIS_TREINO[perfil].linha : null;
  if (linhaPerfil) linhas.push(linhaPerfil);
  if (dorNivel > 0) {
    const onde = [...dor].map((d) => NOME_REGIAO[d]).join(", ");
    linhas.push(`Você relatou dor${onde ? ` em ${onde}` : ""}: fale com o seu mentor antes de aumentar a carga.`);
  }
  if ([0, 1, 4].some((c) => condicoes.includes(c)) || marcadas(r, 26)[0] === 1) {
    linhas.push("Mantenha um ritmo em que você consiga conversar e avise o professor.");
  }
  // O treino não tem campo de nota: as linhas vão no aquecimento de cada dia,
  // o primeiro item que o aluno lê.
  if (linhas.length) {
    for (const i of itens) if (i.nome === MOBILIDADE && i.observacoes) i.observacoes += " " + linhas.join(" ");
  }
  return { tipo: "treino", itens, linhas };
}

/** Os nomes que o acervo global precisa ter para qualquer sugestão sair. */
export function nomesDoAcervo(): string[] {
  const todos = new Set<string>([MOBILIDADE, ESTEIRA.nome, ESTEIRA.alternativa!.nome, ELIPTICO]);
  for (const e of Object.values(E) as Exercicio[]) {
    todos.add(e.nome);
    if (e.alternativa) todos.add(e.alternativa.nome);
  }
  for (const t of [CASA_CORPO, CASA_ELASTICO, CASA_MINIBAND, STUDIO, BOX]) {
    for (const n of Object.values(t)) if (n) todos.add(n);
  }
  return [...todos];
}
