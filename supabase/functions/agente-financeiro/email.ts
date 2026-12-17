// O e-mail do agente financeiro aos sócios. Sem Deno nem Supabase, para o
// teste (src/lib/agenteFinanceiro.test.ts) exercitar o código real. O texto de
// cada item vem do banco (`situacao_financeira_itens`), o mesmo da tela.

export const ASSINATURA = "Equipe Financeira da ArkeFit";

export type Item = {
  chave: string;
  titulo: string;
  /** Nulo no repasse: a parceira pode ser pessoa física, e o nome fica só na tela. */
  quem: string | null;
  houve: string;
  risco: string;
  passo: string;
  valor: number | null;
};

type Conta = { quantos: number; valor: number };
export type Mudanca = { acao: string; academia: string | null; detalhes: Record<string, unknown>; por: string | null };
export type Resumo = {
  de: string;
  ate: string;
  metodo: number;
  mensalidades: number;
  a_vencer: Conta;
  em_atraso: Conta;
  repasses: Conta;
  pendencias_abertas: number;
  pendencias_resolvidas: number;
  mudancas: Mudanca[];
};
export type Rodada = { ativo: boolean; novidades: Item[]; lembretes: Item[]; continuam: number; resumo: Resumo | null };

const MAXIMO_DE_MUDANCAS = 20;

const reais = (v: unknown) => Number(v).toLocaleString("pt-BR", { style: "currency", currency: "BRL" }).replace(/\s/g, " ");
const dia = (iso: string) => iso.slice(0, 10).split("-").reverse().slice(0, 2).join("/");
const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;
const escapar = (t: string) =>
  t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Dia sem novidade, sem lembrete e sem resumo não gera e-mail. */
export const temOQueDizer = (r: Rodada) => r.novidades.length + r.lembretes.length > 0 || r.resumo !== null;

type DePara = { de?: unknown; para?: unknown };
const dePara = (d: Record<string, unknown>, campo: string) => (d[campo] ?? {}) as DePara;
const vazio = (v: unknown) => v === null || v === undefined;
const mudou = (x: DePara) => (x.de ?? null) !== (x.para ?? null);

function repasse(d: Record<string, unknown>, lado: "de" | "para"): string {
  const valor = dePara(d, "repasse_valor")[lado];
  if (vazio(valor)) return "não negociado";
  return dePara(d, "repasse_tipo")[lado] === "percentual" ? `${Number(valor).toLocaleString("pt-BR")}%` : reais(valor);
}

const CONFIGURACOES: Record<string, string> = {
  taxa_implantacao_referencia: "Taxa de implantação de referência",
  dia_repasse_parceira: "Dia do repasse das parceiras",
  asaas_subcontas_baas: "Abertura de subcontas no Asaas",
  agente_financeiro_ativo: "Agente financeiro",
};
const INTERRUPTORES = ["asaas_subcontas_baas", "agente_financeiro_ativo"];

function oQueMudou(m: Mudanca): string {
  const d = m.detalhes ?? {};
  const onde = m.academia ?? "academia";
  switch (m.acao) {
    case "preco_plano.alterado": {
      const valor = dePara(d, "valor_mensal");
      const limite = dePara(d, "limite_alunos");
      const preco = (v: unknown) => (vazio(v) ? "sem preço" : reais(v));
      const teto = (v: unknown) => (vazio(v) ? "sem limite" : String(v));
      const partes = [
        ...(mudou(valor) ? [`preço de ${preco(valor.de)} para ${preco(valor.para)}`] : []),
        ...(mudou(limite) ? [`limite de alunos de ${teto(limite.de)} para ${teto(limite.para)}`] : []),
      ];
      return `Plano ${String(d.plano ?? "")}: ${partes.join(" e ") || "alterado"}`;
    }
    case "organizacao.mensalidade_b2b_definida": {
      const x = dePara(d, "valor_mensal_b2b");
      const valor = (v: unknown) => (vazio(v) ? "o preço do plano" : reais(v));
      return `Mensalidade de ${onde}: antes ${valor(x.de)}, agora ${valor(x.para)}`;
    }
    case "mensalidade_b2b.valor_alterado":
      return `Assinatura de ${onde} no Asaas: de ${reais(d.de)} para ${reais(d.para)}`;
    case "organizacao.taxa_implantacao":
      return `Taxa de implantação de ${onde}: ${reais(d.valor)}`;
    case "repasse_metodo.definido":
      return `Repasse do Método de ${onde}: de ${repasse(d, "de")} para ${repasse(d, "para")}`;
    case "repasse_metodo.excecao_definida":
      return `Repasse do Método de ${onde}, nível ${String(d.nivel ?? "")}: de ${repasse(d, "de")} para ${repasse(d, "para")}`;
    case "repasse_metodo.referencia_aplicada":
      return `Repasse do Método de ${onde}: tabela de referência aplicada`;
    case "configuracao.alterada": {
      const chave = String(d.chave);
      const x = dePara(d, "valor");
      const valor = (v: unknown) => (INTERRUPTORES.includes(chave) ? (Number(v) === 1 ? "ligado" : "desligado") : String(v ?? "nada"));
      return `${CONFIGURACOES[chave] ?? chave}: de ${valor(x.de)} para ${valor(x.para)}`;
    }
    default: {
      const x = dePara(d, "plano_b2b");
      return `Plano de ${onde}: de ${String(x.de ?? "nenhum")} para ${String(x.para ?? "nenhum")}`;
    }
  }
}

/** A mudança de preço, repasse ou configuração numa linha, com quem mudou. */
export const linhaDaMudanca = (m: Mudanca) => `${oQueMudou(m)} (${m.por ?? "pelo sistema"})`;

const cabecalho = (i: Item) => `${i.titulo}${i.valor === null ? "" : `, ${reais(i.valor)}`}${i.quem ? `: ${i.quem}` : ""}`;

export function montarEmail(r: Rodada, link: string): { assunto: string; html: string; texto: string } {
  const partes = [
    ...(r.novidades.length ? [plural(r.novidades.length, "novidade", "novidades")] : []),
    ...(r.lembretes.length ? [plural(r.lembretes.length, "lembrete", "lembretes")] : []),
  ].join(" e ");
  const entrou = r.resumo ? Number(r.resumo.metodo) + Number(r.resumo.mensalidades) : 0;
  const assunto = r.resumo
    ? `[ArkeFit] Financeiro, resumo da semana: entrou ${reais(entrou)}${partes ? `, ${partes}` : ""}`
    : `[ArkeFit] Financeiro: ${partes}`;

  const secoes: { titulo: string; itens: Item[]; linhas: string[] }[] = [];
  if (r.novidades.length) secoes.push({ titulo: "Novo", itens: r.novidades, linhas: [] });
  if (r.lembretes.length) secoes.push({ titulo: "Chegou ao prazo e continua aberto", itens: r.lembretes, linhas: [] });
  if (r.resumo) {
    const s = r.resumo;
    const conta = (c: Conta) => (Number(c.quantos) === 0 ? "nada" : `${reais(c.valor)} (${c.quantos})`);
    secoes.push({
      titulo: `A semana, de ${dia(s.de)} a ${dia(s.ate)}`,
      itens: [],
      linhas: [
        `Entrou, já sem a tarifa do Asaas: ${reais(entrou)} (mensalidade das academias ${reais(s.mensalidades)}, Método ${reais(s.metodo)})`,
        `Vence nos próximos 7 dias: ${conta(s.a_vencer)}`,
        `Em atraso: ${conta(s.em_atraso)}`,
        `Repasses a parceiras esperando um sócio: ${conta(s.repasses)}`,
        `Pendências da conciliação: ${plural(Number(s.pendencias_abertas), "aberta", "abertas")}, ${plural(Number(s.pendencias_resolvidas), "resolvida", "resolvidas")} na semana`,
      ],
    });
    secoes.push({
      titulo: "O que mudou em preço, repasse e cobrança",
      itens: [],
      linhas: [
        ...s.mudancas.slice(0, MAXIMO_DE_MUDANCAS).map(linhaDaMudanca),
        ...(s.mudancas.length > MAXIMO_DE_MUDANCAS ? [`E mais ${s.mudancas.length - MAXIMO_DE_MUDANCAS}, na Auditoria`] : []),
        ...(s.mudancas.length ? [] : ["Nada mudou"]),
      ],
    });
  }
  const fecho = [
    ...(r.continuam === 1 ? ["Continua aberto 1 item já conhecido."] : r.continuam > 1 ? [`Continuam abertos ${r.continuam} itens já conhecidos.`] : []),
    ...(!partes && r.continuam === 0 ? ["Em dia: nada pede ação hoje."] : []),
  ];

  const html =
    `<div style="font-family:sans-serif;font-size:14px;line-height:1.5">` +
    secoes
      .map(
        (s) =>
          `<h3 style="font-size:15px;margin:16px 0 4px">${escapar(s.titulo)}</h3>` +
          s.itens
            .map(
              (i) =>
                `<p style="margin:8px 0"><strong>${escapar(cabecalho(i))}</strong><br>${escapar(`${i.houve} ${i.risco}`)}<br>Próximo passo: ${escapar(i.passo)}</p>`,
            )
            .join("") +
          (s.linhas.length ? `<ul>${s.linhas.map((l) => `<li>${escapar(l)}</li>`).join("")}</ul>` : ""),
      )
      .join("") +
    fecho.map((f) => `<p>${escapar(f)}</p>`).join("") +
    `<p><a href="${escapar(link)}">Abrir o Financeiro</a></p><p>${ASSINATURA}</p></div>`;
  const texto = [
    ...secoes.flatMap((s) => [
      s.titulo.toUpperCase(),
      ...s.itens.flatMap((i) => [cabecalho(i), `${i.houve} ${i.risco}`, `Próximo passo: ${i.passo}`, ""]),
      ...(s.linhas.length ? [...s.linhas.map((l) => `- ${l}`), ""] : []),
    ]),
    ...fecho,
    `Abrir o Financeiro: ${link}`,
    ASSINATURA,
  ].join("\n");
  return { assunto, html, texto };
}
