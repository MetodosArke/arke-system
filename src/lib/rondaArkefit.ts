/**
 * A Ronda da ArkeFit (CRM da Visão Master, 27/11/2026,
 * docs/superpowers/specs/2026-11-27-crm-visao-master-design.md, item 3): as
 * fases, os grupos do kanban, a área que vê cada fase, os canais e os
 * resultados do contato, e os números do dia e do período.
 *
 * As listas são as mesmas dos `check` do banco (migration 20261475010000); a
 * área de cada fase é a da regra de leitura de `ronda_arkefit_itens`.
 */

export const FASES_RONDA_ARKEFIT = [
  "lead_novo",
  "apresentacao_amanha",
  "apresentou_nao_fechou",
  "lead_esfriando",
  "indicacao",
  "trial_vencendo",
  "pos_implantacao",
  "academia_em_risco",
  "mensalidade_b2b",
  "metodo_direto",
  "retorno",
] as const;
export type FaseRondaArkefit = (typeof FASES_RONDA_ARKEFIT)[number];

export type GrupoRondaArkefit = "vendas" | "clientes" | "retornos";

export const GRUPOS_RONDA_ARKEFIT: { id: GrupoRondaArkefit; titulo: string; fases: FaseRondaArkefit[] }[] = [
  { id: "vendas", titulo: "Vendas", fases: ["lead_novo", "apresentacao_amanha", "apresentou_nao_fechou", "lead_esfriando", "indicacao"] },
  { id: "clientes", titulo: "Clientes", fases: ["trial_vencendo", "pos_implantacao", "academia_em_risco", "mensalidade_b2b", "metodo_direto"] },
  { id: "retornos", titulo: "Retornos", fases: ["retorno"] },
];

export const ROTULO_FASE_ARKEFIT: Record<FaseRondaArkefit, string> = {
  lead_novo: "Lead novo",
  apresentacao_amanha: "Apresentação amanhã",
  apresentou_nao_fechou: "Apresentou e não fechou",
  lead_esfriando: "Lead esfriando",
  indicacao: "Indicação",
  trial_vencendo: "Homologação vencendo",
  pos_implantacao: "Pós-implantação",
  academia_em_risco: "Academia em risco",
  mensalidade_b2b: "Mensalidade em aberto",
  metodo_direto: "Método direto",
  retorno: "Retorno",
};

/** Quem vê a fase além do Comercial (e do Sócio, que vê tudo). */
export const AREA_DA_FASE: Record<FaseRondaArkefit, "comercial" | "suporte" | "financeiro" | "quem_agendou"> = {
  lead_novo: "comercial",
  apresentacao_amanha: "comercial",
  apresentou_nao_fechou: "comercial",
  lead_esfriando: "comercial",
  indicacao: "comercial",
  trial_vencendo: "comercial",
  pos_implantacao: "suporte",
  academia_em_risco: "suporte",
  mensalidade_b2b: "financeiro",
  metodo_direto: "comercial",
  retorno: "quem_agendou",
};

export const grupoDaFase = (fase: FaseRondaArkefit): GrupoRondaArkefit => GRUPOS_RONDA_ARKEFIT.find((g) => g.fases.includes(fase))!.id;

export const CANAIS_COMERCIAIS = [
  { id: "ligacao", rotulo: "Ligação" },
  { id: "whatsapp", rotulo: "WhatsApp" },
  { id: "email", rotulo: "E-mail" },
  { id: "pessoal", rotulo: "Pessoalmente" },
  { id: "reuniao", rotulo: "Reunião" },
] as const;
export type CanalComercial = (typeof CANAIS_COMERCIAIS)[number]["id"];
export const rotuloCanal = (c: string) => CANAIS_COMERCIAIS.find((x) => x.id === c)?.rotulo ?? c;

export const RESULTADOS_COMERCIAIS = [
  { id: "registro", rotulo: "Só registro" },
  { id: "objecao", rotulo: "Objeção" },
  { id: "agendado", rotulo: "Agendar retorno" },
  { id: "apresentacao_marcada", rotulo: "Apresentação marcada" },
] as const;
export type ResultadoComercial = (typeof RESULTADOS_COMERCIAIS)[number]["id"];
export const rotuloResultado = (r: string) => RESULTADOS_COMERCIAIS.find((x) => x.id === r)?.rotulo ?? r;

// ── Os números ─────────────────────────────────────────────────────────────

/** O objetivo do dia (feitos sobre o total) e os contatos de hoje por canal. */
export function numerosDoDia(itens: { feito_em: string | null }[], contatos: { canal: string }[]) {
  const porCanal = Object.fromEntries(CANAIS_COMERCIAIS.map((c) => [c.id, 0])) as Record<CanalComercial, number>;
  for (const c of contatos) if (c.canal in porCanal) porCanal[c.canal as CanalComercial]++;
  return { feitos: itens.filter((i) => i.feito_em).length, total: itens.length, porCanal };
}

/** Uma linha de `numeros_crm_arkefit(_inicio, _fim)`: uma frente e um responsável. */
export type LinhaNumeros = {
  frente: string;
  responsavel_id: string | null;
  leads_novos: number;
  apresentacoes: number;
  ganhos: number;
  perdidos: number;
  receita_nova: number;
  soma_dias_ate_ganho: number;
};

/**
 * Soma as linhas do período, filtrando por frente e responsável (`null` = os
 * sem responsável; ausente = todos). Conversão: ganhos sobre os que saíram do
 * aberto (ganhos e perdidos). Tempo médio: a soma dos dias do novo ao ganho
 * sobre os ganhos.
 */
export function combinarNumeros(linhas: LinhaNumeros[], filtro: { frente?: string; responsavel?: string | null }) {
  const n = (v: unknown) => Number(v ?? 0) || 0;
  const escolhidas = linhas.filter(
    (l) => (filtro.frente === undefined || l.frente === filtro.frente) && (filtro.responsavel === undefined || l.responsavel_id === filtro.responsavel),
  );
  const soma = (campo: keyof LinhaNumeros) => escolhidas.reduce((t, l) => t + n(l[campo]), 0);
  const ganhos = soma("ganhos");
  const saidas = ganhos + soma("perdidos");
  return {
    leadsNovos: soma("leads_novos"),
    apresentacoes: soma("apresentacoes"),
    ganhos,
    conversao: saidas ? Math.round((ganhos / saidas) * 100) : null,
    receitaNova: soma("receita_nova"),
    diasAteGanho: ganhos ? soma("soma_dias_ate_ganho") / ganhos : null,
  };
}

// ── Roteiro e cache ────────────────────────────────────────────────────────

/** O roteiro com o nome, o primeiro nome e o nome do negócio (a academia do lead, ou o nome da organização). */
export function montarRoteiro(texto: string, campos: { nome: string; negocio?: string | null }): string {
  const nome = campos.nome.trim();
  const primeiro = nome.split(/\s+/)[0] ?? "";
  return texto.split("{primeiro_nome}").join(primeiro).split("{nome_negocio}").join(campos.negocio?.trim() || nome).split("{nome}").join(nome);
}

/** O roteiro da fase para a frente: o da frente vence o geral (frente nula). */
export function escolherRoteiro(roteiros: { fase: string; frente: string | null; texto: string }[], fase: string, frente: string | null): string {
  const daFase = roteiros.filter((r) => r.fase === fase);
  return (daFase.find((r) => frente && r.frente === frente) ?? daFase.find((r) => r.frente === null))?.texto ?? "";
}

/**
 * As consultas do CRM da Visão Master têm chaves que começam por "crm-" (uma
 * chave por consulta), mais o quadro do Pipeline; depois de gravar um contato,
 * todas recarregam.
 */
export function invalidarCrm(queryClient: { invalidateQueries: (f: { predicate: (q: { queryKey: readonly unknown[] }) => boolean }) => unknown }) {
  void queryClient.invalidateQueries({
    predicate: (q) => String(q.queryKey[0]).startsWith("crm-") || q.queryKey[0] === "leads-comerciais",
  });
}
