/**
 * Pipeline comercial da ArkeFit (Visão Master → Pipeline comercial).
 *
 * As regras do quadro moram aqui, em funções puras, para o teste exercitar o
 * que a tela faz: as etapas, os canais, a validação do contato anotado à mão,
 * a busca de duplicado e quando a Letícia pode ser acionada. Quem garante as
 * mesmas regras para qualquer caminho é o banco (`leads_comerciais`,
 * `proteger_lead_comercial`, `acionar_agente_comercial`); aqui elas viram
 * mensagem antes do clique.
 */

import { lerReais } from "./numeros";

export const ETAPAS = [
  { id: "novo", titulo: "Novos" },
  { id: "qualificacao", titulo: "Em qualificação" },
  // "Apresentação agendada" nas três frentes (CRM da Visão Master, 27/11/2026); o id continua.
  { id: "demonstracao", titulo: "Apresentação agendada" },
  { id: "negociacao", titulo: "Negociação" },
  { id: "ganho", titulo: "Ganho" },
  { id: "perdido", titulo: "Perdido" },
] as const;
export type Etapa = (typeof ETAPAS)[number]["id"];

export const ETAPAS_ABERTAS: readonly Etapa[] = ["novo", "qualificacao", "demonstracao", "negociacao"];

/**
 * As três frentes de venda (CRM da Visão Master, 27/11/2026): academias (B2B),
 * pessoa física (o Método direto, B2C) e profissionais autônomos. O banco tem
 * o mesmo `check` em `leads_comerciais.frente` (20261474010000).
 */
export const FRENTES = [
  { id: "academia", rotulo: "Academias", singular: "Academia" },
  { id: "pessoa_fisica", rotulo: "Pessoa física", singular: "Pessoa física" },
  { id: "profissional", rotulo: "Profissionais", singular: "Profissional" },
] as const;
export type Frente = (typeof FRENTES)[number]["id"];
export const rotuloFrente = (f: string) => FRENTES.find((x) => x.id === f)?.singular ?? f;

/** Só na frente academia. */
export const TIPOS_NEGOCIO = [
  { id: "academia", rotulo: "Academia" },
  { id: "box", rotulo: "Box" },
  { id: "studio", rotulo: "Studio" },
  { id: "outro", rotulo: "Outro" },
] as const;

/** O título do lead: a academia na frente academia; nas outras, o nome da pessoa. */
export const tituloDoLead = (l: { frente?: string | null; academia: string | null; nome: string | null }) =>
  (l.frente ?? "academia") === "academia" ? (l.academia ?? l.nome ?? "Sem nome") : (l.nome ?? l.academia ?? "Sem nome");

/**
 * Os canais. A cor de cada um foi conferida pelo validador de paleta (contraste,
 * daltonismo e separação) nos dois temas; ela vai num ponto ao lado do nome,
 * nunca no texto, e o nome está sempre escrito.
 */
export const ORIGENS = [
  { id: "site", rotulo: "Site", cor: "bg-sky-600" },
  { id: "whatsapp", rotulo: "WhatsApp", cor: "bg-emerald-600" },
  { id: "telefone", rotulo: "Telefone", cor: "bg-orange-700 dark:bg-orange-600" },
  { id: "indicacao", rotulo: "Indicação", cor: "bg-violet-600 dark:bg-violet-500" },
  { id: "prospeccao", rotulo: "Prospecção", cor: "bg-pink-600 dark:bg-pink-500" },
  // O link do Mapa ARKE do Método direto: entra só pelo servidor, como o site (20261478).
  { id: "mapa", rotulo: "Mapa ARKE", cor: "bg-teal-700 dark:bg-teal-600" },
  // O link do dia de avaliações numa academia parceira (Módulo Parceiro, 20261486): o detalhe é a parceira.
  { id: "parceira", rotulo: "Academia parceira", cor: "bg-indigo-700 dark:bg-indigo-600" },
] as const;
export type Origem = (typeof ORIGENS)[number]["id"];
/** Os canais que entram só pelo servidor: não se escolhem nem se trocam à mão. */
export const ORIGENS_DO_SERVIDOR: readonly string[] = ["site", "mapa", "parceira"];
export const ORIGENS_MANUAIS = ORIGENS.filter((o) => !ORIGENS_DO_SERVIDOR.includes(o.id));

/**
 * O link público do Mapa ARKE do Método direto (a organização `metodo_direto`):
 * quem responde vira lead da frente pessoa física, com a origem.
 * ponytail: o slug fixo; se a organização do Método direto mudar de endereço, muda aqui.
 */
export const SLUG_MAPA_METODO = "arkefit-metodo-online";
export const linkDoMapaMetodo = (base: string, origem?: string) =>
  `${base}/#/mapa/${SLUG_MAPA_METODO}${origem ? `?origem=${encodeURIComponent(origem)}` : ""}`;
/** O link do dia de avaliações numa academia parceira: o Mapa do Método direto com o código do dia. */
export const linkDoDiaDeAvaliacao = (base: string, codigo: string) => `${base}/#/mapa/${SLUG_MAPA_METODO}?dia=${encodeURIComponent(codigo)}`;
export const rotuloOrigem = (o: string) => ORIGENS.find((x) => x.id === o)?.rotulo ?? o;
export const corOrigem = (o: string) => ORIGENS.find((x) => x.id === o)?.cor ?? "bg-muted-foreground";

/** O que o campo "detalhe da origem" quer dizer em cada canal. */
export function rotuloDetalheOrigem(origem: string): { rotulo: string; dica: string; obrigatorio: boolean } | null {
  if (origem === "indicacao") return { rotulo: "Quem indicou", dica: "Fica só aqui. Não vai no e-mail da Letícia.", obrigatorio: false };
  if (origem === "prospeccao")
    return {
      rotulo: "Onde encontrou o contato",
      dica: "Por exemplo: Google Maps, Instagram, site da academia. Vai no primeiro e-mail da Letícia, que conta à academia de onde veio o contato.",
      obrigatorio: true,
    };
  if (origem === "site") return { rotulo: "Veio de", dica: "Campanha ou site de onde o visitante chegou.", obrigatorio: false };
  if (origem === "mapa") return { rotulo: "Veio de", dica: "O ?origem= do link do Mapa (Instagram, anúncio...).", obrigatorio: false };
  if (origem === "parceira") return { rotulo: "Academia parceira", dica: "Quem indicou: o dia de avaliações nesta academia.", obrigatorio: false };
  return null;
}

export const INTERESSES = [
  { id: "evasao", rotulo: "Evasão de alunos" },
  { id: "inadimplencia", rotulo: "Inadimplência" },
  { id: "catraca", rotulo: "Catraca e acesso" },
  { id: "atendimento", rotulo: "Acompanhamento dos alunos" },
  { id: "migracao", rotulo: "Troca de sistema" },
  { id: "outro", rotulo: "Outro" },
] as const;
export const rotuloInteresse = (i: string | null) => INTERESSES.find((x) => x.id === i)?.rotulo ?? null;

export const FAIXAS = [
  { id: "ate_150", rotulo: "Até 150 alunos" },
  { id: "151_500", rotulo: "151 a 500" },
  { id: "501_1000", rotulo: "501 a 1.000" },
  { id: "mais_1000", rotulo: "Mais de 1.000" },
] as const;
export const rotuloFaixa = (f: string | null) => FAIXAS.find((x) => x.id === f)?.rotulo ?? null;

export const MOTIVOS_PERDA = [
  "Preço",
  "Sem interesse agora",
  "Não respondeu",
  "Ficou com o sistema atual",
  "Escolheu outro sistema",
  "Academia pequena demais",
] as const;

// ── Cadastro à mão ─────────────────────────────────────────────────────────
export type FormularioLead = {
  frente: string;
  tipo_negocio: string;
  registro_profissional: string;
  responsavel_id: string;
  /** datetime-local do aparelho, ou vazio. */
  apresentacao_em: string;
  valor_mensal: string;
  academia: string;
  nome: string;
  telefone: string;
  email: string;
  cidade: string;
  uf: string;
  origem: string;
  origem_detalhe: string;
  alunos_faixa: string;
  sistema_atual: string;
  interesse: string;
  mensagem: string;
  observacoes_vendedor: string;
};

export const FORMULARIO_VAZIO: FormularioLead = {
  frente: "academia",
  tipo_negocio: "",
  registro_profissional: "",
  responsavel_id: "",
  apresentacao_em: "",
  valor_mensal: "",
  academia: "",
  nome: "",
  telefone: "",
  email: "",
  cidade: "",
  uf: "",
  origem: "whatsapp",
  origem_detalhe: "",
  alunos_faixa: "",
  sistema_atual: "",
  interesse: "",
  mensagem: "",
  observacoes_vendedor: "",
};

/** Celular só com dígitos, com DDD e sem o 55 do país, como o resto da base. */
export function normalizarTelefone(valor: string): string {
  let d = valor.replace(/\D/g, "");
  if ((d.length === 12 || d.length === 13) && d.startsWith("55")) d = d.slice(2);
  return d;
}

const limpo = (v: string, max: number) => v.replace(/\s+/g, " ").trim().slice(0, max);

export type DadosLead = {
  frente: Frente;
  tipo_negocio: string | null;
  registro_profissional: string | null;
  responsavel_id: string | null;
  apresentacao_em: string | null;
  valor_mensal: number | null;
  academia: string | null;
  nome: string | null;
  telefone: string | null;
  email: string | null;
  cidade: string | null;
  uf: string | null;
  origem: string;
  origem_detalhe: string | null;
  alunos_faixa: string | null;
  sistema_atual: string | null;
  interesse: string | null;
  mensagem: string | null;
  observacoes_vendedor: string | null;
};

/**
 * Confere o formulário e devolve o que vai ao banco. `origemFixa` é o canal
 * de um contato do site em edição: ele não se troca, e o que a academia
 * escreveu no site não se edita (o banco recusa as duas coisas).
 */
export function validarLead(
  f: FormularioLead,
  origemFixa?: string,
): { ok: true; dados: DadosLead } | { ok: false; erro: string } {
  const academia = limpo(f.academia, 160);
  const nome = limpo(f.nome, 120);
  const telefone = normalizarTelefone(f.telefone);
  const email = limpo(f.email, 200).toLowerCase();
  const uf = limpo(f.uf, 2).toUpperCase();
  const origem = origemFixa ?? f.origem;
  const detalhe = limpo(f.origem_detalhe, 200);
  const frente = (FRENTES.some((x) => x.id === f.frente) ? f.frente : "") as Frente | "";
  const registro = limpo(f.registro_profissional, 30);
  const valor = f.valor_mensal.trim() ? lerReais(f.valor_mensal) : null;
  const apresentacao = f.apresentacao_em ? new Date(f.apresentacao_em) : null;

  if (!frente) return { ok: false, erro: "Escolha a frente: academia, pessoa física ou profissional." };
  if (frente === "academia" && academia.length < 2) return { ok: false, erro: "Informe o nome da academia." };
  if (frente !== "academia" && nome.length < 2) return { ok: false, erro: "Informe o nome da pessoa." };
  if (nome && nome.length < 2) return { ok: false, erro: "O nome do contato precisa de pelo menos duas letras." };
  if (frente === "academia" && f.tipo_negocio && !TIPOS_NEGOCIO.some((t) => t.id === f.tipo_negocio)) return { ok: false, erro: "Escolha o tipo do negócio." };
  if (frente === "profissional" && registro && registro.length < 2) return { ok: false, erro: "Confira o registro profissional (CREF)." };
  if (valor !== null && !(Number.isFinite(valor) && valor >= 0)) return { ok: false, erro: "Confira o valor mensal." };
  if (apresentacao && Number.isNaN(apresentacao.getTime())) return { ok: false, erro: "Confira a data da apresentação." };
  if (!telefone && !email) return { ok: false, erro: "Informe o WhatsApp ou o e-mail: sem um dos dois não há como falar com a academia." };
  if (telefone && (telefone.length < 10 || telefone.length > 11)) return { ok: false, erro: "Informe o telefone com DDD." };
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { ok: false, erro: "Confira o e-mail." };
  if (uf && !/^[A-Z]{2}$/.test(uf)) return { ok: false, erro: "UF com duas letras, como SP." };
  if (!ORIGENS.some((o) => o.id === origem)) return { ok: false, erro: "Escolha por onde a academia chegou." };
  if (!origemFixa && origem === "site") return { ok: false, erro: "Contato do site entra só pelo formulário da página de vendas." };
  if (!origemFixa && origem === "mapa") return { ok: false, erro: "Quem veio pelo Mapa ARKE entra só pelo link do Mapa." };
  if (!origemFixa && origem === "parceira") return { ok: false, erro: "O indicado de uma academia parceira entra só pelo link do dia de avaliações." };
  if (origem === "prospeccao" && detalhe.length < 2)
    return { ok: false, erro: "Na prospecção, diga onde encontrou o contato: ele vai no primeiro e-mail." };

  return {
    ok: true,
    dados: {
      frente,
      // Cada campo só na frente dele: o banco recusa o resto (20261474010000).
      tipo_negocio: frente === "academia" ? f.tipo_negocio || null : null,
      registro_profissional: frente === "profissional" ? registro || null : null,
      responsavel_id: f.responsavel_id || null,
      // datetime-local vem na hora do aparelho; o Date o converte para o instante certo.
      apresentacao_em: apresentacao ? apresentacao.toISOString() : null,
      valor_mensal: valor === null ? null : Math.round(valor * 100) / 100,
      academia: frente === "academia" ? academia : academia || null,
      nome: nome || null,
      telefone: telefone || null,
      email: email || null,
      cidade: limpo(f.cidade, 120) || null,
      uf: uf || null,
      origem,
      origem_detalhe: detalhe || null,
      alunos_faixa: f.alunos_faixa || null,
      sistema_atual: limpo(f.sistema_atual, 80) || null,
      interesse: f.interesse || null,
      mensagem: f.mensagem.trim().slice(0, 2000) || null,
      observacoes_vendedor: f.observacoes_vendedor.trim().slice(0, 2000) || null,
    },
  };
}

// ── Duplicado ──────────────────────────────────────────────────────────────
type Contato = { id: string; academia: string | null; telefone: string | null; email: string | null; status: string };

/**
 * O mesmo contato já está no quadro? Compara o e-mail e os últimos 10 dígitos
 * do telefone, para "(11) 9..." e "+55 11 9..." baterem. Só avisa: a mesma
 * rede pode ter duas unidades com o mesmo dono.
 */
export function acharDuplicado<T extends Contato>(
  dados: { telefone: string | null; email: string | null },
  existentes: T[],
  ignorarId?: string,
): T | null {
  const fim = (t: string | null) => (t ? t.replace(/\D/g, "").slice(-10) : "");
  const tel = fim(dados.telefone);
  const email = dados.email?.toLowerCase() ?? "";
  return (
    existentes.find(
      (l) => l.id !== ignorarId && ((tel.length === 10 && fim(l.telefone) === tel) || (email && l.email?.toLowerCase() === email)),
    ) ?? null
  );
}

// ── Letícia ────────────────────────────────────────────────────────────────
export type ConfigLeticia = { ativo: boolean; outrasOrigens: boolean };
type LeadLeticia = {
  origem: string;
  status: string;
  email: string | null;
  agente_acionado_em: string | null;
  agente_parou_em: string | null;
};

/**
 * Por que a Letícia não pode ser acionada para este contato agora, ou nulo se
 * pode. Espelho das recusas de `acionar_agente_comercial`. Quem veio do site
 * nunca é acionado à mão: ela responde sozinha.
 */
export function motivoSemAcionar(lead: LeadLeticia, cfg: ConfigLeticia): string | null {
  if (lead.origem === "site") return "Contato do site recebe a resposta sozinho.";
  if (lead.agente_acionado_em) return "A Letícia já foi acionada para este contato.";
  if (lead.status !== "novo") return "A Letícia só fala com contatos em Novos.";
  if (!lead.email) return "Sem e-mail: a Letícia escreve por e-mail.";
  if (lead.agente_parou_em) return "Pediu para não receber mais e-mails, ou o endereço não existe.";
  if (!cfg.ativo) return "A Letícia está desligada.";
  if (!cfg.outrasOrigens) return "Aguardando a Política de Privacidade cobrir os outros canais.";
  return null;
}

/** A Letícia está (ou deveria estar) cuidando deste contato agora? */
export function leticiaCuidando(lead: LeadLeticia, cfg: ConfigLeticia): boolean {
  if (lead.status !== "novo" || lead.agente_parou_em || !lead.email || !cfg.ativo) return false;
  return lead.origem === "site" || (!!lead.agente_acionado_em && cfg.outrasOrigens);
}

// ── Números do topo ────────────────────────────────────────────────────────
type LeadNumeros = { status: string; status_desde: string };

/** Em aberto, novos, demos, ganhos em 30 dias e conversão dos fechados em 90 dias. */
export function numerosDoPipeline(leads: LeadNumeros[], agora: number = Date.now()) {
  const dias = (n: number) => agora - n * 86_400_000;
  const desde = (l: LeadNumeros) => new Date(l.status_desde).getTime();
  const fechados90 = leads.filter((l) => (l.status === "ganho" || l.status === "perdido") && desde(l) >= dias(90));
  const ganhos90 = fechados90.filter((l) => l.status === "ganho").length;
  return {
    abertos: leads.filter((l) => (ETAPAS_ABERTAS as readonly string[]).includes(l.status)).length,
    novos: leads.filter((l) => l.status === "novo").length,
    demos: leads.filter((l) => l.status === "demonstracao").length,
    ganhos30: leads.filter((l) => l.status === "ganho" && desde(l) >= dias(30)).length,
    conversao90: fechados90.length ? Math.round((ganhos90 / fechados90.length) * 100) : null,
  };
}

/** "hoje", "há 1 dia", "há 12 dias": quanto tempo o cartão está na etapa. */
export function tempoNaEtapa(statusDesde: string, agora: number = Date.now()): string {
  const d = Math.floor((agora - new Date(statusDesde).getTime()) / 86_400_000);
  if (d <= 0) return "hoje";
  return d === 1 ? "há 1 dia" : `há ${d} dias`;
}

/** Busca sem acento em academia, nome, cidade, e-mail e telefone. */
export function combinaBusca(
  lead: { academia: string | null; nome: string | null; cidade: string | null; email: string | null; telefone: string | null },
  termo: string,
): boolean {
  const norm = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const t = norm(termo.trim());
  if (!t) return true;
  const digitos = t.replace(/\D/g, "");
  return (
    [lead.academia, lead.nome, lead.cidade, lead.email].some((c) => c && norm(c).includes(t)) ||
    (digitos.length >= 4 && !!lead.telefone?.includes(digitos))
  );
}
