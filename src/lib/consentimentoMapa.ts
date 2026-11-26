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
