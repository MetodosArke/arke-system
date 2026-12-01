import { describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { KanbanRonda } from "@/components/admin/ronda/KanbanRonda";
import { NumerosHoje } from "@/components/admin/ronda/NumerosHoje";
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
  temperatura: null,
  ...extra,
});

const kanban = (itens: ItemRonda[]) =>
  render(<KanbanRonda itens={itens} scripts={new Map([["lead_novo", { texto: "Oi, {primeiro_nome}! Aqui é da {academia}." }]])} academia="Ponto Alto" aoAbrir={() => {}} />);

describe("Ronda Diária: kanban", () => {
  it("uma coluna por grupo, com feitos / total", () => {
    kanban([item("faltoso", true), item("faltoso", false), item("aniversario", true), item("retorno", false)]);
    expect(screen.getByRole("region", { name: "Fidelização: 2 de 3 feitos" })).toBeTruthy();
    expect(screen.getByRole("region", { name: "Retornos: 0 de 1 feitos" })).toBeTruthy();
    expect(screen.getByRole("region", { name: "Interessados: 0 de 0 feitos" })).toBeTruthy();
  });

  it("o cartão do interessado mostra a temperatura e o WhatsApp com o script; o do aluno, a etiqueta e nenhuma temperatura", () => {
    kanban([
      item("lead_novo", false, { id: "1", nome: "Ana Souza", aluno_id: null, lead_id: "l", telefone: "(11) 98888-7777", temperatura: { pontos: 72, faixa: "quente" } }),
      item("risco", true, { id: "2", nome: "Bia", metodo: true, situacao: "inadimplente", temperatura: { pontos: 10, faixa: "fria" } }),
    ]);
    const ana = screen.getByRole("article", { name: "Ana Souza" });
    expect(within(ana).getByText("Quente")).toBeTruthy();
    const link = within(ana).getByRole("link", { name: /WhatsApp de Ana Souza/ }) as HTMLAnchorElement;
    expect(link.href).toBe(`https://wa.me/5511988887777?text=${encodeURIComponent("Oi, Ana! Aqui é da Ponto Alto.")}`);
    const bia = screen.getByRole("article", { name: "Bia" });
    expect(within(bia).queryByText("Fria")).toBeNull();
    expect(within(bia).getByText("Método")).toBeTruthy();
    expect(within(bia).getByText("Inadimplente")).toBeTruthy();
    expect(within(bia).getByText("Contatado")).toBeTruthy();
    expect(within(bia).getByText("Sem telefone")).toBeTruthy();
  });
});

describe("Ronda Diária: números de hoje", () => {
  it("o objetivo em anel, os canais, o funil de 30 dias e os retornos", () => {
    render(
      <NumerosHoje
        itens={[{ feito_em: "x" }, { feito_em: null }, { feito_em: null }, { feito_em: "y" }]}
        contatos={[{ canal: "whatsapp" }, { canal: "whatsapp" }, { canal: "ligacao" }]}
        retornos={{ hoje: 2, amanha: 5 }}
        numeros30={{
          isLoading: false,
          isError: false,
          isFetching: false,
          refetch: () => {},
          data: {
            funil: { novos: 10, experimental: 4, matriculados: 2 },
            matriculas: 2,
            dias_ate_matricula: 6,
            objetivo: { total: 0, feitos: 0 },
            contatos_por_dia: [],
            por_pessoa: [],
            motivos_perda: [],
            objecoes: [],
            origens: [],
          },
        }}
      />,
    );
    expect(screen.getByRole("img", { name: "Objetivo do dia: 2 de 4 feitos, 50%" })).toBeTruthy();
    expect(screen.getByRole("region", { name: "Contatos do dia por canal: 3" })).toBeTruthy();
    expect(screen.getByText("4 · 40%")).toBeTruthy();
    expect(screen.getByText("2 · 50%")).toBeTruthy();
    expect(screen.getByText("5")).toBeTruthy();
  });

  it("a conversão que não carregou mostra o erro, e não zero", () => {
    render(<NumerosHoje itens={[]} contatos={[]} retornos={{ hoje: 0, amanha: 0 }} numeros30={{ isLoading: false, isError: true, isFetching: false, refetch: () => {} }} />);
    expect(screen.getByText(/Não foi possível carregar a conversão/)).toBeTruthy();
  });
});
