import { dataBrasilia } from "@/lib/dataBrasilia";

/**
 * A Carteira do professor (08/12/2026): os alunos de referência dele, cada um
 * com os sinais que pedem atenção, e os que mais pedem primeiro. A ideia vem do
 * "quem precisa de mim hoje, e o que falar" (mapa EcoMQV × ArkeFit, peça 3).
 *
 * Regra pura: a tela traz os dados (pelo RLS de quem pede) e esta função só
 * decide os sinais e a ordem. Datas são `YYYY-MM-DD` de Brasília, comparadas
 * como texto.
 */

export type TarefaAberta = { tipo: string; sla_prazo: string };

export type AlunoDaCarteira = {
  id: string;
  nome: string;
  /** O treino ativo: desde quando (início da validade ou criação) e até quando, se tiver fim. */
  treino: { desde: string; ate: string | null } | null;
  /** A data do último treino registrado como concluído. */
  ultimoTreino: string | null;
  tarefas: TarefaAberta[];
};

export type ChaveSinal = "dor" | "sem_treino" | "ficha_vencida" | "ficha_antiga" | "check_rota" | "sem_treinar" | "atrasada";

export type Sinal = { chave: ChaveSinal; rotulo: string; peso: number };

/** Dias de ficha a partir dos quais ela pede revisão (o mercado fala em 90). */
export const DIAS_FICHA_ANTIGA = 90;
/** Dias sem treinar que já acendem o sinal. */
export const DIAS_SEM_TREINAR = 7;

const diasEntre = (de: string, ate: string) =>
  Math.round((Date.parse(`${ate}T12:00:00Z`) - Date.parse(`${de}T12:00:00Z`)) / 86_400_000);

export function sinaisDoAluno(a: AlunoDaCarteira, agora: Date = new Date()): Sinal[] {
  const hoje = dataBrasilia(agora);
  const sinais: Sinal[] = [];
  if (a.tarefas.some((t) => t.tipo === "dor")) sinais.push({ chave: "dor", rotulo: "Dor relatada", peso: 4 });
  if (!a.treino) {
    sinais.push({ chave: "sem_treino", rotulo: "Sem treino ativo", peso: 3 });
  } else {
    if (a.treino.ate && a.treino.ate < hoje) {
      sinais.push({ chave: "ficha_vencida", rotulo: "Ficha vencida", peso: 3 });
    } else if (diasEntre(a.treino.desde, hoje) > DIAS_FICHA_ANTIGA) {
      sinais.push({ chave: "ficha_antiga", rotulo: `Ficha há mais de ${DIAS_FICHA_ANTIGA} dias`, peso: 2 });
    }
    if (!a.ultimoTreino) {
      sinais.push({ chave: "sem_treinar", rotulo: "Ainda não treinou", peso: 2 });
    } else {
      const dias = diasEntre(a.ultimoTreino, hoje);
      if (dias >= DIAS_SEM_TREINAR) sinais.push({ chave: "sem_treinar", rotulo: `${dias} dias sem treinar`, peso: 2 });
    }
  }
  if (a.tarefas.some((t) => t.tipo === "ajuste_plano")) sinais.push({ chave: "check_rota", rotulo: "Check de Rota pendente", peso: 2 });
  const atrasadas = a.tarefas.filter((t) => Date.parse(t.sla_prazo) < agora.getTime()).length;
  if (atrasadas > 0) sinais.push({ chave: "atrasada", rotulo: atrasadas === 1 ? "1 tarefa atrasada" : `${atrasadas} tarefas atrasadas`, peso: 1 });
  return sinais;
}

export type LinhaDaCarteira = AlunoDaCarteira & { sinais: Sinal[]; peso: number };

/** Os alunos com os sinais, quem mais pede atenção primeiro; empate pelo nome. */
export function ordenarCarteira(alunos: AlunoDaCarteira[], agora: Date = new Date()): LinhaDaCarteira[] {
  return alunos
    .map((a) => {
      const sinais = sinaisDoAluno(a, agora);
      return { ...a, sinais, peso: sinais.reduce((s, x) => s + x.peso, 0) };
    })
    .sort((x, y) => y.peso - x.peso || x.nome.localeCompare(y.nome, "pt-BR"));
}
