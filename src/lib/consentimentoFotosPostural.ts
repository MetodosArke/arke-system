/**
 * A autorização para guardar as fotos da avaliação postural (Leitura
 * Postural, 25/11/2026).
 *
 * Sem ela, a foto não sai do aparelho: ficam só os pontos, as medidas e o
 * desenho feito a partir dos pontos. Com ela, as fotos ficam para comparar o
 * antes e o depois, com o rosto pixelado no aparelho antes do envio.
 *
 * `VERSAO_CONSENTIMENTO_FOTOS_POSTURAL` é o espelho de
 * `public.versao_consentimento_fotos_postural()`, e o SHA-256 de
 * `textoCanonicoFotosPostural()` está em `hash_texto_consentimento`.
 * Mudou o texto, muda a versão lá e aqui, com a linha nova do hash na
 * migration da versão: `consentimentoFotosPostural.test.ts` confere.
 */
export const VERSAO_CONSENTIMENTO_FOTOS_POSTURAL = "2026-11-25";

export const TITULO_CONSENTIMENTO_FOTOS_POSTURAL = "Guardar as fotos da minha avaliação postural";

export const TEXTO_CONSENTIMENTO_FOTOS_POSTURAL = [
  "Autorizo a academia a guardar as fotos da minha avaliação postural, para comparar o antes e o depois nas próximas avaliações.",
  "Antes de sair do aparelho, a foto é reduzida e o meu rosto é pixelado. As fotos ficam guardadas no Brasil, e só eu e quem acompanha a minha saúde na academia (ou o meu mentor do Método ARKE) podem vê-las.",
  "Sem esta autorização, as fotos não saem do aparelho: ficam só as medidas e o desenho dos pontos do corpo.",
  "Posso retirar esta autorização quando quiser. As fotos são apagadas, e as medidas continuam no meu histórico. Quando eu deixar a academia, as fotos também são apagadas.",
];

/** Título e parágrafos, um por linha: o texto de que sai o hash (como `textoCanonico()`). */
export function textoCanonicoFotosPostural(): string {
  return [TITULO_CONSENTIMENTO_FOTOS_POSTURAL, ...TEXTO_CONSENTIMENTO_FOTOS_POSTURAL].join("\n");
}

/** O pedaço do bucket que a limpeza usa (o `supabase.storage.from(...)`), para o teste trocar por um falso. */
export type PastaFotosPostural = {
  list: (prefixo: string, opcoes?: { limit?: number }) => Promise<{ data: { name: string; id: string | null }[] | null; error: unknown }>;
  remove: (caminhos: string[]) => Promise<{ error: unknown }>;
};

/**
 * Apaga as fotos que sobraram na pasta do aluno (`<academia>/<aluno>/`),
 * com ou sem a autorização: a retirada pode ter falhado na remoção, e a marca
 * da leitura já tinha saído. O aluno lê e apaga a própria pasta
 * (`pode_ver_foto_postural`, `pode_apagar_foto_postural`). A listagem não é
 * recursiva: a primeira devolve as pastas das leituras, e cada uma, as vistas.
 * Devolve quantas apagou; erro de listagem ou remoção lança.
 */
export async function apagarFotosQueSobraram(pasta: PastaFotosPostural, organizationId: string, alunoId: string): Promise<number> {
  const raiz = `${organizationId}/${alunoId}`;
  const { data: leituras, error } = await pasta.list(raiz, { limit: 1000 });
  if (error) throw new Error("Não foi possível consultar as suas fotos. Confira a conexão e tente de novo.");
  const caminhos: string[] = [];
  for (const l of leituras ?? []) {
    if (l.id) continue; // um arquivo solto na raiz não é de leitura
    const { data: vistas, error: erroVistas } = await pasta.list(`${raiz}/${l.name}`, { limit: 100 });
    if (erroVistas) throw new Error("Não foi possível consultar as suas fotos. Confira a conexão e tente de novo.");
    for (const v of vistas ?? []) if (v.id) caminhos.push(`${raiz}/${l.name}/${v.name}`);
  }
  if (caminhos.length === 0) return 0;
  const { error: erroApagar } = await pasta.remove(caminhos);
  if (erroApagar) throw new Error("Não foi possível apagar as fotos agora. Tente de novo mais tarde.");
  return caminhos.length;
}
