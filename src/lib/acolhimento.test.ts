import { describe, expect, it, vi } from "vitest";
import { destinoDoAcolhimento, enviarAnamnese, type GravadorAnamnese } from "./acolhimento";

type Linha = { aluno_id: string; dores_lesoes: string };
const linha: Linha = { aluno_id: "a1", dores_lesoes: "joelho" };

function gravador(inclusao: { code?: string; message: string } | null, alteradas: unknown[] | null = []) {
  const g: GravadorAnamnese<Linha> = {
    inserir: vi.fn(async () => ({ error: inclusao })),
    completarSeAberta: vi.fn(async () => ({ data: alteradas, error: null })),
  };
  return g;
}

describe("enviarAnamnese", () => {
  it("aluno sem anamnese: inclui", async () => {
    const g = gravador(null);
    await expect(enviarAnamnese(linha, g)).resolves.toBe("gravada");
    expect(g.completarSeAberta).not.toHaveBeenCalled();
  });

  it("anamnese aberta (sem conclusão): completa", async () => {
    const g = gravador({ code: "23505", message: "duplicate key" }, [{ id: "x" }]);
    await expect(enviarAnamnese(linha, g)).resolves.toBe("completada");
  });

  it("anamnese concluída: não sobrescreve e avisa que já existia", async () => {
    const g = gravador({ code: "23505", message: "duplicate key" }, []);
    await expect(enviarAnamnese(linha, g)).resolves.toBe("ja_existia");
  });

  it("outro erro na inclusão é erro, e não tenta alterar", async () => {
    const g = gravador({ code: "42501", message: "permission denied" });
    await expect(enviarAnamnese(linha, g)).rejects.toMatchObject({ code: "42501" });
    expect(g.completarSeAberta).not.toHaveBeenCalled();
  });

  it("erro ao completar é erro", async () => {
    const g = gravador({ code: "23505", message: "duplicate key" });
    g.completarSeAberta = async () => ({ data: null, error: { message: "rede" } });
    await expect(enviarAnamnese(linha, g)).rejects.toMatchObject({ message: "rede" });
  });
});

describe("destinoDoAcolhimento: o portão do Método", () => {
  const base = {
    simulado: false,
    consentimentoSaudeRetirado: false,
    rolesLoaded: true,
    alunoId: "a1",
    metodoArkeAtivo: true,
    anamneseCompleta: false as boolean | null,
    consentimentoLgpdAceito: false as boolean | null,
    mensalidadeEmAberto: false as boolean | undefined,
  };

  it("sem acolhimento e em dia: vai ao acolhimento", () => {
    expect(destinoDoAcolhimento(base)).toBe("acolhimento");
  });

  it("mensalidade vencida vem antes do questionário: o app abre e a home mostra a cobrança", () => {
    expect(destinoDoAcolhimento({ ...base, mensalidadeEmAberto: true })).toBe("seguir");
    expect(destinoDoAcolhimento({ ...base, anamneseCompleta: true, mensalidadeEmAberto: true })).toBe("seguir");
  });

  it("enquanto não sabe da mensalidade, espera", () => {
    expect(destinoDoAcolhimento({ ...base, mensalidadeEmAberto: undefined })).toBe("esperar");
  });

  it("anamnese desconhecida (leitura falha) não manda de volta ao acolhimento", () => {
    expect(destinoDoAcolhimento({ ...base, anamneseCompleta: null })).toBe("seguir");
  });

  it("anamnese antiga sem o termo vigente: o consentimento", () => {
    expect(destinoDoAcolhimento({ ...base, anamneseCompleta: true, consentimentoLgpdAceito: false })).toBe("consentimento");
    expect(destinoDoAcolhimento({ ...base, anamneseCompleta: true, consentimentoLgpdAceito: true })).toBe("seguir");
  });

  it("sem Método, simulado ou com o consentimento retirado: segue", () => {
    expect(destinoDoAcolhimento({ ...base, metodoArkeAtivo: false })).toBe("seguir");
    expect(destinoDoAcolhimento({ ...base, simulado: true })).toBe("seguir");
    expect(destinoDoAcolhimento({ ...base, consentimentoSaudeRetirado: true })).toBe("seguir");
    expect(destinoDoAcolhimento({ ...base, rolesLoaded: false })).toBe("seguir");
  });
});
