// Regra das pernas do razão de pagamentos (degrau 1 do motor próprio).
// Espelho exato de razao_lancar() no banco: mudou aqui, muda lá no mesmo PR.
// Spec: docs/superpowers/specs/2026-12-09-razao-pagamentos-design.md
// Sinal: positivo = débito, negativo = crédito. Toda chamada soma zero.

export type Evento = "emitida" | "confirmada" | "estornada" | "cancelada" | "taxa_ajuste";
export type Origem = "mensalidades" | "cobrancas_avulsas" | "pagamentos" | "cobrancas_b2b";
export type Cobranca = {
  origem: Origem;
  organizationId: string;
  valor: number;
  taxa: number | null;
  liquidoAcademia: number;
  repasseArke: number;
  conta: "academia" | "arkefit";
  foraDoProvedor: boolean;
  confirmadaAntes: boolean;
};
export type Perna = { dono: "academia" | "arkefit"; tipo: string; centavos: number };

/** Reais → centavos, num ponto só (espelho de razao_centavos()). */
export const centavos = (reais: number) => Math.round(reais * 100);

const receita = (o: Origem) =>
  o === "cobrancas_avulsas"
    ? "receita_avulsa"
    : o === "cobrancas_b2b"
      ? "receita_b2b"
      : o === "pagamentos"
        ? "receita_metodo"
        : "receita_mensalidade";
const inverter = (p: Perna[]) => p.map((x) => ({ ...x, centavos: -x.centavos }));
const sem0 = (p: Perna[]) => p.filter((x) => x.centavos !== 0);

export function pernas(c: Cobranca, e: Evento): Perna[] {
  const V = centavos(c.valor);
  const T = centavos(c.taxa ?? 0);

  if (e === "cancelada") {
    return c.confirmadaAntes ? pernas(c, "estornada") : inverter(pernas(c, "emitida"));
  }
  if (e === "estornada") return inverter([...pernas(c, "emitida"), ...pernas(c, "confirmada")]);

  if (c.origem === "cobrancas_b2b") {
    if (e === "emitida") return [];
    if (e === "taxa_ajuste") {
      return [
        { dono: "arkefit", tipo: "taxas_provedor", centavos: T },
        { dono: "arkefit", tipo: "saldo_provedor", centavos: -T },
      ];
    }
    return sem0([
      { dono: "arkefit", tipo: "saldo_provedor", centavos: V - T },
      { dono: "arkefit", tipo: "taxas_provedor", centavos: T },
      { dono: "arkefit", tipo: "receita_b2b", centavos: -V },
    ]);
  }

  // Pago fora do Asaas (dinheiro, maquininha): sem split nem taxa, seja qual for a conta da matrícula.
  if (c.foraDoProvedor) {
    if (e === "taxa_ajuste") return [];
    if (e === "emitida") {
      return [
        { dono: "academia", tipo: "a_receber", centavos: V },
        { dono: "academia", tipo: receita(c.origem), centavos: -V },
      ];
    }
    return [
      { dono: "academia", tipo: "caixa_fora_provedor", centavos: V },
      { dono: "academia", tipo: "a_receber", centavos: -V },
    ];
  }

  if (c.conta === "arkefit") {
    // Split: a ArkeFit fica com o repasse menos a taxa; a academia recebe o líquido na carteira dela.
    const L = centavos(c.liquidoAcademia);
    const R = centavos(c.repasseArke);
    if (L + R !== V) throw new Error(`split não fecha: ${L}+${R}≠${V}`);
    if (e === "emitida") return [];
    if (e === "taxa_ajuste") {
      return [
        { dono: "arkefit", tipo: "taxas_provedor", centavos: T },
        { dono: "arkefit", tipo: "saldo_provedor", centavos: -T },
      ];
    }
    return sem0([
      { dono: "arkefit", tipo: "saldo_provedor", centavos: R - T },
      { dono: "arkefit", tipo: "taxas_provedor", centavos: T },
      { dono: "arkefit", tipo: c.origem === "pagamentos" ? "receita_metodo" : "repasse_a_receber", centavos: -R },
      { dono: "academia", tipo: "saldo_provedor", centavos: L },
      { dono: "academia", tipo: c.origem === "pagamentos" ? "receita_repasse_metodo" : receita(c.origem), centavos: -L },
    ]);
  }

  if (e === "emitida") {
    return [
      { dono: "academia", tipo: "a_receber", centavos: V },
      { dono: "academia", tipo: receita(c.origem), centavos: -V },
    ];
  }
  if (e === "taxa_ajuste") {
    return [
      { dono: "academia", tipo: "taxas_provedor", centavos: T },
      { dono: "academia", tipo: "saldo_provedor", centavos: -T },
    ];
  }
  return sem0([
    { dono: "academia", tipo: "saldo_provedor", centavos: V - T },
    { dono: "academia", tipo: "taxas_provedor", centavos: T },
    { dono: "academia", tipo: "a_receber", centavos: -V },
  ]);
}
