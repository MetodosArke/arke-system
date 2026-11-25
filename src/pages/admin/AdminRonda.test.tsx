import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { ColunaFases } from "@/components/admin/ronda/ColunaFases";
import { ColunaPessoas } from "@/components/admin/ronda/ColunaPessoas";
import type { ItemRonda } from "./AdminRonda";

const item = (fase: ItemRonda["fase"], feito: boolean, extra: Partial<ItemRonda> = {}): ItemRonda => ({
  id: crypto.randomUUID(),
  fase,
  aluno_id: "a",
  lead_id: null,
  tarefa_id: null,
  responsavel_id: null,
  motivo: "m",
  feito_em: feito ? "2026-11-25T10:00:00Z" : null,
  nome: "Maria",
  telefone: null,
  email: null,
  nascimento: null,
  situacao: null,
  metodo: false,
  ultimo_acesso: null,
  proximo_vencimento: null,
  ...extra,
});

describe("Ronda Diária: coluna de fases", () => {
  it("mostra feitos / total por fase e o objetivo do dia", () => {
    render(<ColunaFases itens={[item("faltoso", true), item("faltoso", false), item("aniversario", true)]} fase={null} aoEscolher={() => {}} />);
    expect(screen.getByText("Objetivo do dia")).toBeTruthy();
    expect(screen.getByText("2 de 3")).toBeTruthy();
    expect(screen.getByRole("button", { name: /Faltosos 1 \/ 2/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Aniversariantes 1 \/ 1, fechada/ })).toBeTruthy();
  });
});

describe("Ronda Diária: coluna de pessoas", () => {
  it("mostra a etiqueta do Método e da inadimplência, e nada para quem está em dia", () => {
    render(
      <ColunaPessoas
        itens={[
          item("risco", false, { id: "1", nome: "Ana", metodo: true }),
          item("risco", false, { id: "2", nome: "Bia", situacao: "inadimplente" }),
          item("risco", false, { id: "3", nome: "Caio", situacao: "em_dia" }),
        ]}
        item={null}
        aoEscolher={() => {}}
      />,
    );
    expect(screen.getByText("Método")).toBeTruthy();
    expect(screen.getByText("Inadimplente")).toBeTruthy();
    expect(screen.queryByText("Em dia")).toBeNull();
  });
});
