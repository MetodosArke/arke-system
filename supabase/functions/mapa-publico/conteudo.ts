/**
 * O conteúdo do Mapa ARKE (especificação de 25/11/2026): as 40 perguntas
 * aprovadas pelo Jean, mais a 41 (onde treina) e a 42 (os acessórios de
 * casa), de 10/12/2026. A tela segue a ordem da lista, não o número. As
 * opções, a versão em que cada uma entra (E, P ou C), a marca de saúde e os
 * pesos da versão "1".
 *
 * As respostas são os índices das opções, na ordem em que a pessoa marcou
 * (a primeira escolha da pergunta 4 dá o caminho); a 32 é texto livre.
 *
 * ESPELHO: `supabase/functions/mapa-publico/conteudo.ts` tem este mesmo
 * arquivo, byte a byte (`src/lib/mapa/espelho.test.ts` confere). Mudou aqui,
 * copia lá. Por isso este arquivo não importa nada.
 */

export const VERSAO_MAPA = "1";

export type Tamanho = "essencial" | "padrao" | "completo";
export type VersaoPergunta = "E" | "P" | "C";

export const PILARES = ["sono", "energia", "dor", "mente", "alimentacao", "movimento", "trabalho", "vinculos"] as const;
export type Pilar = (typeof PILARES)[number];

export const ROTULO_PILAR: Record<Pilar, string> = {
  sono: "Sono e recuperação",
  energia: "Energia e disposição",
  dor: "Corpo sem dor",
  mente: "Mente e estresse",
  alimentacao: "Alimentação e hidratação",
  movimento: "Movimento e condicionamento",
  trabalho: "Trabalho e rotina",
  vinculos: "Vínculos e propósito",
};

/**
 * Os pesos. `opcao`: os pontos de cada opção (resposta única), para cada pilar
 * listado. `marca`: pontos por marca, com teto, sem contar as opções em
 * `ignora`. `alguma`: pontos fixos se alguma das `opcoes` foi marcada.
 * `contagem`: pontos pelo número de marcas (o último vale para mais).
 */
export type Peso =
  | { tipo: "opcao"; pilares: Pilar[]; pontos: number[] }
  | { tipo: "marca"; pilar: Pilar; cada: number; maximo: number; ignora?: number[] }
  | { tipo: "alguma"; pilar: Pilar; pontos: number; opcoes: number[] }
  | { tipo: "contagem"; pilar: Pilar; pontos: number[]; ignora?: number[] };

export type Pergunta = {
  n: number;
  bloco: string;
  texto: string;
  opcoes: string[];
  /** Marca quantas quiser (ou até `maximo`). */
  multipla?: boolean;
  maximo?: number;
  /** Texto livre, opcional. */
  livre?: boolean;
  versao: VersaoPergunta;
  /** Resposta de saúde: só em `mapa_respostas`, e a recepção não vê. */
  saude: boolean;
  pesos: Peso[];
};

const B1 = "Você";
const B2 = "O que você busca";
const B3 = "Rotina e trabalho";
const B4 = "Sono, energia e cabeça";
const B5 = "Corpo e saúde";
const B6 = "Alimentação";
const B7 = "Movimento";
const B8 = "Você além do treino";

export const PERGUNTAS: readonly Pergunta[] = [
  { n: 1, bloco: B1, versao: "E", saude: false, texto: "Qual é a sua faixa de idade?", opcoes: ["Até 17", "18 a 25", "26 a 35", "36 a 45", "46 a 59", "60 ou mais"], pesos: [] },
  { n: 2, bloco: B1, versao: "C", saude: false, texto: "Com quem você mora?", opcoes: ["Sozinho(a)", "Com companheiro(a)", "Com filhos", "Com pais ou família", "Divido com amigos"], pesos: [{ tipo: "opcao", pilares: ["vinculos"], pontos: [2, 0, 0, 1, 1] }] },
  { n: 3, bloco: B1, versao: "C", saude: false, texto: "Alguém depende do seu tempo no dia a dia (filhos, pais, outros)?", opcoes: ["Não", "1 pessoa", "2 pessoas", "3 ou mais"], pesos: [{ tipo: "opcao", pilares: ["trabalho"], pontos: [0, 1, 2, 3] }] },
  { n: 4, bloco: B2, versao: "E", saude: false, multipla: true, maximo: 2, texto: "O que mais te trouxe até aqui agora? Escolha até 2.", opcoes: ["Emagrecer com saúde", "Ganhar força e músculo", "Ter mais disposição", "Aliviar dores", "Cuidar da cabeça e do estresse", "Melhorar num esporte", "Indicação médica", "Manter a saúde com a idade"], pesos: [] },
  { n: 5, bloco: B2, versao: "C", saude: false, texto: "Quanto isso é prioridade na sua vida hoje?", opcoes: ["Quero começar com calma", "É importante", "É prioridade máxima"], pesos: [] },
  { n: 6, bloco: B2, versao: "C", saude: false, texto: "Daqui a 90 dias, qual sinal você quer notar primeiro?", opcoes: ["A roupa servindo melhor", "Dormir melhor", "Menos dor", "Mais fôlego", "Mais força", "Mais ânimo no dia", "Um exame melhor", "Render mais no meu esporte"], pesos: [] },
  { n: 7, bloco: B2, versao: "C", saude: false, texto: "Você já começou a treinar e parou antes?", opcoes: ["Nunca treinei", "Parei uma vez", "Parei várias vezes", "Treino há mais de 6 meses sem parar"], pesos: [{ tipo: "opcao", pilares: ["movimento"], pontos: [3, 2, 3, 0] }] },
  { n: 8, bloco: B2, versao: "C", saude: false, texto: "Quando parou, o que pesou mais?", opcoes: ["Falta de tempo", "Não vi resultado", "Dor ou lesão", "Me senti sozinho(a) ou deslocado(a)", "Custo", "Mudança de rotina", "Não se aplica"], pesos: [] },
  { n: 9, bloco: B3, versao: "E", saude: false, texto: "Quantas horas por dia você trabalha ou estuda?", opcoes: ["Até 6", "6 a 8", "8 a 10", "10 a 12", "Mais de 12"], pesos: [{ tipo: "opcao", pilares: ["trabalho"], pontos: [0, 1, 2, 3, 4] }] },
  { n: 10, bloco: B3, versao: "P", saude: false, multipla: true, texto: "Como o seu trabalho pesa no corpo? Escolha quantas quiser.", opcoes: ["Muito tempo sentado(a)", "Muito tempo em pé", "Esforço físico", "Dirijo muito", "Muita tela", "Muita cobrança mental"], pesos: [{ tipo: "marca", pilar: "trabalho", cada: 1, maximo: 3 }, { tipo: "alguma", pilar: "dor", pontos: 1, opcoes: [0, 1, 2] }] },
  { n: 11, bloco: B3, versao: "C", saude: true, texto: "O trabalho te deixa com dor ou tensão no fim do dia?", opcoes: ["Nunca", "Às vezes", "Quase sempre"], pesos: [{ tipo: "opcao", pilares: ["dor", "trabalho"], pontos: [0, 2, 4] }] },
  { n: 12, bloco: B3, versao: "E", saude: false, texto: "Quantos dias por semana você consegue treinar de verdade?", opcoes: ["1 a 2", "3", "4", "5 ou mais"], pesos: [{ tipo: "opcao", pilares: ["movimento"], pontos: [2, 1, 0, 0] }] },
  { n: 13, bloco: B3, versao: "P", saude: false, texto: "Quanto tempo cabe em cada treino?", opcoes: ["Até 30 min", "30 a 45 min", "45 a 60 min", "Mais de 60 min"], pesos: [{ tipo: "opcao", pilares: ["movimento"], pontos: [2, 1, 0, 0] }] },
  { n: 41, bloco: B3, versao: "E", saude: false, multipla: true, texto: "Onde você vai treinar? Escolha quantos quiser.", opcoes: ["Na academia", "Em casa, só com o corpo", "Em casa, com acessórios", "Em studio", "Em box de crossfit"], pesos: [] },
  { n: 42, bloco: B3, versao: "P", saude: false, multipla: true, texto: "Que acessórios você tem em casa? Escolha quantos quiser.", opcoes: ["Elástico", "Miniband", "Garrafa de água", "Step", "Bola suíça", "Medicine ball", "TRX", "Rolo de liberação"], pesos: [] },
  { n: 14, bloco: B3, versao: "C", saude: false, texto: "Em que horário você costuma conseguir treinar?", opcoes: ["Manhã cedo", "Manhã", "Almoço", "Tarde", "Noite", "Varia"], pesos: [] },
  { n: 15, bloco: B4, versao: "E", saude: false, texto: "Como você acorda na maioria dos dias?", opcoes: ["Descansado(a)", "Ok", "Cansado(a)", "Exausto(a)"], pesos: [{ tipo: "opcao", pilares: ["sono", "energia"], pontos: [0, 1, 3, 4] }] },
  { n: 16, bloco: B4, versao: "P", saude: true, texto: "Você tem dificuldade para dormir, ou sono durante o dia?", opcoes: ["Nunca", "Às vezes", "Com frequência", "Quase todo dia"], pesos: [{ tipo: "opcao", pilares: ["sono"], pontos: [0, 1, 3, 4] }] },
  { n: 17, bloco: B4, versao: "C", saude: false, texto: "Quantas horas você dorme por noite?", opcoes: ["Menos de 5", "5 a 6", "6 a 7", "7 a 8", "Mais de 8"], pesos: [{ tipo: "opcao", pilares: ["sono"], pontos: [4, 3, 1, 0, 1] }] },
  { n: 18, bloco: B4, versao: "E", saude: false, texto: "Como anda a sua energia para o dia a dia?", opcoes: ["Sobra", "Dá conta", "Falta no fim do dia", "Falta o dia todo"], pesos: [{ tipo: "opcao", pilares: ["energia"], pontos: [0, 1, 2, 4] }] },
  { n: 19, bloco: B4, versao: "P", saude: true, texto: "Com que frequência você se sente estressado(a) ou ansioso(a)?", opcoes: ["Raramente", "Às vezes", "Com frequência", "Quase sempre"], pesos: [{ tipo: "opcao", pilares: ["mente"], pontos: [0, 1, 3, 4] }] },
  { n: 20, bloco: B4, versao: "C", saude: true, texto: "Como esteve o seu humor nas últimas semanas?", opcoes: ["Bem", "Oscilando", "Pra baixo", "Muito pra baixo"], pesos: [{ tipo: "opcao", pilares: ["mente", "vinculos"], pontos: [0, 1, 3, 4] }] },
  { n: 21, bloco: B4, versao: "C", saude: true, multipla: true, texto: "Algo marcou os seus últimos dois anos? Escolha quantas quiser.", opcoes: ["Perda de alguém", "Separação", "Mudança de emprego ou cidade", "Problema de saúde", "Chegada de filho(a)", "Nada marcante"], pesos: [{ tipo: "marca", pilar: "mente", cada: 2, maximo: 4, ignora: [5] }] },
  { n: 22, bloco: B4, versao: "C", saude: false, texto: "Que profissional você sente que mais te ajudaria agora?", opcoes: ["Nutricionista", "Professor ou personal", "Fisioterapeuta", "Psicólogo(a)", "Médico(a)", "Nenhum agora"], pesos: [] },
  { n: 23, bloco: B5, versao: "E", saude: true, texto: "Você sente alguma dor no dia a dia?", opcoes: ["Não", "Leve", "Moderada", "Forte"], pesos: [{ tipo: "opcao", pilares: ["dor"], pontos: [0, 1, 3, 4] }] },
  { n: 24, bloco: B5, versao: "P", saude: true, multipla: true, texto: "Onde? Escolha quantas quiser.", opcoes: ["Pescoço", "Ombros", "Costas ou lombar", "Quadril", "Joelho", "Tornozelo ou pé", "Punho ou cotovelo", "Outro lugar"], pesos: [{ tipo: "marca", pilar: "dor", cada: 1, maximo: 4 }] },
  { n: 25, bloco: B5, versao: "C", saude: true, multipla: true, texto: "Você tem alguma condição de saúde que pede cuidado no treino? Escolha quantas quiser.", opcoes: ["Pressão alta", "Diabetes", "Coração", "Doença autoimune", "Respiratória", "Gestação ou pós-parto", "Cirurgia recente", "Nenhuma"], pesos: [{ tipo: "alguma", pilar: "dor", pontos: 2, opcoes: [0, 1, 2, 3, 4, 5, 6] }] },
  { n: 26, bloco: B5, versao: "C", saude: true, texto: "Você usa algum remédio contínuo?", opcoes: ["Não", "Para pressão ou coração", "Para ansiedade, humor ou sono", "Para emagrecer (inclui caneta)", "Outro"], pesos: [{ tipo: "alguma", pilar: "mente", pontos: 3, opcoes: [2] }] },
  { n: 27, bloco: B5, versao: "C", saude: true, texto: "Algum movimento você não consegue ou evita fazer?", opcoes: ["Não", "Sim, mas consigo adaptar", "Sim, preciso de orientação"], pesos: [{ tipo: "opcao", pilares: ["dor", "movimento"], pontos: [0, 2, 4] }] },
  { n: 28, bloco: B6, versao: "E", saude: false, texto: "Como você descreveria a sua alimentação hoje?", opcoes: ["Organizada", "Razoável", "Bagunçada", "Nem penso nisso"], pesos: [{ tipo: "opcao", pilares: ["alimentacao"], pontos: [0, 1, 3, 4] }] },
  { n: 29, bloco: B6, versao: "C", saude: false, multipla: true, texto: "O que mais acontece no seu dia? Escolha quantas quiser.", opcoes: ["Pulo refeição", "Fico muito tempo sem comer", "Bebo pouca água", "Como muito à noite", "Doce todo dia", "Pedido por aplicativo com frequência", "Belisco o dia todo", "Nada disso"], pesos: [{ tipo: "marca", pilar: "alimentacao", cada: 1, maximo: 4, ignora: [7] }] },
  { n: 30, bloco: B6, versao: "C", saude: false, texto: "Quantas refeições você faz por dia?", opcoes: ["1 a 2", "3", "4 a 5", "6 ou mais"], pesos: [{ tipo: "opcao", pilares: ["alimentacao"], pontos: [3, 1, 0, 0] }] },
  { n: 31, bloco: B6, versao: "C", saude: false, multipla: true, texto: "Você já usa algum suplemento? Escolha quantos quiser.", opcoes: ["Whey", "Creatina", "Ômega 3", "Multivitamínico", "Outro", "Nenhum"], pesos: [] },
  { n: 32, bloco: B6, versao: "C", saude: false, livre: true, texto: "Tem algum alimento que você não come ou não pode comer?", opcoes: [], pesos: [] },
  { n: 33, bloco: B7, versao: "E", saude: false, texto: "Fora da academia, você se movimenta?", opcoes: ["Quase nada", "Caminho um pouco", "Faço alguma atividade", "Pratico esporte"], pesos: [{ tipo: "opcao", pilares: ["movimento"], pontos: [4, 2, 1, 0] }] },
  { n: 34, bloco: B7, versao: "C", saude: false, multipla: true, texto: "Que esporte ou atividade você gosta ou gostaria de fazer? Escolha quantos quiser.", opcoes: ["Corrida", "Bike", "Natação", "Lutas", "Futebol ou quadra", "Dança", "Trilha", "Nenhum"], pesos: [] },
  { n: 35, bloco: B7, versao: "C", saude: false, texto: "Onde você se sente melhor treinando?", opcoes: ["Musculação", "Funcional", "Aulas coletivas", "Cardio", "Ao ar livre", "Ainda não sei"], pesos: [] },
  { n: 36, bloco: B7, versao: "C", saude: false, texto: "Como você prefere treinar?", opcoes: ["Sozinho(a), no meu ritmo", "Com companhia", "Com o professor por perto", "Em grupo"], pesos: [] },
  { n: 37, bloco: B8, versao: "E", saude: false, texto: "Numa palavra, o que te move?", opcoes: ["Saúde", "Família", "Autoestima", "Desempenho", "Liberdade", "Longevidade"], pesos: [{ tipo: "opcao", pilares: ["vinculos"], pontos: [0, 0, 0, 0, 0, 0] }] },
  { n: 38, bloco: B8, versao: "C", saude: false, multipla: true, texto: "O que te faz bem fora daqui? Escolha quantas quiser.", opcoes: ["Família", "Amigos", "Música", "Leitura, filmes e séries", "Natureza", "Fé", "Cozinhar", "Viajar", "Animais", "Nada disso agora"], pesos: [{ tipo: "contagem", pilar: "vinculos", pontos: [3, 1, 0], ignora: [9] }] },
  { n: 39, bloco: B8, versao: "C", saude: false, multipla: true, texto: "Que música te anima a treinar? Escolha quantas quiser.", opcoes: ["Sertanejo", "Pop", "Rock", "Eletrônica", "Funk", "MPB", "Gospel", "Pagode ou samba", "Rap"], pesos: [] },
  { n: 40, bloco: B8, versao: "C", saude: false, multipla: true, texto: "Tem bichinho em casa?", opcoes: ["Cachorro", "Gato", "Pássaro", "Outro", "Não tenho"], pesos: [] },
];

/** O que cada tamanho contém: a Essencial está na Padrão, que está no Completo. */
export const VERSOES_DO_TAMANHO: Record<Tamanho, VersaoPergunta[]> = {
  essencial: ["E"],
  padrao: ["E", "P"],
  completo: ["E", "P", "C"],
};

export const ROTULO_TAMANHO: Record<Tamanho, string> = {
  essencial: "Essencial (11 perguntas)",
  padrao: "Padrão (17 perguntas)",
  completo: "Completo (42 perguntas)",
};

export function perguntasDoTamanho(t: Tamanho): Pergunta[] {
  return PERGUNTAS.filter((p) => VERSOES_DO_TAMANHO[t].includes(p.versao));
}

/** O número das perguntas de saúde: ficam só em `mapa_respostas`. */
export const PERGUNTAS_DE_SAUDE: readonly number[] = PERGUNTAS.filter((p) => p.saude).map((p) => p.n);

/** A faixa da pergunta 1 pela idade (o aluno não responde: sai da data de nascimento). */
export function faixaDaIdade(idade: number): number {
  if (idade < 18) return 0;
  if (idade <= 25) return 1;
  if (idade <= 35) return 2;
  if (idade <= 45) return 3;
  if (idade <= 59) return 4;
  return 5;
}

// ── Caminho e Primeira Conquista ─────────────────────────────────────────────

/** O caminho pela opção da pergunta 4. */
export const CAMINHO_DA_BUSCA: readonly string[] = [
  "Emagrecimento com saúde",
  "Força e condicionamento",
  "Bem-estar",
  "Alívio de dores",
  "Bem-estar",
  "Performance esportiva",
  "Maturidade ativa",
  "Maturidade ativa",
];

/** A opção da pergunta 6 deduzida da pergunta 4, na Essencial e na Padrão. */
export const CONQUISTA_DA_BUSCA: readonly number[] = [0, 4, 5, 2, 1, 7, 6, 3];

// ── Perfis ───────────────────────────────────────────────────────────────────

export const PERFIS = ["cuidado_especial", "recomeco", "rotina_intensa", "equilibrio", "vitalidade", "alta_performance"] as const;
export type Perfil = (typeof PERFIS)[number];

export type TextoPerfil = { nome: string; quem: string; acolher: string; evitar: string; ritmo: string };

/** Os textos aprovados em 25/11, sem promessa de resultado nem de tempo que "resolve" (revisão de 01/12/2026). */
export const TEXTO_PERFIL: Record<Perfil, TextoPerfil> = {
  recomeco: {
    nome: "Recomeço",
    quem: "Nunca treinou, ou já começou e parou várias vezes, muitas vezes por não ver resultado ou se sentir deslocado.",
    acolher: "Apresente a academia e as pessoas, combine uma meta pequena para a primeira semana e comemore quando ela vier. Esteja por perto nos primeiros treinos.",
    evitar: "Treino longo, muita informação de uma vez e comparar com os outros.",
    ritmo: "2 a 3 treinos curtos por semana; a constância vale mais que a carga.",
  },
  rotina_intensa: {
    nome: "Rotina Intensa",
    quem: "Trabalha mais de 10 horas, cuida de filhos ou pais, tem pouco tempo e chega cansado ou com tensão do trabalho.",
    acolher: "Combine com a pessoa: vamos encontrar uma rotina possível dentro do seu tempo e das suas condições. Comece pelo que alivia o dia: mobilidade, postura, energia. Ajuste o horário à rotina real.",
    evitar: "Planos que pedem mais dias do que a pessoa tem e cobrança por falta.",
    ritmo: "Treinos curtos e completos nos dias que ela tem; o foco na disposição vem antes do estético.",
  },
  cuidado_especial: {
    nome: "Cuidado Especial",
    quem: "Tem condição de saúde, usa remédio contínuo ou sente dor forte.",
    acolher: "Confira o PAR-Q e a liberação, ouça o histórico e explique cada adaptação. A equipe técnica atende primeiro.",
    evitar: "Prometer prazo ou resultado, e qualquer exercício que a dor contraindique sem orientação.",
    ritmo: "Progressão lenta e conversa a cada semana; ao primeiro sinal de piora, encaminhe.",
  },
  equilibrio: {
    nome: "Equilíbrio",
    quem: "Estresse, ansiedade, sono ruim ou uma fase difícil na vida (luto, separação, mudança).",
    acolher: "Pergunte como a pessoa está, e não só como foi o treino. Mostre o treino como o momento dela no dia.",
    evitar: "Ambiente de cobrança, metas agressivas e comentários sobre o corpo.",
    ritmo: "Constância antes de intensidade; aulas coletivas e treinos com música ajudam.",
  },
  alta_performance: {
    nome: "Alta Performance",
    quem: "Pratica ou quer praticar um esporte, ou busca força e desempenho.",
    acolher: "Combine uma meta que se mede (carga, tempo, distância) e mostre a progressão. Use a linguagem do esporte dela.",
    evitar: "Treino genérico sem relação com o objetivo e progressão parada.",
    ritmo: "3 a 5 treinos por semana com periodização; avaliações a cada 4 a 6 semanas.",
  },
  vitalidade: {
    nome: "Vitalidade",
    quem: "46 anos ou mais, com foco em manter a saúde, a autonomia e a disposição, muitas vezes por indicação médica.",
    acolher: "Valorize equilíbrio, força funcional e o dia a dia (escada, sacola, netos). Use o exame e a disposição como medida de progresso.",
    evitar: "Impacto alto no começo e comparação com gente mais nova.",
    ritmo: "2 a 4 treinos por semana, força e equilíbrio primeiro; reavalie a cada 90 dias.",
  },
};

// ── Pontos para conversar ───────────────────────────────────────────────────

/** Os textos dos 7 pontos da versão "1", na ordem da especificação. */
export const TEXTO_PONTO: readonly string[] = [
  "Diz que acorda descansado, mas tem dificuldade para dormir ou sono durante o dia quase todo dia. Vale perguntar como é a noite.",
  "Diz que não sente dor, mas o trabalho deixa dor ou tensão quase sempre. Vale perguntar o que acontece no fim do dia.",
  "Quer emagrecer com prioridade máxima, mas tem 1 a 2 dias e até 30 minutos por treino. Alinhe a expectativa ao tempo que cabe.",
  "Diz que o humor está bem, mas sente que um psicólogo ajudaria agora. Pergunte com cuidado como a pessoa está.",
  "Descreve a alimentação como organizada, mas marcou três ou mais hábitos que pedem atenção. Vale conversar sobre o dia a dia.",
  "Parou várias vezes e não viu resultado: a primeira conversa vem aos 21 dias, antes do desânimo.",
  "Diz que a energia sobra, mas acorda exausto. Vale perguntar como é a semana.",
];
