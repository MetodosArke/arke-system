# Degrau 2 do motor de pagamentos: interface de provedor

Data: 09/12/2026. Vem depois do razão (degrau 1, `2026-12-09-razao-pagamentos-design.md`). O desenho geral está em https://claude.ai/artifact/VwFDGDuQH3KqFJ7Z1nY8Aa.

## Objetivo

As funções param de falar "Asaas" e passam a falar "pagamento". Todo acesso ao Asaas passa a morar num **adaptador** único, atrás de uma interface com o vocabulário da ArkeFit. Trocar o provedor de uma academia (o "botão") vira uma configuração, e o adaptador do parceiro de BaaS (degrau 4) entra sem mexer nas funções.

**Para a academia e o aluno, nada muda.** É reorganização por dentro, provada no sandbox, sem subir até o responsável mandar.

## Hoje

- **22 funções chamam o Asaas.** Cada uma tem o próprio cliente HTTP: `chamar()` no `fluxo.ts` da avulsa, `asaasGet` no reconciliar, `fetch` direto em outras.
- **Vocabulário do Asaas no código:** `customer`, `payment`, `subscription`, `walletId`, `externalReference`, os status `RECEIVED` e `CONFIRMED`.
- **O que já está centralizado:** `ambienteAsaas()` (qual chave e qual sandbox) e `contaCobranca.ts` (em qual conta a cobrança mora).

## O desenho

### `_shared/pagamentos/tipos.ts`: o vocabulário da ArkeFit
- Valores em **centavos**.
- Datas em texto `AAAA-MM-DD`, no fuso de Brasília.
- `Pagador`: nome, CPF ou CNPJ, e-mail, telefone.
- `NovaCobranca`: pagador, valor, vencimento, forma (`pix`, `boleto`, `cartao`, `indefinida`), descrição, `referencia` (a nossa, `plano:` / `avulsa:` / …) e `divisao?`, uma lista de `{ destino, centavosFixos }`.
- `NovaAssinatura`: o mesmo, mais o ciclo (`mensal`, …) e o próximo vencimento.
- `Cobranca`: `idNoProvedor`, situação ArkeFit (`pendente`, `confirmado`, `atrasado`, `estornado`, `cancelado`), valor, taxa, link de pagamento e Pix copia-e-cola.
- `Aviso`: o evento já traduzido (`cobranca_criada`, `cobranca_confirmada`, `cobranca_estornada`, …) com a `Cobranca` e a referência.
- `MovimentoExtrato`: o mesmo do degrau 1.

### `_shared/pagamentos/provedor.ts`: a interface
```ts
interface Provedor {
  nome: "asaas";
  garantirPagador(p: Pagador): Promise<string>;               // id do pagador no provedor
  criarCobranca(c: NovaCobranca): Promise<Cobranca>;          // idempotente pela referencia
  criarAssinatura(a: NovaAssinatura): Promise<{ idNoProvedor: string; primeira: Cobranca | null }>;
  consultarCobranca(id: string): Promise<Cobranca | null>;
  cobrancaPorReferencia(ref: string): Promise<Cobranca | null>;
  cancelarCobranca(id: string): Promise<"cancelada" | "ja_paga" | "nao_encontrada">;
  cancelarAssinatura(id: string): Promise<void>;
  estornar(id: string, centavos?: number): Promise<void>;
  extrato(de: string, ate: string): Promise<MovimentoExtrato[]>;
  traduzirAviso(corpo: unknown): Aviso | null;
}
```

### `_shared/pagamentos/asaas.ts`: o adaptador
- Implementa a interface com a API do Asaas e é o **único** arquivo que fala com `api.asaas.com`.
- Absorve os vários `chamar()` e o `asaasGet`: prazo em toda chamada, paginação e idempotência pela `externalReference`.
- Traduz os status do Asaas e os eventos do webhook para o vocabulário da ArkeFit, usando o mapa que hoje mora no reconciliar.
- Recebe um `AmbienteAsaas` pronto: a escolha de chave e sandbox continua em `ambienteAsaas()`, sem mudança.

### `_shared/pagamentos/escolher.ts`: o "botão"
- `provedorDa(organizacao, conta)` devolve o `Provedor` daquela academia e daquela conta (ArkeFit ou academia).
- A escolha é lida de uma coluna nova, `organizations.provedor_pagamento` (`'asaas'`, com check e padrão `'asaas'`). Hoje só existe um valor, e o parceiro do degrau 4 entra como um valor novo.
- Trocar o provedor é tarefa do Super Admin, com auditoria.
- A cobrança que já existe continua no provedor onde nasceu, como acontece hoje com `conta_asaas`.

### Fica fora da interface, só no Asaas
O que é **cadastro na conta Asaas**, e não cobrança, continua em funções próprias do Asaas: subconta, `myAccount`, registro do webhook, documentos e a nota fiscal (`/invoices`). O degrau 4 terá o equivalente do parceiro. Forçar isso numa interface comum agora seria adivinhar a forma do outro provedor.

### Fica para o degrau 4
- Renomear as colunas `asaas_*` (`asaas_payment_id` e outras) para `provedor_*`. Isso pede migration pós-deploy e não muda nada enquanto houver um provedor só.
- O endereço do webhook (`asaas-webhook`) continua o mesmo, porque é o que está cadastrado no Asaas. Por dentro, ele passa a usar `traduzirAviso()`.

## Ordem de migração das funções

Da mais segura para a mais sensível. Cada uma é um commit, com prova no sandbox antes e depois.

1. `asaas-reconciliar`, só leitura (consulta, listagem, extrato).
2. `asaas-cobranca-avulsa`.
3. `asaas-emitir-cobranca-b2b` e `asaas-assinatura-b2b`.
4. `asaas-taxa-implantacao`.
5. `asaas-create-subscription`, `metodo-assinar`, `academia-criar-matricula` e `asaas-assinatura-ciclo` (assinaturas com split).
6. `asaas-cartao-assinatura`.
7. `asaas-webhook`, que passa a usar `traduzirAviso()`.
8. A saída e o encerramento: `encerrarCobrancas.ts`, `clienteAsaas.ts`, `anonimizar-aluno`, `excluir-aluno` e `encerramento-organizacao`.
9. `parceira-repasse-transferir` e `vigia-aprovar`, que ficam no fim, cada um conforme o que faz.

## Trava

Uma guarda nova, `provedorUnico.guarda.test.ts`:
- nenhum arquivo fora de `_shared/pagamentos/asaas.ts` e das funções de cadastro listadas acima menciona `api.asaas.com` nem faz `fetch` para os caminhos de cobrança (`/payments`, `/subscriptions`, `/customers`, `/financialTransactions`);
- a lista de exceções carrega o motivo de cada uma, como em `rlsSemRegra`.

A guarda entra no fim da migração. Até lá, ela lista as funções que faltam e serve de placar do progresso.

## Como provar

1. **Testes do adaptador** com `fetch` falso: cada método monta a chamada certa, traduz a resposta e respeita o prazo e a idempotência.
2. **Antes e depois no sandbox:** os scripts que já existem (`npm run sandbox:avulsa`, `ciclo`, `b2b-valor`, `assinatura`, `cartao`, `conta-academia`, `anonimizar`) rodam verdes antes e depois de cada função migrada.
3. `npm run check` (o `deno check` das 67 funções) e `npx vitest run`.
4. **Defeito plantado:** trocar o mapa de um status no adaptador e ver o teste e o sandbox falharem.

## Riscos

- **Mexe no que cobra.** Mitigação:
  - nada sobe sem ordem do responsável;
  - cada função é migrada sozinha, com o sandbox antes e depois;
  - o adaptador só reproduz as chamadas de hoje e não inventa comportamento.
- **Os scripts de sandbox cobrem nove das 22 funções.** As demais são provadas com o `fetch` falso, e a lista fica no registro.
