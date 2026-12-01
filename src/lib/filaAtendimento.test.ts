import { describe, expect, it } from "vitest";
import { CATEGORIA_DO_TIPO, FILTROS_PADRAO, contarPorCategoria, filtrarSemCategoria, noPrazo } from "./filaAtendimento";
import { TAREFAS_DE_SAUDE } from "./acessoPainel";

// Quarta-feira, 02/12/2026, 10h em Brasília.
const agora = new Date("2026-12-02T10:00:00-03:00");

const base = {
  tipo: "cobranca" as const,
  prioridade: "media" as const,
  status: "aberta" as const,
  responsavel_id: null as string | null,
  sla_prazo: "2026-12-02T18:00:00-03:00",
  aluno_id: "a1" as string | null,
};
const nomes: Record<string, string> = { a1: "João Ávila", a2: "Maria" };
const ctx = { userId: "u1", nomeDoAluno: (id: string) => nomes[id], agora };

describe("fila de atendimento", () => {
  it("a categoria Saúde é exatamente a lista de tarefa_de_saude()", () => {
    const saude = Object.entries(CATEGORIA_DO_TIPO).filter(([, c]) => c === "saude").map(([t]) => t).sort();
    expect(saude).toEqual([...TAREFAS_DE_SAUDE].sort());
  });

  it("prazo: vencida, hoje e esta semana pela data de Brasília", () => {
    expect(noPrazo("2026-12-02T09:00:00-03:00", "vencida", agora)).toBe(true);
    expect(noPrazo("2026-12-02T23:30:00-03:00", "hoje", agora)).toBe(true); // 02:30 UTC do dia 3
    expect(noPrazo("2026-12-03T00:30:00-03:00", "hoje", agora)).toBe(false);
    expect(noPrazo("2026-12-05T20:00:00-03:00", "semana", agora)).toBe(true); // sábado
    expect(noPrazo("2026-12-06T08:00:00-03:00", "semana", agora)).toBe(false); // domingo seguinte
  });

  it("responsável, busca sem acento e contagem", () => {
    const ts = [
      { ...base, responsavel_id: "u1" },
      { ...base, tipo: "dor" as const, aluno_id: "a2" },
      { ...base, tipo: "inercia" as const, responsavel_id: "u2", aluno_id: null },
    ];
    expect(filtrarSemCategoria(ts, { ...FILTROS_PADRAO, responsavel: "eu" }, ctx)).toHaveLength(1);
    expect(filtrarSemCategoria(ts, { ...FILTROS_PADRAO, responsavel: "ninguem" }, ctx)).toHaveLength(1);
    expect(filtrarSemCategoria(ts, { ...FILTROS_PADRAO, responsavel: "u2" }, ctx)[0].tipo).toBe("inercia");
    expect(filtrarSemCategoria(ts, { ...FILTROS_PADRAO, busca: "avila" }, ctx)).toHaveLength(1);
    expect(contarPorCategoria(ts)).toMatchObject({ cobranca: 1, saude: 1, inercia: 1, risco: 0 });
  });
});
