import { afterEach, describe, expect, it, vi } from "vitest";
import { ErroMotor, MENSAGEM_SEM_SUPORTE, aparelhoSuportaLeitura, carregarMotor } from "./motorPostural";

describe("aparelhoSuportaLeitura", () => {
  afterEach(() => vi.restoreAllMocks());

  it("valida o módulo mínimo de SIMD, que o Node aceita", () => {
    const validar = vi.spyOn(WebAssembly, "validate");
    expect(aparelhoSuportaLeitura()).toBe(true);
    const bytes = validar.mock.calls[0][0] as Uint8Array;
    expect([...bytes.slice(0, 4)]).toEqual([0, 97, 115, 109]); // "\0asm"
    expect([...bytes]).toContain(253); // o prefixo das instruções SIMD
  });

  it("sem SIMD, recusa com a mensagem de aparelho sem suporte, não a de internet", async () => {
    vi.spyOn(WebAssembly, "validate").mockReturnValue(false);
    expect(aparelhoSuportaLeitura()).toBe(false);
    const erro = await carregarMotor().catch((e: unknown) => e);
    expect(erro).toBeInstanceOf(ErroMotor);
    expect((erro as Error).message).toBe(MENSAGEM_SEM_SUPORTE);
    expect(MENSAGEM_SEM_SUPORTE).toMatch(/outro aparelho/);
    expect(MENSAGEM_SEM_SUPORTE).not.toMatch(/internet/);
  });
});
