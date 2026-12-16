import { describe, expect, it } from "vitest";
import {
  academiasDoFinanceiro,
  avisoDoBloqueio,
  filtrarAcademias,
  receitaDaArkefit,
  separarSaldos,
  type CobrancaB2bDoFinanceiro,
  type OrganizacaoDoFinanceiro,
} from "./financeiroArkefit";

const HOJE = "2026-12-16";
const org = (o: Partial<OrganizacaoDoFinanceiro> & { id: string }): OrganizacaoDoFinanceiro => ({
  nome: o.id,
  ficticia: false,
  status: "ativo",
  plano_b2b: "pro",
  parceira: false,
  metodo_direto: false,
  valor_mensal_b2b: null,
  repasse_tipo: "fixo",
  repasse_valor: 45,
  cobranca_conta_academia: true,
  ...o,
});
const cobranca = (c: Partial<CobrancaB2bDoFinanceiro> & { organization_id: string }): CobrancaB2bDoFinanceiro => ({
  id: `${c.organization_id}-${c.vencimento}`,
  valor: 297,
  descricao: null,
  status: "pendente",
  vencimento: HOJE,
  ...c,
});
const montar = (orgs: OrganizacaoDoFinanceiro[], cobrancas: CobrancaB2bDoFinanceiro[] = []) =>
  academiasDoFinanceiro(orgs, { pro: 297 }, cobrancas, HOJE);

describe("academias do Financeiro", () => {
  it("deixa fora a demonstração, a parceira, a venda direta e a encerrada", () => {
    const lista = montar([
      org({ id: "real" }),
      org({ id: "demo", ficticia: true }),
      org({ id: "parceira", parceira: true }),
      org({ id: "direto", metodo_direto: true }),
      org({ id: "saiu", status: "cancelado" }),
    ]);
    expect(lista.map((a) => a.id)).toEqual(["real"]);
  });

  it("vencer hoje ainda não é atraso; ontem é, pela cobrança mais antiga e com a soma do vencido", () => {
    const [a] = montar([org({ id: "a" })], [cobranca({ organization_id: "a" })]);
    expect(a).toMatchObject({ pagamento: "em_dia", diasDeAtraso: 0, emAtraso: 0 });
    const [b] = montar(
      [org({ id: "b" })],
      [
        cobranca({ organization_id: "b", vencimento: "2026-12-15", valor: 0.1 }),
        cobranca({ organization_id: "b", vencimento: "2026-12-12", status: "atrasado", valor: 0.2 }),
        cobranca({ organization_id: "b", vencimento: "2026-11-01", status: "confirmado" }),
      ],
    );
    expect(b).toMatchObject({ pagamento: "atrasada", diasDeAtraso: 4, emAtraso: 0.3 });
  });

  it("o valor negociado vence o do plano, e zero é isenta, não sem preço", () => {
    const porId = Object.fromEntries(
      montar([
        org({ id: "negociada", valor_mensal_b2b: 200 }),
        org({ id: "isenta", valor_mensal_b2b: 0 }),
        org({ id: "semPreco", plano_b2b: "outro" }),
        org({ id: "plano" }),
      ]).map((a) => [a.id, [a.mensalidade, a.pagamento, a.pendente]]),
    );
    expect(porId).toEqual({
      negociada: [200, "sem_cobranca", true],
      isenta: [0, "isenta", false],
      semPreco: [null, "sem_preco", true],
      plano: [297, "sem_cobranca", true],
    });
  });

  it("filtra por pendência, por conta e pelo nome sem acento", () => {
    const lista = montar([
      org({ id: "1", nome: "Saúde Total", valor_mensal_b2b: 0 }),
      org({ id: "2", nome: "Corpo", valor_mensal_b2b: 0, cobranca_conta_academia: false }),
    ]);
    expect(filtrarAcademias(lista, "todas", "saude").map((a) => a.id)).toEqual(["1"]);
    expect(filtrarAcademias(lista, "pendencia", "").map((a) => a.id)).toEqual(["2"]);
    expect(filtrarAcademias(lista, "conectar", "").map((a) => a.id)).toEqual(["2"]);
  });

  it("o bloqueio começa no 8º dia, como no banco", () => {
    expect(avisoDoBloqueio(1)).toBe("Bloqueia a equipe em 7 dias.");
    expect(avisoDoBloqueio(7)).toBe("Hoje é o último dia antes do bloqueio da equipe.");
    expect(avisoDoBloqueio(8)).toBe("A equipe já está com o painel bloqueado.");
  });
});

describe("receita e saldos", () => {
  it("separa o Método da mensalidade sem sobrar centavo", () => {
    expect(receitaDaArkefit([{ mes: "2026-12-01", repasse_arke: 0.3, liquido_b2b: 0.1 }])).toEqual([
      { mes: "2026-12-01", metodo: 0.2, mensalidades: 0.1, total: 0.3 },
    ]);
  });

  it("não mistura o dinheiro da ArkeFit com o das academias", () => {
    const conta = (organization_id: string | null, tipo: string, saldo_centavos: number) => ({
      conta_id: `${organization_id}-${tipo}`,
      organization_id,
      organizacao: organization_id,
      tipo,
      saldo_centavos,
    });
    const r = separarSaldos([conta(null, "saldo_provedor", 1000), conta(null, "receita_metodo", -900), conta("a", "saldo_provedor", 500), conta("b", "saldo_provedor", 70)]);
    expect([r.totalArkefit, r.totalAcademias]).toEqual([1000, 570]);
    expect(r.academias.map((a) => a.nome)).toEqual(["a", "b"]);
  });
});
