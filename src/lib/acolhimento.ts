/**
 * Envio da anamnese de acolhimento (M.A.P.A.®) sem sobrescrever a que existe.
 *
 * Até 06/10/2026 o envio era um `upsert` por aluno. Somado a uma leitura que
 * falhava ao abrir o app (o aluno com a anamnese pronta era tratado como sem
 * anamnese e mandado de volta ao acolhimento), o segundo envio trocava as
 * respostas que o mentor já tinha lido por outras.
 *
 * Agora: inclui. Se já há linha (a chave única é o aluno), só completa a que
 * ainda não foi concluída. A concluída fica como está.
 */
/** O motivo da tarefa do mentor: desde 01/12/2026 o acolhimento é o Mapa ARKE Completo. */
export const MOTIVO_TAREFA_ACOLHIMENTO = "Acolhimento M.A.P.A.®: ler o Mapa ARKE e prescrever o primeiro treino";

export type ResultadoEnvioAnamnese = "gravada" | "completada" | "ja_existia";

type ErroBanco = { code?: string; message: string } | null;

export interface GravadorAnamnese<Linha> {
  inserir(linha: Linha): PromiseLike<{ error: ErroBanco }>;
  /** Atualiza só se a anamnese do aluno ainda não foi concluída, devolvendo as linhas alteradas. */
  completarSeAberta(linha: Linha): PromiseLike<{ data: unknown[] | null; error: ErroBanco }>;
}

/** Violação de chave única no Postgres: já existe anamnese deste aluno. */
const JA_EXISTE = "23505";

export async function enviarAnamnese<Linha>(linha: Linha, gravador: GravadorAnamnese<Linha>): Promise<ResultadoEnvioAnamnese> {
  const { error: erroInclusao } = await gravador.inserir(linha);
  if (!erroInclusao) return "gravada";
  if (erroInclusao.code !== JA_EXISTE) throw erroInclusao;

  const { data, error } = await gravador.completarSeAberta(linha);
  if (error) throw error;
  return data && data.length > 0 ? "completada" : "ja_existia";
}

/**
 * Para onde o portão do acolhimento do Método leva o aluno.
 *
 * - `seguir`: o app abre (sem Método, acolhimento feito, perfil simulado,
 *   consentimento de saúde retirado, ou mensalidade vencida em aberto);
 * - `esperar`: ainda não se sabe se há mensalidade em aberto;
 * - `acolhimento`: a tela cheia do acolhimento;
 * - `consentimento`: a anamnese antiga sem o termo vigente.
 *
 * A mensalidade vencida vem antes de qualquer questionário (decisão de
 * 01/12/2026): com ela em aberto, o portão deixa passar e a home mostra a
 * cobrança como Próxima Ação. Pago, o acolhimento volta a ser pedido.
 *
 * `anamneseCompleta` é `=== false`, e não `!`: a anamnese com leitura falha é
 * desconhecida (null), e mandar esse aluno de volta ao acolhimento era o
 * caminho para ele reenviar e sobrescrever a anamnese que já existia.
 */
export type DestinoAcolhimento = "seguir" | "esperar" | "acolhimento" | "consentimento";

export function destinoDoAcolhimento(e: {
  simulado: boolean;
  consentimentoSaudeRetirado: boolean;
  rolesLoaded: boolean;
  alunoId: string | null;
  metodoArkeAtivo: boolean;
  anamneseCompleta: boolean | null;
  consentimentoLgpdAceito: boolean | null;
  /** `undefined` enquanto a consulta não respondeu. */
  mensalidadeEmAberto: boolean | undefined;
}): DestinoAcolhimento {
  if (e.simulado || e.consentimentoSaudeRetirado) return "seguir";
  if (!e.rolesLoaded || !e.alunoId || !e.metodoArkeAtivo) return "seguir";
  const destino: DestinoAcolhimento | null =
    e.anamneseCompleta === false
      ? "acolhimento"
      : e.anamneseCompleta === true && e.consentimentoLgpdAceito === false
        ? "consentimento"
        : null;
  if (!destino) return "seguir";
  if (e.mensalidadeEmAberto === undefined) return "esperar";
  return e.mensalidadeEmAberto ? "seguir" : destino;
}
