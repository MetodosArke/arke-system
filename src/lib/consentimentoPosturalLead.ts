/**
 * O aceite da Leitura Postural do visitante, no balcão (decisão do
 * responsável em 01/12/2026): o mesmo padrão do aceite do Mapa. Sem tela nem
 * caixa; o visitante toca em "Começar as fotos", e esta linha aparece logo
 * acima do botão. O banco carimba a prova na própria linha de
 * `leituras_posturais` (quando, a versão, o hash deste texto e o navegador),
 * no propósito `postural_lead`.
 *
 * O hash é do modelo, com `{academia}`. `VERSAO_ACEITE_POSTURAL_LEAD` é o
 * espelho de `public.versao_aceite_postural_lead()` (a versão `.corpo`, de
 * 02/12/2026, soma a estimativa da composição corporal), e o SHA-256 de
 * `textoCanonicoPosturalLead()` está em `hash_texto_consentimento`
 * (`postural_lead@<versão>`): `consentimentoPosturalLead.test.ts` confere.
 */
export const VERSAO_ACEITE_POSTURAL_LEAD = "2026-12-02.corpo";

export const LINHA_ACEITE_POSTURAL_LEAD =
  "Ao começar, você concorda que a {academia} leia a sua postura e estime as medidas e a composição do seu corpo por foto neste aparelho, e guarde só os pontos do corpo e os números, sem nenhuma foto, para montar o seu acompanhamento e entrar em contato.";

export function linhaDoAceitePosturalLead(academia: string): string {
  return LINHA_ACEITE_POSTURAL_LEAD.split("{academia}").join(academia.trim() || "academia");
}

export function textoCanonicoPosturalLead(): string {
  return LINHA_ACEITE_POSTURAL_LEAD;
}
