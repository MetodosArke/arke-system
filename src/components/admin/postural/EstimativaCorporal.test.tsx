import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const leitura: { data: unknown; error: unknown } = { data: [], error: null };
const upsert = vi.fn();
const interruptor = { ligado: false };
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    rpc: () => Promise.resolve({ data: interruptor.ligado, error: null }),
    from: () => ({
      select: () => ({ eq: () => ({ limit: () => Promise.resolve(leitura) }) }),
      upsert: (...a: unknown[]) => {
        upsert(...a);
        return { select: () => Promise.resolve({ data: [{ id: "c1" }], error: null }) };
      },
    }),
  },
}));

import { EstimativaCorporal } from "./EstimativaCorporal";

const wrap = (ui: ReactNode) =>
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{ui}</QueryClientProvider>);

// Altura do corpo 1000 px para 172 cm; larguras e profundidades em pixels de um corpo comum.
const vista = (pescoco: number, cintura: number, quadril: number) => ({
  alturaPx: 1000,
  pxPorCm: 1000 / 172,
  locais: { pescoco: { px: pescoco, cm: null }, cintura: { px: cintura, cm: null }, quadril: { px: quadril, cm: null } },
});
const silhueta = {
  altura_cm: 172,
  peso_kg: 80,
  sexo: "masculino",
  por_vista: { frente: vista(82, 200, 210), perfil_direito: vista(82, 140, 150) },
};

describe("EstimativaCorporal: a estimativa e a fita, só para a equipe", () => {
  beforeEach(() => {
    leitura.data = [];
    leitura.error = null;
    upsert.mockClear();
    interruptor.ligado = false;
  });

  it("mostra a faixa, as massas, o selo de calibração e o aviso", async () => {
    wrap(<EstimativaCorporal leituraId="l1" organizationId="o1" silhueta={silhueta} />);
    expect(await screen.findByText(/Gordura corporal: entre \d+% e \d+%/)).toBeTruthy();
    expect(screen.getByText(/Massa gorda:/)).toBeTruthy();
    expect(screen.getByText(/Massa magra:/)).toBeTruthy();
    expect(screen.getByText("Em calibração: só a equipe vê")).toBeTruthy();
    expect(screen.getByText(/Não substitui a avaliação física/)).toBeTruthy();
  });

  it("o selo muda para \"Visível para a pessoa\" com o interruptor ligado", async () => {
    interruptor.ligado = true;
    wrap(<EstimativaCorporal leituraId="l1" organizationId="o1" silhueta={silhueta} />);
    expect(await screen.findByText("Visível para a pessoa")).toBeTruthy();
    expect(screen.queryByText("Em calibração: só a equipe vê")).toBeNull();
  });

  it("sem os dados, diz o motivo em vez de um número", async () => {
    wrap(<EstimativaCorporal leituraId="l1" organizationId="o1" silhueta={null} />);
    expect(await screen.findByText(/Sem estimativa nesta leitura\. Informe a altura/)).toBeTruthy();
    expect(screen.queryByText(/Gordura corporal:/)).toBeNull();
  });

  it("mostra a diferença entre a estimativa e a fita já gravada", async () => {
    leitura.data = [{ pescoco_cm: null, cintura_cm: 80, quadril_cm: null, gordura_bio_pct: null }];
    wrap(<EstimativaCorporal leituraId="l1" organizationId="o1" silhueta={silhueta} />);
    expect(await screen.findByText(/Estimativa − fita: [+−]\d+,\d cm/)).toBeTruthy();
  });

  it("grava a fita com upsert por leitura e a versão da regra", async () => {
    wrap(<EstimativaCorporal leituraId="l1" organizationId="o1" silhueta={silhueta} />);
    const campo = await screen.findByLabelText(/Cintura/);
    await waitFor(() => expect((campo as HTMLInputElement).disabled).toBe(false));
    fireEvent.change(campo, { target: { value: "84,5" } });
    fireEvent.click(screen.getByRole("button", { name: "Guardar as medidas" }));
    await waitFor(() => expect(upsert).toHaveBeenCalledTimes(1));
    expect(upsert.mock.calls[0][0]).toMatchObject({ leitura_id: "l1", organization_id: "o1", versao_regra: "1", cintura_cm: 84.5, pescoco_cm: null });
    // O que a tela estimou vai junto, para o banco medir o erro.
    expect(upsert.mock.calls[0][0].estimada_cintura_cm).toBeGreaterThan(40);
    expect(upsert.mock.calls[0][0].estimada_gordura_pct).toBeGreaterThan(3);
    expect(upsert.mock.calls[0][1]).toEqual({ onConflict: "leitura_id" });
  });

  it("recusa valor fora da faixa e fita vazia, sem gravar", async () => {
    wrap(<EstimativaCorporal leituraId="l1" organizationId="o1" silhueta={silhueta} />);
    const guardar = await screen.findByRole("button", { name: "Guardar as medidas" });
    await waitFor(() => expect((guardar as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(guardar);
    expect(await screen.findByText("Preencha ao menos uma medida.")).toBeTruthy();
    fireEvent.change(screen.getByLabelText(/Cintura/), { target: { value: "500" } });
    fireEvent.click(screen.getByRole("button", { name: "Guardar as medidas" }));
    expect(await screen.findByText(/Cintura: use um valor entre 40 e 220/)).toBeTruthy();
    expect(upsert).not.toHaveBeenCalled();
  });

  it("consulta que falha mostra o erro, e não o formulário vazio", async () => {
    leitura.data = null;
    leitura.error = new Error("rede");
    wrap(<EstimativaCorporal leituraId="l1" organizationId="o1" silhueta={silhueta} />);
    expect(await screen.findByText(/Não foi possível carregar as medidas da fita/)).toBeTruthy();
  });
});
