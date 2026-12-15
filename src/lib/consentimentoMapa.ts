/**
 * O aceite do Mapa ARKE (decisão do responsável em 25/11/2026): sem tela nem
 * caixa. Quem toca em "Começar" aceita, e esta linha aparece logo acima do
 * botão. O clique grava a prova na linha de `mapas` (quando, a versão, o hash
 * deste texto e o navegador), no propósito `mapa`.
 *
 * O hash é do modelo, com `{academia}`: o nome muda por academia, e o que a
 * versão fixa é o texto. `VERSAO_ACEITE_MAPA` é o espelho de
 * `public.versao_aceite_mapa()`, e o SHA-256 de `textoCanonicoMapa()` está em
 * `hash_texto_consentimento` (`mapa@<versão>`): `consentimentoMapa.test.ts`
 * confere. A edge function do link tem o espelho da versão.
 */
export const VERSAO_ACEITE_MAPA = "2026-11-25";

export const LINHA_ACEITE_MAPA =
  "Ao começar, você concorda que a {academia} use as suas respostas, incluindo as de saúde, para montar o seu acompanhamento e entrar em contato.";

export function linhaDoAceite(academia: string): string {
  return LINHA_ACEITE_MAPA.split("{academia}").join(academia.trim() || "academia");
}

export function textoCanonicoMapa(): string {
  return LINHA_ACEITE_MAPA;
}

/**
 * O aceite do Mapa no dia de avaliações numa academia parceira (Módulo
 * Parceiro, 01/12/2026): a mesma linha, mais a da parceira, que vê o nome e a
 * adesão da pessoa avaliada. Versão própria (`mapa@2026-12-01.dia`), espelho
 * de `public.versao_aceite_mapa_dia()`; o SHA-256 de `textoCanonicoMapaDia()`
 * está em `hash_texto_consentimento`.
 */
export const VERSAO_ACEITE_MAPA_DIA = "2026-12-14.dia";

export const LINHA_ACEITE_MAPA_DIA =
  LINHA_ACEITE_MAPA +
  " {parceira}, parceira da {academia} nesta avaliação, verá só o seu nome, a data da avaliação e se você aderiu ao Método ARKE; as respostas e a postura ficam só com a {academia}.";

export function linhaDoAceiteDoDia(academia: string, parceira: string): string {
  return LINHA_ACEITE_MAPA_DIA.split("{academia}")
    .join(academia.trim() || "ArkeFit")
    .split("{parceira}")
    .join(parceira.trim() || "academia parceira");
}

export function textoCanonicoMapaDia(): string {
  return LINHA_ACEITE_MAPA_DIA;
}
