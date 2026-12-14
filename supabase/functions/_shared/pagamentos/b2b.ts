import { dataBrasilia } from "../data.ts";
import { chamarAsaas } from "./asaas.ts";
// Mensalidade B2B recorrente: a assinatura no Asaas da academia com a ArkeFit.
//
// Antes cada mensalidade era emitida à mão na Visão Master
// (asaas-emitir-cobranca-b2b, cobrança avulsa); esquecer uma academia
// significava uso sem pagamento e um bloqueio por inadimplência que nunca
// disparava. A assinatura nasce quando a academia conclui o onboarding.
//
// Sem Deno nem Supabase, para ser exercitada contra o sandbox
// (scripts/asaas-sandbox-conta.mjs). A chamada HTTP é a do adaptador (`./asaas.ts`).
//
// Idempotente pelos dois lados, na convenção dos prefixos: o customer é
// procurado por `org:<id>` e depois pelo CNPJ; a assinatura por `b2b:<id>`
// ativa. Criou no Asaas e falhou ao gravar no banco → a próxima tentativa
// adota, não duplica. As cobranças geradas herdam o `externalReference` da
// assinatura, o mesmo `b2b:<id>` das cobranças avulsas.

type ErrosAsaas = { errors?: { code?: string; description?: string }[] };

function chamar<T>(api: string, chave: string, metodo: string, caminho: string, corpo?: unknown) {
  return chamarAsaas<T>({ api, chave }, metodo, caminho, corpo, 20_000);
}

function mensagem(corpo: ErrosAsaas, padrao: string) {
  const d = corpo?.errors?.map((e) => e.description).filter(Boolean).join(" ");
  return d ? `Asaas: ${d}` : padrao;
}

/** Data de hoje em Brasília — a mensalidade B2B vale desde o primeiro dia. */
export { dataBrasilia as hojeBrasilia };

export type DadosClienteB2b = { orgId: string; nome: string; cpfCnpj: string; email: string; telefone: string };

export async function garantirClienteB2b(
  api: string,
  chave: string,
  c: DadosClienteB2b
): Promise<{ ok: true; id: string } | { ok: false; erro: string }> {
  // Filtro vazio no Asaas não filtra: `GET /customers?cpfCnpj=` devolve a
  // lista inteira da conta, e a busca abaixo adota o primeiro resultado. Um
  // documento em branco faria a mensalidade B2B nascer grudada no cliente de
  // **outra academia**. O chamador já valida, mas isso depende de ele lembrar.
  if (![11, 14].includes(c.cpfCnpj.length) || !c.orgId) {
    return { ok: false, erro: "CNPJ/CPF da academia ausente ou inválido." };
  }

  for (const filtro of [`externalReference=${encodeURIComponent(`org:${c.orgId}`)}`, `cpfCnpj=${c.cpfCnpj}`]) {
    const busca = await chamar<{ data?: { id: string; deleted?: boolean }[] }>(api, chave, "GET", `/customers?${filtro}`);
    if (!busca.ok) return { ok: false, erro: mensagem(busca.corpo, "Não foi possível consultar o Asaas agora.") };
    const achado = busca.corpo.data?.find((x) => !x.deleted);
    if (achado) return { ok: true, id: achado.id };
  }
  const criado = await chamar<{ id?: string }>(api, chave, "POST", "/customers", {
    name: c.nome,
    cpfCnpj: c.cpfCnpj,
    email: c.email,
    mobilePhone: c.telefone,
    externalReference: `org:${c.orgId}`,
  });
  if (!criado.ok || !criado.corpo.id) return { ok: false, erro: mensagem(criado.corpo, "O Asaas não criou o cliente.") };
  return { ok: true, id: criado.corpo.id };
}

export type ResultadoAssinaturaB2b =
  | { ok: true; id: string; adotada: boolean; valor: number }
  | { ok: false; erro: string };

export async function criarOuAdotarAssinaturaB2b(
  api: string,
  chave: string,
  a: { orgId: string; customer: string; valor: number; descricao: string; primeiroVencimento: string }
): Promise<ResultadoAssinaturaB2b> {
  const ref = `b2b:${a.orgId}`;
  const busca = await chamar<{ data?: { id: string; value: number; status: string }[] }>(
    api,
    chave,
    "GET",
    `/subscriptions?externalReference=${encodeURIComponent(ref)}&status=ACTIVE`
  );
  if (!busca.ok) return { ok: false, erro: mensagem(busca.corpo, "Não foi possível consultar o Asaas agora.") };
  const ativa = busca.corpo.data?.[0];
  if (ativa) return { ok: true, id: ativa.id, adotada: true, valor: Number(ativa.value) };

  const criada = await chamar<{ id?: string }>(api, chave, "POST", "/subscriptions", {
    customer: a.customer,
    // A academia escolhe na fatura: PIX, boleto ou cartão.
    billingType: "UNDEFINED",
    value: a.valor,
    nextDueDate: a.primeiroVencimento,
    cycle: "MONTHLY",
    description: a.descricao,
    externalReference: ref,
  });
  if (!criada.ok || !criada.corpo.id) return { ok: false, erro: mensagem(criada.corpo, "O Asaas não criou a assinatura.") };
  return { ok: true, id: criada.corpo.id, adotada: false, valor: a.valor };
}

// ── Mudar o valor (reajuste pelo IPCA, renegociação) ──────────────────────
//
// O valor de hoje mora no banco (`valor_mensal_b2b()`); a assinatura no Asaas
// guarda o do dia em que nasceu. Mudar um não muda o outro, então a ficha da
// organização compara os dois e a ArkeFit atualiza com um clique.

export type SituacaoAssinaturaB2b =
  | { ok: true; valor: number; status: string; proximoVencimento: string | null }
  | { ok: false; erro: string };

export async function consultarAssinaturaB2b(api: string, chave: string, subscriptionId: string): Promise<SituacaoAssinaturaB2b> {
  const r = await chamar<{ value?: number; status?: string; nextDueDate?: string; deleted?: boolean }>(
    api,
    chave,
    "GET",
    `/subscriptions/${encodeURIComponent(subscriptionId)}`
  );
  if (!r.ok) return { ok: false, erro: mensagem(r.corpo, "Não foi possível consultar a assinatura no Asaas agora.") };
  return {
    ok: true,
    valor: Number(r.corpo.value ?? 0),
    status: r.corpo.deleted ? "DELETED" : String(r.corpo.status ?? ""),
    proximoVencimento: r.corpo.nextDueDate ?? null,
  };
}

export type ResultadoValorB2b =
  | { ok: true; pendentesAtualizadas: boolean; vencidasNoValorAntigo: string[] }
  | { ok: false; erro: string };

/**
 * A mesma regra do ciclo de cobrança do aluno (asaas-assinatura-ciclo): a
 * cobrança já vencida e em aberto não muda de valor, porque é dívida de um
 * mês já usado. Com alguma assim, as pendentes não são tocadas e o valor novo
 * vale a partir da próxima que o Asaas gerar; sem nenhuma, a pendente do mês
 * acompanha.
 */
export async function alterarValorAssinaturaB2b(
  api: string,
  chave: string,
  subscriptionId: string,
  a: { valor: number; hoje: string }
): Promise<ResultadoValorB2b> {
  if (!(a.valor > 0)) return { ok: false, erro: "O valor precisa ser maior que zero." };
  const cobrancas = await chamar<{ data?: { id: string; status: string; dueDate: string }[] }>(
    api,
    chave,
    "GET",
    `/payments?subscription=${encodeURIComponent(subscriptionId)}&limit=100`
  );
  if (!cobrancas.ok) return { ok: false, erro: mensagem(cobrancas.corpo, "Não foi possível conferir as cobranças da assinatura.") };
  const vencidas = (cobrancas.corpo.data ?? [])
    .filter((c) => (c.status === "PENDING" || c.status === "OVERDUE") && c.dueDate < a.hoje)
    .map((c) => c.id);
  const atualizar = vencidas.length === 0;
  const r = await chamar(api, chave, "PUT", `/subscriptions/${encodeURIComponent(subscriptionId)}`, {
    value: a.valor,
    updatePendingPayments: atualizar,
  });
  if (!r.ok) return { ok: false, erro: mensagem(r.corpo as ErrosAsaas, "O Asaas não alterou o valor da assinatura.") };
  return { ok: true, pendentesAtualizadas: atualizar, vencidasNoValorAntigo: vencidas };
}

// ── Cobrança avulsa B2B (taxa de implantação, mensalidade à mão) ──────────
//
// Mesmo cliente da assinatura (`garantirClienteB2b`): antes a emissão avulsa
// buscava só pelo CNPJ e adotava o primeiro, mesmo removido.

export type ResultadoCobrancaB2b =
  | { ok: true; customer: string; id: string; invoiceUrl: string | null; pixCopiaCola: string | null; pixQrCodeBase64: string | null }
  | { ok: false; erro: string };

export async function emitirCobrancaB2b(
  api: string,
  chave: string,
  a: { customer: string; valor: number; vencimento: string; descricao: string; forma: string; orgId: string },
): Promise<ResultadoCobrancaB2b> {
  const criada = await chamar<{ id?: string; invoiceUrl?: string }>(api, chave, "POST", "/payments", {
    customer: a.customer,
    billingType: a.forma,
    value: a.valor,
    dueDate: a.vencimento,
    description: a.descricao,
    externalReference: `b2b:${a.orgId}`,
  });
  if (!criada.ok || !criada.corpo.id) return { ok: false, erro: mensagem(criada.corpo, "O Asaas não criou a cobrança.") };
  let pixCopiaCola: string | null = null;
  let pixQrCodeBase64: string | null = null;
  if (a.forma === "PIX") {
    // A cobrança já existe: QR que falha não desfaz nada, o link ainda paga.
    const pix = await chamar<{ payload?: string; encodedImage?: string }>(api, chave, "GET", `/payments/${criada.corpo.id}/pixQrCode`).catch(() => null);
    if (pix?.ok) {
      pixCopiaCola = pix.corpo.payload ?? null;
      pixQrCodeBase64 = pix.corpo.encodedImage ?? null;
    }
  }
  return { ok: true, customer: a.customer, id: criada.corpo.id, invoiceUrl: criada.corpo.invoiceUrl ?? null, pixCopiaCola, pixQrCodeBase64 };
}
