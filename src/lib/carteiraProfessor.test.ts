import { describe, expect, it } from "vitest";
import { ordenarCarteira, sinaisDoAluno, type AlunoDaCarteira } from "./carteiraProfessor";

// Meio-dia de 08/12/2026 em Brasília.
const AGORA = new Date("2026-12-08T15:00:00Z");
const base: AlunoDaCarteira = { id: "a", nome: "Ana", treino: { desde: "2026-12-01", ate: null }, ultimoTreino: "2026-12-07", tarefas: [] };
const chaves = (a: AlunoDaCarteira) => sinaisDoAluno(a, AGORA).map((s) => s.chave);

describe("sinaisDoAluno", () => {
  it("aluno em dia não acende nada", () => {
    expect(chaves(base)).toEqual([]);
  });
  it("sem treino ativo não fala de ficha nem de frequência", () => {
    expect(chaves({ ...base, treino: null, ultimoTreino: null })).toEqual(["sem_treino"]);
  });
  it("ficha vencida ontem acende; vencendo hoje, não", () => {
    expect(chaves({ ...base, treino: { desde: "2026-11-01", ate: "2026-12-07" } })).toEqual(["ficha_vencida"]);
    expect(chaves({ ...base, treino: { desde: "2026-11-01", ate: "2026-12-08" } })).toEqual([]);
  });
  it("ficha com mais de 90 dias, e a vencida não repete o sinal", () => {
    expect(chaves({ ...base, treino: { desde: "2026-09-08", ate: null } })).toEqual(["ficha_antiga"]);
    expect(chaves({ ...base, treino: { desde: "2026-09-09", ate: null } })).toEqual([]);
    expect(chaves({ ...base, treino: { desde: "2026-01-01", ate: "2026-12-01" } })).toEqual(["ficha_vencida"]);
  });
  it("7 dias sem treinar acende, 6 não; nunca treinou também", () => {
    expect(sinaisDoAluno({ ...base, ultimoTreino: "2026-12-01" }, AGORA)[0].rotulo).toBe("7 dias sem treinar");
    expect(chaves({ ...base, ultimoTreino: "2026-12-02" })).toEqual([]);
    expect(chaves({ ...base, ultimoTreino: null })).toEqual(["sem_treinar"]);
  });
  it("dor, Check de Rota e tarefas atrasadas", () => {
    const a = {
      ...base,
      tarefas: [
        { tipo: "dor", sla_prazo: "2026-12-08T10:00:00Z" },
        { tipo: "ajuste_plano", sla_prazo: "2026-12-09T10:00:00Z" },
        { tipo: "outro", sla_prazo: "2026-12-01T10:00:00Z" },
      ],
    };
    const s = sinaisDoAluno(a, AGORA);
    expect(s.map((x) => x.chave)).toEqual(["dor", "check_rota", "atrasada"]);
    expect(s[2].rotulo).toBe("2 tarefas atrasadas");
  });
});

describe("ordenarCarteira", () => {
  it("quem mais pede atenção primeiro, empate pelo nome", () => {
    const linhas = ordenarCarteira(
      [
        { ...base, id: "1", nome: "Bruno" },
        { ...base, id: "2", nome: "Carla", treino: null },
        { ...base, id: "3", nome: "Alice" },
        { ...base, id: "4", nome: "Davi", tarefas: [{ tipo: "dor", sla_prazo: "2026-12-10T00:00:00Z" }] },
      ],
      AGORA,
    );
    expect(linhas.map((l) => l.nome)).toEqual(["Davi", "Carla", "Alice", "Bruno"]);
  });
});
