/**
 * A transferência PIX do repasse da parceira, pela API do Asaas, a partir da
 * conta da ArkeFit (Módulo Parceiro, 01/12/2026). Sem Deno e sem Supabase,
 * para `npm run sandbox:parceira` exercitar este código, e não uma cópia.
 *
 * Quem decide se pode transferir é o index.ts (o Sócio com as duas etapas) e
 * o banco (`reservar_transferencia_repasse`: o valor recontado, o destino
 * travado, uma reserva por vez). Aqui mora só a conversa com o gateway.
 */

export type TipoChavePix = "CPF" | "CNPJ" | "EMAIL" | "PHONE" | "EVP";

export type PedidoTransferencia = {
  valor: number;
  chave: string;
  tipo: TipoChavePix;
  referencia: string;
  descricao: string;
};

export type TransferenciaAsaas = { id: string; status?: string; value?: number; failReason?: string | null };

const TIPOS = new Set(["CPF", "CNPJ", "EMAIL", "PHONE", "EVP"]);

/** O pedido conferido antes de ir ao gateway: valor positivo em centavos, chave e tipo, referência do repasse. */
export function conferirPedido(p: PedidoTransferencia): string | null {
  if (!(p.valor > 0) || Math.abs(Math.round(p.valor * 100) - p.valor * 100) > 1e-6) return "Valor inválido para a transferência.";
  if (!TIPOS.has(p.tipo) || !p.chave?.trim()) return "Chave PIX inválida.";
  if (!/^repasse:[0-9a-f-]{36}:\d+$/.test(p.referencia)) return "Referência do repasse inválida.";
  return null;
}

export async function criarTransferenciaPix(
  api: string,
  headers: Record<string, string>,
  p: PedidoTransferencia,
): Promise<{ ok: true; transferencia: TransferenciaAsaas } | { ok: false; erro: string; status: number }> {
  const problema = conferirPedido(p);
  if (problema) return { ok: false, erro: problema, status: 400 };
  const resp = await fetch(`${api}/transfers`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      value: p.valor,
      operationType: "PIX",
      pixAddressKey: p.chave,
      pixAddressKeyType: p.tipo,
      description: p.descricao.slice(0, 140),
      externalReference: p.referencia,
    }),
    signal: AbortSignal.timeout(20_000),
  });
  let corpo: Record<string, unknown> = {};
  try {
    corpo = await resp.json();
  } catch {
    // corpo vazio
  }
  if (!resp.ok || typeof corpo.id !== "string") {
    const erros = (corpo.errors as { description?: string }[] | undefined)
      ?.map((e) => e.description)
      .filter(Boolean)
      .join(" ");
    return { ok: false, erro: erros || `O Asaas recusou a transferência (HTTP ${resp.status}).`, status: resp.status };
  }
  return { ok: true, transferencia: corpo as unknown as TransferenciaAsaas };
}
