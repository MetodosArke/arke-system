# Interface de provedor (degrau 2) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Todo acesso de cobrança ao Asaas passa por `_shared/pagamentos/`, atrás de uma interface com o vocabulário da ArkeFit, e o provedor de cada academia vira configuração.

**Architecture:** `tipos.ts` (vocabulário), `provedor.ts` (interface), `asaas.ts` (adaptador, único que fala com o Asaas para cobrança), `escolher.ts` (o "botão"). O adaptador **cresce por função migrada**: cada tarefa adiciona os métodos que aquela função usa, reproduzindo o comportamento de hoje, com teste de `fetch` falso. Nada sobe; a prova de ponta a ponta é uma prévia futura na Ponto Alto.

**Tech Stack:** Deno (edge functions), TypeScript, Vitest (testes do app importam os `.ts` puros), sandbox do Asaas.

**Spec:** `docs/superpowers/specs/2026-12-09-interface-provedor-design.md`

## Global Constraints

- Valores em centavos na interface; o adaptador converte para reais na chamada do Asaas (`centavos / 100`) e de volta (`Math.round(v * 100)`).
- Toda chamada externa com `AbortSignal.timeout` (`prazoChamadas.guarda`).
- Arquivos de `_shared/pagamentos/` sem Deno nem Supabase, para o vitest importar.
- Reproduzir o comportamento de hoje: idempotência por referência, falha indefinida ≠ recusa (`definitivo`), reativação de cliente anonimizado na conta da academia, cancelar paga é recusado, 404 no cancelar = já não existia.
- `ambienteAsaas()` continua sendo quem escolhe chave e sandbox; o adaptador recebe o ambiente pronto.
- Log só com `resumoDoErro`; mensagem do Asaas só vai à tela quando já ia hoje.
- Nada sobe: sem deploy, sem migration aplicada, sem merge.

## Review Focus

1. Rede cai depois de o Asaas criar a cobrança → "tentar de novo" adota, não duplica (`definitivo: false` e busca por referência).
2. Cliente anonimizado por saída anterior, na conta da academia → reativado antes de cobrar; na conta da ArkeFit, não.
3. CPF vazio → recusado antes de consultar (`?cpfCnpj=` vazio devolve a lista inteira).
4. Listagem com `hasMore` que nunca vira falso → lança, não laço infinito.
5. Valores com centavos quebrados (129,90; 0,1+0,2) → ida e volta sem erro de arredondamento.

---

### Task 1: Vocabulário, interface, cliente HTTP e leitura (reconciliar)

**Files:** Create `supabase/functions/_shared/pagamentos/{tipos.ts,provedor.ts,asaas.ts}`, `src/lib/pagamentosAsaas.test.ts`. Modify `supabase/functions/asaas-reconciliar/{fluxo.ts,index.ts}`.

- [ ] Teste: `chamarAsaas` manda `access_token`, prazo, corpo JSON; falha de rede vira `FalhaIndefinida`; `listarTodas` pagina de 100 em 100 e lança após `maxPaginas`; `situacaoArkeFit` traduz os status (mapa de hoje do reconciliar); `extrato` converte para centavos.
- [ ] Implementar e ver passar.
- [ ] Reconciliar: `asaasGet`/`listarTodas` de `fluxo.ts` passam a ser reexportados do adaptador (mesmo comportamento: lança em não-2xx); o passo do razão usa `provedor.extrato()`.
- [ ] `npx vitest run src/lib/reconciliacao.test.ts src/lib/conciliacaoRazao.test.ts src/lib/pagamentosAsaas.test.ts` e `npm run check:funcoes`. Commit.

### Task 2: Cobrança avulsa

- [ ] Teste do adaptador: `garantirPagador` (busca por referência do aluno, depois CPF; CPF inválido recusa; reativa só com a opção), `cobrancaPorReferencia`, `criarCobranca` (adota existente; split com `fixedValue` só quando há destino; sem split exige valor inteiro na academia; 4xx definitivo, rede indefinida), `cancelarCobranca` (ok, 404, removida, paga recusada).
- [ ] Mover a lógica de `asaas-cobranca-avulsa/fluxo.ts` para o adaptador; o `fluxo.ts` mantém a validação e chama o provedor. Os testes atuais da avulsa continuam verdes sem mudar.
- [ ] Sandbox: `npm run sandbox:avulsa` verde antes e depois. Commit.

### Task 3: B2B (emitir e assinatura) · Task 4: taxa de implantação · Task 5: assinaturas com split (create-subscription, metodo-assinar, academia-criar-matricula, assinatura-ciclo) · Task 6: cartão · Task 7: webhook (`traduzirAviso`) · Task 8: saída e encerramento · Task 9: repasse da parceira e Vigia

Cada uma no mesmo molde da Task 2: ler a função, escrever os testes de `fetch` falso com o comportamento de hoje, adicionar os métodos ao adaptador, trocar as chamadas, rodar o sandbox correspondente (`b2b-valor`, `implantacao`, `ciclo`/`assinatura`, `cartao`, `conta-academia`, `anonimizar`) antes e depois, commit. O detalhe de cada uma é escrito ao começá-la, a partir do código lido; a interface final é a da spec.

### Task 10: O botão e a trava

- [ ] Migration `organizations.provedor_pagamento text not null default 'asaas' check (provedor_pagamento in ('asaas'))`, mudança só por função do Super Admin com auditoria (não aplicada).
- [ ] `escolher.ts`: `provedorDa(org, conta)`.
- [ ] `provedorUnico.guarda.test.ts`: nenhum arquivo fora do adaptador e das exceções de cadastro fala com `/payments`, `/subscriptions`, `/customers`, `/financialTransactions`.
- [ ] Registro em `docs/registro/financeiro.md`. Commit.
