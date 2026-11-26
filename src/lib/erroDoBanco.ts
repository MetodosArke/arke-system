/**
 * A mensagem do banco que pode ir para a tela.
 *
 * A recusa nossa (`raise exception ... using errcode = 'P0001'`, ou um 42501
 * com texto nosso) já vem em português e pode aparecer. A do Postgres não:
 * "new row violates row-level security policy for table ..." e "permission
 * denied for table ..." são 42501 em inglês, e o resto (rede, restrição,
 * tipo) não diz nada a quem está na tela. Revisão da Leitura Postural,
 * 26/11/2026.
 */
const EM_INGLES = /row-level security|permission denied|violates|violation|duplicate key|syntax|invalid input|does not exist/i;

export function mensagemDoBanco(erro: { code?: string; message?: string } | null | undefined, padrao: string): string {
  const mensagem = erro?.message?.trim() ?? "";
  if (erro?.code === "42501") {
    return mensagem && !EM_INGLES.test(mensagem)
      ? mensagem
      : "Você não tem permissão para fazer isto com este aluno. Confira o seu acesso com a gestão da academia.";
  }
  if (erro?.code === "P0001" && mensagem && !EM_INGLES.test(mensagem)) return mensagem;
  return padrao;
}
