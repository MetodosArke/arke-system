/**
 * Busca da prescrição com filtros rápidos, como no app original: grupo
 * muscular + equipamento + texto. Sem acento e sem caixa: "supino" acha
 * "Supino máquina", e "biceps" acha "Bíceps".
 */
export type ExercicioBusca = {
  id: string;
  nome: string;
  grupo_muscular: string;
  grupos_musculares?: string[] | null;
  equipamento?: string | null;
  organization_id?: string | null;
  ativo?: boolean | null;
  locais?: string[] | null;
};

/** Onde dá para fazer o exercício (`exercicios_biblioteca.locais`, 10/12/2026). */
export const LOCAIS_TREINO = [
  { valor: "academia", rotulo: "Academia" },
  { valor: "casa_corpo", rotulo: "Casa, só com o corpo" },
  { valor: "casa_acessorios", rotulo: "Casa, com acessórios" },
  { valor: "studio", rotulo: "Studio" },
  { valor: "box", rotulo: "Box / crossfit" },
] as const;

export const normalizar = (t: string) =>
  t
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();

export const gruposDe = (e: ExercicioBusca) => (e.grupos_musculares?.length ? e.grupos_musculares : [e.grupo_muscular]);

export function filtrarExercicios<T extends ExercicioBusca>(
  lista: T[],
  {
    texto = "",
    grupo = null,
    equipamento = null,
    local = null,
  }: { texto?: string; grupo?: string | null; equipamento?: string | null; local?: string | null }
): T[] {
  const termo = normalizar(texto);
  return lista
    .filter((e) => e.ativo !== false)
    .filter((e) => !grupo || gruposDe(e).includes(grupo))
    .filter((e) => !equipamento || e.equipamento === equipamento)
    // O exercício próprio da academia não tem local marcado: aparece em todos.
    .filter((e) => !local || !e.locais?.length || e.locais.includes(local))
    .filter((e) => !termo || normalizar(e.nome).includes(termo) || gruposDe(e).some((g) => normalizar(g).includes(termo)))
    // Os da própria academia primeiro: são os que ela criou por não achar no padrão.
    .sort((a, b) => Number(!!b.organization_id) - Number(!!a.organization_id) || a.nome.localeCompare(b.nome, "pt-BR"));
}
