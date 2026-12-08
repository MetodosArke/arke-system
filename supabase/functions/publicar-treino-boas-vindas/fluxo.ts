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

const OBS_SERIES = "A partir da 3ª semana, faça 3 séries. Pare com 3 a 4 repetições sobrando.";

function forca(nome: string, divisao: ItemSugerido["divisao"]): ItemSugerido {
  return { nome, divisao, series: 2, repeticoes: "12 a 15", descanso_seg: 75, observacoes: OBS_SERIES };
}

function escolher(lista: Exercicio[], quantos: number, dor: Set<Regiao>): string[] {
  const nomes: string[] = [];
  for (const e of lista) {
    if (nomes.length >= quantos) break;
    let nome: string | null = e.nome;
    if (e.carrega.some((r) => dor.has(r))) {
      nome = e.alternativa && !e.alternativa.carrega.some((r) => dor.has(r)) ? e.alternativa.nome : null;
    }
    if (nome && !nomes.includes(nome)) nomes.push(nome);
  }
  return nomes;
}

function aerobio(dor: Set<Regiao>): string | null {
  if (!ESTEIRA.carrega.some((r) => dor.has(r))) return ESTEIRA.nome;
  if (!ESTEIRA.alternativa!.carrega.some((r) => dor.has(r))) return ESTEIRA.alternativa!.nome;
  return dor.has("joelho") ? null : ELIPTICO;
}

/** Monta a sugestão a partir das respostas do Mapa (os índices das opções). */
export function sugerirTreino(r: Respostas): Sugestao {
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
  const quantos = [4, 5, 6, 7][tempo] ?? 5;

  const divisoes: [ItemSugerido["divisao"], Exercicio[]][] =
    dias === 0 ? [["A", CORPO_A]] : dias === 1 ? [["A", CORPO_A], ["B", CORPO_B]] : [["A", SUPERIOR], ["B", INFERIOR]];

  const cardio = aerobio(dor);
  const itens: ItemSugerido[] = [];
  for (const [div, lista] of divisoes) {
    itens.push({ nome: MOBILIDADE, divisao: div, series: 1, repeticoes: "5 min", descanso_seg: 0, observacoes: "Aquecimento: 5 min de cardio leve e mobilidade." });
    for (const nome of escolher(lista, quantos, dor)) itens.push(forca(nome, div));
    if (cardio) itens.push({ nome: cardio, divisao: div, series: 1, repeticoes: "10 a 20 min", descanso_seg: 0, observacoes: "Em ritmo de conversa." });
  }
  if (dias === 3) {
    itens.push({ nome: MOBILIDADE, divisao: "C", series: 1, repeticoes: "10 min", descanso_seg: 0, observacoes: null });
    if (cardio) itens.push({ nome: cardio, divisao: "C", series: 1, repeticoes: "20 a 30 min", descanso_seg: 0, observacoes: "Em ritmo de conversa." });
  }

  const linhas: string[] = [];
  if (dias === 1) linhas.push("Alterne A, B e A nesta semana, e B, A e B na próxima.");
  if (dias >= 2) linhas.push("Faça A e B duas vezes na semana cada um." + (dias === 3 ? " O C é o dia de aeróbio e mobilidade." : ""));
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
  return [...todos];
}
