import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const push = { pushStatus: "idle" as string, isSupported: true, requestPushPermission: vi.fn(async () => true) };
const simulado = { valor: false };
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: { id: "u1" }, planoAluno: "integrado" }) }));
vi.mock("@/components/PushNotificationManager", () => ({ usePushContext: () => push }));
vi.mock("@/lib/impersonation", () => ({ emPerfilSimulado: () => simulado.valor }));
vi.mock("@/lib/avisosDoAparelho", () => ({ esquecerAvisosDesteAparelho: vi.fn(async () => undefined) }));

import { CartaoDosAvisos } from "./CartaoDosAvisos";

describe("o cartão dos avisos na home", () => {
  beforeEach(() => {
    localStorage.clear();
    push.pushStatus = "idle";
    push.isSupported = true;
    simulado.valor = false;
  });
  afterEach(cleanup);

  it("convida, e o botão pede a permissão", async () => {
    render(<CartaoDosAvisos />);
    expect(screen.getByText("Ative os avisos para não perder o recado do seu mentor.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Ativar avisos" }));
    await waitFor(() => expect(push.requestPushPermission).toHaveBeenCalled());
  });

  it("some com a permissão concedida", () => {
    push.pushStatus = "granted";
    const { container } = render(<CartaoDosAvisos />);
    expect(container.textContent).toBe("");
  });

  it("some quando o aluno dispensa, e continua sumido na volta", () => {
    const { container } = render(<CartaoDosAvisos />);
    fireEvent.click(screen.getByRole("button", { name: "Agora não" }));
    expect(container.textContent).toBe("");
    cleanup();
    const outra = render(<CartaoDosAvisos />);
    expect(outra.container.textContent).toBe("");
  });

  it("permissão negada: explica como liberar, sem botão de ativar", () => {
    push.pushStatus = "denied";
    render(<CartaoDosAvisos />);
    expect(screen.getByText(/configurações do navegador/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Ativar avisos" })).toBeNull();
  });

  it("navegador sem suporte: o cartão não aparece (o Perfil explica)", () => {
    push.isSupported = false;
    push.pushStatus = "unsupported";
    const { container } = render(<CartaoDosAvisos />);
    expect(container.textContent).toBe("");
  });

  it("perfil simulado: nunca aparece", () => {
    simulado.valor = true;
    const { container } = render(<CartaoDosAvisos />);
    expect(container.textContent).toBe("");
  });
});
