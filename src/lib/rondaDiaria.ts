/**
 * Ronda Diária (25/11/2026): as regras puras da lista do dia da academia.
 * A geração dos itens mora no banco (`gerar_ronda_do_dia`); aqui ficam os
 * nomes das fases, as contas de data que a tela mostra e o texto do contato.
 * A lista de fases é a mesma do `check` de `ronda_itens.fase` (o Check de Rota
 * do Mapa ARKE entrou em 20261473010000).
 */

export const FASES_RONDA = [
  "lead_novo",
  "experimental_amanha",
  "visitou_nao_fechou",
  "indicacao",
  "renovacao",
  "mensalidade_atrasada",
  "ex_aluno",
  "faltoso",
  "risco",
  "pos_venda",
  "aniversario",
  "retorno",
  "check_rota",
] as const;
export type FaseRonda = (typeof FASES_RONDA)[number];

export const GRUPOS_RONDA: { titulo: string; fases: FaseRonda[] }[] = [
  { titulo: "Interessados", fases: ["lead_novo", "experimental_amanha", "visitou_nao_fechou", "indicacao"] },
  { titulo: "Vendas e renovação", fases: ["renovacao", "mensalidade_atrasada", "ex_aluno"] },
  { titulo: "Fidelização", fases: ["faltoso", "risco", "pos_venda", "check_rota", "aniversario"] },
  { titulo: "Retornos", fases: ["retorno"] },
];

export const ROTULO_FASE: Record<FaseRonda, string> = {
  lead_novo: "Leads novos",
  experimental_amanha: "Aula experimental amanhã",
  visitou_nao_fechou: "Visitou e não fechou",
  indicacao: "Indicações",
  renovacao: "Renovação",
  mensalidade_atrasada: "Mensalidade atrasada",
  ex_aluno: "Ex-alunos",
  faltoso: "Faltosos",
  risco: "Grupo de risco",
  pos_venda: "Pós-venda",
  aniversario: "Aniversariantes",
  retorno: "Retornos de hoje",
  check_rota: "Check de Rota",
};

/** As consultas da Ronda têm chaves que começam por "ronda-" (uma chave por consulta); depois de gravar, todas recarregam. */
export function invalidarRonda(queryClient: { invalidateQueries: (f: { predicate: (q: { queryKey: readonly unknown[] }) => boolean }) => unknown }) {
  void queryClient.invalidateQueries({ predicate: (q) => String(q.queryKey[0]).startsWith("ronda-") });
}

export const MARCOS_POS_VENDA = [7, 30, 60, 90] as const;
export const MARCOS_EX_ALUNO = [30, 90, 180] as const;

export type CanalRonda = "ligacao" | "whatsapp" | "email" | "pessoal";
export type ResultadoRonda = "registro" | "objecao" | "agendado";

export const ROTULO_CANAL: Record<CanalRonda, string> = { ligacao: "Ligação", whatsapp: "WhatsApp", email: "E-mail", pessoal: "Pessoalmente" };
export const ROTULO_RESULTADO: Record<ResultadoRonda, string> = { registro: "Só registro", objecao: "Objeção", agendado: "Agendar retorno" };

const MS_DIA = 86_400_000;
const utc = (d: string) => {
  const [a, m, dia] = d.split("-").map(Number);
  return Date.UTC(a, m - 1, dia);
};

/** Dias entre duas datas puras (`YYYY-MM-DD`), sem fuso. */
export function diasEntre(de: string, ate: string): number {
  return Math.round((utc(ate) - utc(de)) / MS_DIA);
}

const MESES = { mensal: 1, trimestral: 3, semestral: 6, anual: 12 } as const;

/** Soma meses a uma data pura; no dia que não existe, cai no último dia do mês. */
export function somarMeses(d: string, meses: number): string {
  const [a, m, dia] = d.split("-").map(Number);
  const alvo = new Date(Date.UTC(a, m - 1 + meses, 1));
  const ultimo = new Date(Date.UTC(alvo.getUTCFullYear(), alvo.getUTCMonth() + 1, 0)).getUTCDate();
  alvo.setUTCDate(Math.min(dia, ultimo));
  const p = (n: number) => String(n).padStart(2, "0");
  return `${alvo.getUTCFullYear()}-${p(alvo.getUTCMonth() + 1)}-${p(alvo.getUTCDate())}`;
}

/** O próximo ciclo do plano depois de hoje (hoje mesmo não conta: o ciclo de hoje já cobrou). */
export function proximoCiclo(dataInicio: string, periodicidade: keyof typeof MESES, hoje: string): string {
  const passo = MESES[periodicidade];
  for (let n = 1; n < 1200; n++) {
    const ciclo = somarMeses(dataInicio, n * passo);
    if (ciclo > hoje) return ciclo;
  }
  return somarMeses(dataInicio, passo);
}

export function montarScript(texto: string, campos: { nome: string; academia: string }): string {
  const primeiro = campos.nome.trim().split(/\s+/)[0] ?? "";
  const trocar = (t: string, de: string, por: string) => t.split(de).join(por);
  return trocar(trocar(trocar(texto, "{primeiro_nome}", primeiro), "{nome}", campos.nome.trim()), "{academia}", campos.academia);
}

/** Só dígitos, com 55 e DDD; sem DDD (8 ou 9 dígitos) não dá para chamar. */
export function telefoneWhatsApp(telefone: string | null | undefined): string | null {
  let d = (telefone ?? "").replace(/\D/g, "");
  if (d.startsWith("55") && (d.length === 12 || d.length === 13)) d = d.slice(2);
  d = d.replace(/^0+/, "");
  if (d.length !== 10 && d.length !== 11) return null;
  return `55${d}`;
}

export function linkWhatsApp(telefone: string | null | undefined, texto: string): string | null {
  const numero = telefoneWhatsApp(telefone);
  return numero ? `https://wa.me/${numero}?text=${encodeURIComponent(texto)}` : null;
}
