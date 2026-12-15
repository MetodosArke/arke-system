// Responde, contra o SANDBOX do Asaas, as perguntas do Módulo Parceiro
// (01/12/2026), com o código real das funções:
//   1. a assinatura do indicado sai com o split PERCENTUAL para a carteira da
//      parceira (`asaas-create-subscription/fluxo.ts`, `parceiraDaAssinatura`);
//   2. a mensalidade confirmada mostra o quanto o Asaas dividiu para ela, e
//      isso bate com a conta da comissão (`comissaoParceira`);
//   3. a transferência PIX do repasse sai pela API (`parceira-repasse-transferir/fluxo.ts`),
//      ou o Asaas diz o que a conta precisa para liberar.
//
//   ASAAS_SANDBOX_KEY='$aact_hmlg_...' npm run sandbox:parceira
//
// Só aceita chave de sandbox. Apaga a assinatura e o cliente que cria; a
// subconta que faz o papel da parceira fica (o Asaas não exclui subconta pela
// API). O que é do banco (a comissão gravada pelo gatilho do pagamento, o
// estorno, a reserva que não duplica e o aviso que marca pago) é provado na
// transação desfeita do registro (docs/registro/comercial.md, 01/12/2026).
import { randomInt } from "node:crypto";
import {
  comissaoParceira,
  criarOuAdotarAssinatura,
  hojeEmBrasilia,
  obterOuCriarCustomer,
  parceiraDaAssinatura,
} from "../supabase/functions/asaas-create-subscription/fluxo.ts";
import { criarOuAdotarSubconta, montarSubconta } from "../supabase/functions/asaas-conta-academia/fluxo.ts";
import { criarTransferenciaPix } from "../supabase/functions/parceira-repasse-transferir/fluxo.ts";

const API = "https://api-sandbox.asaas.com/v3";
const CHAVE = process.env.ASAAS_SANDBOX_KEY ?? "";
if (!CHAVE.startsWith("$aact_hmlg_")) {
  console.error("Defina ASAAS_SANDBOX_KEY com uma chave de SANDBOX ($aact_hmlg_...).");
  process.exit(2);
}
const H = { "Content-Type": "application/json", access_token: CHAVE, "User-Agent": "arke-sandbox-parceira" };
let falhou = 0;
const conferir = (descricao, condicao, detalhe = "") => {
  if (!condicao) falhou++;
  console.log(`  ${condicao ? "ok   " : "FALHA"} ${descricao}${detalhe ? "  — " + detalhe : ""}`);
};
const anotar = (descricao, detalhe) => console.log(`  nota  ${descricao}  — ${detalhe}`);
const chamar = async (metodo, caminho, corpo) => {
  const r = await fetch(API + caminho, { method: metodo, headers: H, ...(corpo ? { body: JSON.stringify(corpo) } : {}), signal: AbortSignal.timeout(30_000) });
  let j = {};
  try { j = await r.json(); } catch { /* sem corpo */ }
  return { ok: r.ok, status: r.status, corpo: j };
};
const digitos = (n) => Array.from({ length: n }, () => randomInt(10));
function gerarCpf() {
  const n = digitos(9);
  for (let rodada = 0; rodada < 2; rodada++) {
    const peso = n.length + 1;
    const resto = (n.reduce((s, d, i) => s + d * (peso - i), 0) * 10) % 11;
    n.push(resto >= 10 ? 0 : resto);
  }
  return n.join("");
}
function gerarCnpj() {
  const base = [...digitos(8), 0, 0, 0, 1];
  const calc = (nums, pesos) => { const r = nums.reduce((s, d, i) => s + d * pesos[i], 0) % 11; return r < 2 ? 0 : 11 - r; };
  base.push(calc(base, [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]));
  base.push(calc(base, [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]));
  return base.join("");
}

const sufixo = randomInt(1e9).toString(36);
const VALOR = 199.9;
const PCT = 12.5;

console.log("\n=== 1. A parceira: subconta com carteira própria ===");
const montado = montarSubconta({
  nome: `Parceira Sandbox ${sufixo}`, razao_social: `Parceira Sandbox ${sufixo} LTDA`, cnpj_cpf: gerarCnpj(),
  email_contato: `sandbox+parceira-${sufixo}@arkefit.com.br`, telefone: "11987654321", cep: "01310-100",
  logradouro: "Avenida Paulista", numero: "1000", complemento: null, bairro: "Bela Vista", tipo_empresa: "LIMITED", faturamento_mensal: 30000,
});
if (!montado.ok) { console.error("payload da subconta incompleto", montado.faltando); process.exit(1); }
const subconta = await criarOuAdotarSubconta(API, CHAVE, montado.payload);
// A conta do sandbox pode estar sem permissão de abrir subconta (a ArkeFit não
// abre subcontas desde 13/10/2026): então usa as que já existem, na ordem, até
// uma aceitar o split (o Asaas recusa split para carteira bloqueada).
let carteiras = subconta.ok ? [subconta.walletId] : [];
if (!subconta.ok) {
  const contas = await chamar("GET", "/accounts?limit=20");
  carteiras = (contas.corpo?.data ?? []).map((c) => c.walletId).filter(Boolean);
  anotar("subconta nova recusada", `${subconta.erro} Usando as ${carteiras.length} subcontas que já existem no sandbox.`);
}
conferir("há carteira para a parceira", carteiras.length > 0);
if (!carteiras.length) process.exit(1);

console.log("\n=== 2. A assinatura do indicado, com o split percentual ===");
const customer = await obterOuCriarCustomer(API, CHAVE, { alunoId: `aluno-parceira-${sufixo}`, nome: "Indicado Sandbox", cpf: gerarCpf(), telefone: null });
conferir("o cliente é criado", !("erro" in customer), "erro" in customer ? customer.erro : "");
if ("erro" in customer) process.exit(1);
let ass = { erro: "nenhuma carteira aceitou o split" };
let regra = null;
let carteira = null;
for (const [i, w] of carteiras.entries()) {
  regra = parceiraDaAssinatura({ direto: true, parceiraId: "parceira-sandbox", ativa: true, forma: "split", carteira: w, percentual: PCT });
  ass = await criarOuAdotarAssinatura(API, CHAVE, {
    customerId: customer.id, referencia: `metodo:parceira-${sufixo}-${i}`, valorCobrado: VALOR, primeiroVencimento: hojeEmBrasilia(),
    descricao: "ARKE — Método online — nível integrado", walletIdAcademia: null, valorLiquidoAcademia: 0, splitParceira: regra.split,
  });
  if (!("erro" in ass)) { carteira = w; break; }
}
conferir("a regra manda o split percentual para a carteira", !!carteira && regra?.split?.walletId === carteira && regra?.split?.percentualValue === PCT);
conferir("a assinatura é criada", !("erro" in ass), "erro" in ass ? ass.erro : "");
let transferido = null;
if (!("erro" in ass)) {
  const lida = await chamar("GET", `/subscriptions/${ass.assinatura.id}`);
  const split = lida.corpo?.split ?? [];
  conferir("o split é percentual, para a carteira da parceira", split.length === 1 && split[0].walletId === carteira && Number(split[0].percentualValue) === PCT,
    JSON.stringify(split.map((s) => ({ percentualValue: s.percentualValue, fixedValue: s.fixedValue }))));

  console.log("\n=== 3. A mensalidade confirmada e o quanto foi para a parceira ===");
  const pags = await chamar("GET", `/subscriptions/${ass.assinatura.id}/payments`);
  const pag = pags.corpo?.data?.[0];
  conferir("a primeira mensalidade existe", !!pag?.id);
  if (pag?.id) {
    let pago = await chamar("POST", `/sandbox/payment/${pag.id}/confirm`);
    let como = "confirmação do sandbox";
    if (!pago.ok) {
      pago = await chamar("POST", `/payments/${pag.id}/receiveInCash`, { paymentDate: hojeEmBrasilia(), value: VALOR, notifyCustomer: false });
      como = "recebido em dinheiro";
    }
    conferir(`a mensalidade é confirmada (${como})`, pago.ok, pago.ok ? "" : JSON.stringify(pago.corpo?.errors ?? pago.status));
    const det = await chamar("GET", `/payments/${pag.id}`);
    const s = det.corpo?.split?.[0];
    const comissaoBruta = comissaoParceira(VALOR, PCT, true);
    const comissaoLiquida = comissaoParceira(Number(det.corpo?.netValue ?? 0), PCT, true);
    anotar("o que o Asaas dividiu", `status ${det.corpo?.status}; valor ${det.corpo?.value}; líquido ${det.corpo?.netValue}; split ${JSON.stringify(s ? { totalValue: s.totalValue, status: s.status } : null)}`);
    anotar("a conta da comissão", `sobre o valor: ${comissaoBruta}; sobre o líquido: ${comissaoLiquida}`);
    if (s?.totalValue !== undefined) {
      const base = Number(s.totalValue) === comissaoBruta ? "valor" : Number(s.totalValue) === comissaoLiquida ? "líquido" : "outra";
      anotar("a base do split percentual", base);
    }
  }
  await chamar("DELETE", `/subscriptions/${ass.assinatura.id}`);
}

console.log("\n=== 4. A transferência PIX do repasse ===");
const t = await criarTransferenciaPix(API, CHAVE, {
  valor: 5,
  chave: `sandbox+parceira-${sufixo}@arkefit.com.br`,
  tipo: "EMAIL",
  referencia: `repasse:00000000-0000-4000-8000-${String(randomInt(1e12)).padStart(12, "0")}:1`,
  descricao: "ArkeFit - repasse das indicações (sandbox)",
});
if (t.ok) {
  transferido = t.transferencia;
  conferir("a transferência PIX é criada pela API", true, `id ${t.transferencia.id}, status ${t.transferencia.status}`);
  const lida = await chamar("GET", `/transfers/${t.transferencia.id}`);
  anotar("a transferência lida de volta", `status ${lida.corpo?.status}; externalReference ${lida.corpo?.externalReference ?? "(não devolvido)"}`);
} else {
  anotar("a transferência PIX foi recusada pelo Asaas", `HTTP ${t.status}: ${t.erro}`);
}

await chamar("DELETE", `/customers/${customer.id}`);
console.log(`\n${falhou === 0 ? "Tudo certo" : falhou + " falha(s)"}; assinatura e cliente removidos do sandbox${transferido ? "; a transferência de R$ 5 fica no extrato do sandbox" : ""}.`);
process.exitCode = falhou === 0 ? 0 : 1;
