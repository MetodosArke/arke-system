// Os avisos do dia a dia entre a equipe (mentor ou academia) e o aluno
// (11/12/2026), sem Deno e sem Supabase, para o teste do app exercitar o
// código real. Os gatilhos do banco põem cada acontecimento na fila
// `avisos_pendentes`, com o tipo e poucos dados; aqui fica o texto.
//
// A tela bloqueada do celular é pública: o aviso não traz nome, hora, valor
// nem saúde, só o que aconteceu e onde ver. O toque abre o app. O detalhe da
// consulta (o dia e a hora) vai no e-mail, como na pré-consulta.

export const TIPOS_DE_AVISO = [
  "consulta_marcada",
  "consulta_remarcada",
  "consulta_cancelada",
  "treino_novo",
  "dieta_nova",
  "avaliacao_lancada",
  "aula_cancelada",
  "aula_confirmada",
  "preconsulta_respondida",
  "checkin_enviado",
] as const;
export type TipoDeAviso = (typeof TIPOS_DE_AVISO)[number];

export type TextoDoAviso = { title: string; body: string; url: string };

const TEXTO: Record<TipoDeAviso, TextoDoAviso> = {
  consulta_marcada: { title: "Sua consulta foi marcada", body: "Toque para ver o dia e a hora no app.", url: "/#/app" },
  consulta_remarcada: { title: "Sua consulta mudou de horário", body: "Toque para ver o novo dia e hora no app.", url: "/#/app" },
  consulta_cancelada: { title: "Sua consulta foi cancelada", body: "O seu mentor vai combinar uma nova data com você.", url: "/#/app" },
  treino_novo: { title: "Seu treino novo está no app", body: "Toque para ver o treino.", url: "/#/app/treinos" },
  dieta_nova: { title: "Sua dieta nova está no app", body: "Toque para ver o plano alimentar.", url: "/#/app/dieta" },
  avaliacao_lancada: { title: "Sua avaliação física foi lançada", body: "Toque para ver a sua evolução.", url: "/#/app/evolucao" },
  aula_cancelada: { title: "Uma aula sua foi cancelada", body: "Toque para ver a sua agenda.", url: "/#/app/agenda" },
  aula_confirmada: { title: "Sua vaga na aula foi confirmada", body: "Você saiu da lista de espera. Toque para ver a agenda.", url: "/#/app/agenda" },
  preconsulta_respondida: { title: "Uma pré-consulta foi respondida", body: "Toque para ver na mentoria.", url: "/#/superadmin/mentoria" },
  checkin_enviado: { title: "Um check-in da semana chegou", body: "Toque para ver na mentoria.", url: "/#/superadmin/mentoria" },
};

export function ehTipoDeAviso(t: unknown): t is TipoDeAviso {
  return typeof t === "string" && (TIPOS_DE_AVISO as readonly string[]).includes(t);
}

/** O aviso no celular, com a etiqueta por acontecimento: o mesmo aviso repetido substitui o anterior. */
export function avisoDoCelular(tipo: TipoDeAviso, refId: string): TextoDoAviso & { tag: string } {
  return { ...TEXTO[tipo], tag: `${tipo}:${refId}` };
}

/** Só a consulta vai também por e-mail: tem dia e hora. */
export const VAI_POR_EMAIL: ReadonlySet<TipoDeAviso> = new Set(["consulta_marcada", "consulta_remarcada", "consulta_cancelada"]);

function escapar(texto: string): string {
  return texto.replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch]!);
}

/** "sexta-feira, 05/12, às 19h00", em Brasília. */
export function quandoPorExtenso(iso: string): string {
  const d = new Date(iso);
  const dia = d.toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "2-digit", timeZone: "America/Sao_Paulo" });
  const hora = d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" }).replace(":", "h");
  return `${dia}, às ${hora}`;
}

export function emailDaConsulta(o: { tipo: TipoDeAviso; nome: string; marcadaPara: string | null; link: string }): { assunto: string; html: string; texto: string } {
  const quem = o.nome.trim().split(/\s+/)[0] ?? "";
  const abertura = quem ? `Olá, ${quem}.` : "Olá.";
  const quando = o.marcadaPara ? quandoPorExtenso(o.marcadaPara) : null;
  const assunto =
    o.tipo === "consulta_cancelada" ? "Sua consulta do Método ARKE foi cancelada" : o.tipo === "consulta_remarcada" ? "Sua consulta do Método ARKE mudou de horário" : "Sua consulta do Método ARKE foi marcada";
  const paragrafos =
    o.tipo === "consulta_cancelada"
      ? ["A sua consulta com o mentor ARKE foi cancelada. O seu mentor vai combinar uma nova data com você pelo app."]
      : [
          quando ? `A sua consulta com o mentor ARKE ${o.tipo === "consulta_remarcada" ? "agora é" : "é"} ${quando}.` : "A sua consulta com o mentor ARKE foi marcada.",
          "O link da chamada e a preparação da consulta ficam no app.",
        ];
  const botao = "Abrir o app";
  const texto = [abertura, "", ...paragrafos, "", `${botao}: ${o.link}`].join("\n");
  const html = `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#111;line-height:1.5">
  <p>${escapar(abertura)}</p>
  ${paragrafos.map((p) => `<p>${escapar(p)}</p>`).join("\n  ")}
  <p><a href="${escapar(o.link)}" style="display:inline-block;background:#111;color:#fff;padding:9px 16px;border-radius:8px;text-decoration:none">${escapar(botao)}</a></p>
</div>`;
  return { assunto, html, texto };
}
