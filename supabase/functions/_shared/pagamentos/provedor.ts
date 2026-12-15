import type { Cobranca, MovimentoExtrato } from "./tipos.ts";

/**
 * O que as funções pedem a um provedor de pagamento. Cresce conforme as funções
 * migram (plano docs/superpowers/plans/2026-12-09-interface-provedor.md); a forma
 * final é a da spec.
 */
export interface Provedor {
  nome: "asaas";
  consultarCobranca(id: string): Promise<Cobranca | null>;
  cobrancaPorReferencia(referencia: string): Promise<Cobranca | null>;
  extrato(de: string, ate: string): Promise<MovimentoExtrato[]>;
}
