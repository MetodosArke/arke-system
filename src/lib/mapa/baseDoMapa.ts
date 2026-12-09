import { calcularMapa, type Faixa } from "./calculo";
import { PERFIS, PERGUNTAS, PILARES, type Perfil, type Pilar } from "./conteudo";
import type { Respostas } from "./calculo";

/**
 * A base da academia pelos olhos do Mapa (BI por perfil, 08/12/2026; peça 4 do
 * mapa EcoMQV × ArkeFit): quantos alunos estão em cada perfil, cada pilar por
 * faixa, as dores por região e as listas para agir. Regra pura: a tela traz o
 * último Mapa de cada aluno e o último Check de Rota, pelo RLS de quem pede.
 */

export type MapaDoAluno = {
  alunoId: string;
  nome: string;
  respondidoEm: string; // AAAA-MM-DD
  respostas: Respostas;
  /** O desfecho do último Check de Rota deste Mapa, se houve. */
  ultimoDesfecho: "ajuste" | "segue" | "indicacao" | null;
};

export type BaseDoMapa = {
  mapeados: number;
  perfis: { perfil: Perfil; total: number }[];
  pilares: { pilar: Pilar; faixas: Record<Faixa, number> }[];
  dores: { regiao: string; total: number }[];
  listas: {
    indicam: { alunoId: string; nome: string }[];
    pedemAjuste: { alunoId: string; nome: string }[];
    refazerMapa: { alunoId: string; nome: string; dias: number }[];
  };
};

/** Mapa com mais de 90 dias pede um novo (a Consulta do Bem-Estar). */
export const DIAS_NOVO_MAPA = 90;

const REGIOES = PERGUNTAS.find((p) => p.n === 24)!.opcoes;

const dias = (de: string, ate: string) => Math.round((Date.parse(`${ate}T12:00:00Z`) - Date.parse(`${de}T12:00:00Z`)) / 86_400_000);

export function baseDoMapa(mapas: MapaDoAluno[], hoje: string): BaseDoMapa {
  const contPerfil = new Map<Perfil, number>();
  const contDor = new Map<number, number>();
  const pilares = PILARES.map((pilar) => ({ pilar, faixas: { em_dia: 0, atencao: 0, prioridade: 0, cuidado: 0 } as Record<Faixa, number> }));
  const listas: BaseDoMapa["listas"] = { indicam: [], pedemAjuste: [], refazerMapa: [] };

  for (const m of mapas) {
    const r = calcularMapa(m.respostas);
    // O perfil principal, para a soma fechar no total de mapeados.
    const principal = r.perfis[0];
    if (principal) contPerfil.set(principal, (contPerfil.get(principal) ?? 0) + 1);
    for (const p of pilares) {
      const f = r.pilares[p.pilar].faixa;
      if (f) p.faixas[f]++;
    }
    const nivelDor = Array.isArray(m.respostas["23"]) ? (m.respostas["23"] as number[])[0] ?? 0 : 0;
    if (nivelDor > 0 && Array.isArray(m.respostas["24"])) {
      for (const o of m.respostas["24"] as number[]) if (o < REGIOES.length - 1) contDor.set(o, (contDor.get(o) ?? 0) + 1);
    }
    const quem = { alunoId: m.alunoId, nome: m.nome };
    if (m.ultimoDesfecho === "indicacao") listas.indicam.push(quem);
    if (m.ultimoDesfecho === "ajuste") listas.pedemAjuste.push(quem);
    const d = dias(m.respondidoEm, hoje);
    if (d > DIAS_NOVO_MAPA) listas.refazerMapa.push({ ...quem, dias: d });
  }

  const porNome = (a: { nome: string }, b: { nome: string }) => a.nome.localeCompare(b.nome, "pt-BR");
  listas.indicam.sort(porNome);
  listas.pedemAjuste.sort(porNome);
  listas.refazerMapa.sort((a, b) => b.dias - a.dias);

  return {
    mapeados: mapas.length,
    perfis: PERFIS.map((perfil) => ({ perfil, total: contPerfil.get(perfil) ?? 0 })).sort((a, b) => b.total - a.total),
    pilares,
    dores: [...contDor.entries()].map(([o, total]) => ({ regiao: REGIOES[o], total })).sort((a, b) => b.total - a.total),
    listas,
  };
}
