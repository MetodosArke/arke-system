// O aviso D-3 da pré-consulta do Método (01/12/2026), sem Deno e sem
// Supabase, para o teste do app exercitar o código real.
//
// Quem recebe o banco decide em `alunos_para_aviso_preconsulta()`: a consulta
// marcada que começa em até 3 dias, sem o aviso ainda, do aluno do Método (a
// academia fictícia fica de fora). Aqui fica o texto.
//
// A tela bloqueada do celular é pública: o aviso no celular não diz o nome
// da consulta nem do mentor, só que há uma consulta para preparar. O toque
// abre o app, nunca um link de fora. O detalhe (o nome e a hora) vai no
// e-mail. O tom é o do produto: convite, sem cobrança.

export const AVISO_PUSH_PRECONSULTA = {
  title: "Sua consulta está chegando",
  body: "Prepare a sua consulta no app: leva poucos minutos. Toque para abrir.",
  url: "/#/app",
  tag: "metodo-preconsulta",
};

/** O tópico do push (até 32 caracteres): com o aparelho desligado, fica só o último. */
export const TOPICO_PUSH_PRECONSULTA = "metodopreconsulta";

/** A janela do envio, em Brasília: das 8h às 20h. */
export const HORARIO_DO_AVISO = { inicio: 8, fim: 20 };

const HORA = new Intl.DateTimeFormat("en-US", { timeZone: "America/Sao_Paulo", hour: "2-digit", hourCycle: "h23" });

export function horaBrasilia(momento: Date): number {
  return Number(HORA.format(momento));
}

export function dentroDoHorario(hora: number): boolean {
  return hora >= HORARIO_DO_AVISO.inicio && hora < HORARIO_DO_AVISO.fim;
}

const NOME_CONSULTA: Record<string, string> = {
  primeira: "1ª consulta (diagnóstico)",
  revisao_30: "revisão de 30 dias",
  revisao_60: "revisão de 60 dias",
  transformacao_90: "transformação de 90 dias",
  periodica: "consulta periódica",
};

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

export function emailDaPreconsulta(o: { nome: string; tipo: string; marcadaPara: string; link: string }): { assunto: string; html: string; texto: string } {
  const quem = o.nome.trim().split(/\s+/)[0] ?? "";
  const abertura = quem ? `Olá, ${quem}.` : "Olá.";
  const consulta = NOME_CONSULTA[o.tipo] ?? "consulta";
  const assunto = "Prepare a sua consulta do Método ARKE";
  const paragrafos = [
    `A sua ${consulta} com o mentor ARKE é ${quandoPorExtenso(o.marcadaPara)}.`,
    "Para o seu mentor chegar sabendo como foi o caminho, prepare a consulta no app: atualize o peso, refaça a leitura postural se quiser e responda 5 perguntas rápidas, como \"Como está sendo seguir seu plano?\".",
    "Leva poucos minutos, e o que você responder fica só com o seu mentor.",
  ];
  const botao = "Preparar a consulta";
  const texto = [abertura, "", ...paragrafos, "", `${botao}: ${o.link}`].join("\n");
  const html = `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#111;line-height:1.5">
  <p>${escapar(abertura)}</p>
  ${paragrafos.map((p) => `<p>${escapar(p)}</p>`).join("\n  ")}
  <p><a href="${escapar(o.link)}" style="display:inline-block;background:#111;color:#fff;padding:9px 16px;border-radius:8px;text-decoration:none">${escapar(botao)}</a></p>
</div>`;
  return { assunto, html, texto };
}
