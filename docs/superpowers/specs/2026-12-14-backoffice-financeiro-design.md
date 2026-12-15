# Degrau 3 do motor de pagamentos: backoffice financeiro

Data: 14/12/2026. Vem depois do razão (degrau 1, `2026-12-09-razao-pagamentos-design.md`) e da interface de provedor (degrau 2, `2026-12-09-interface-provedor-design.md`). Desenho geral: https://claude.ai/artifact/VwFDGDuQH3KqFJ7Z1nY8Aa.

Como os degraus 1 e 2, é construído no branch `razao-pagamentos` **sem subir**. Nada é aplicado ou publicado até André e Jean decidirem, e as provas no banco rodam em transação desfeita.

## O que entrega

O razão já registra e concilia, mas ninguém vê nem age. O degrau 3 dá a quem cuida do dinheiro as telas e o ciclo de atendimento:

1. **Painel Financeiro na Visão Master** (área `financeiro`): o saldo de cada conta do razão, separando dinheiro de cliente e dinheiro próprio. Também o saldo da ArkeFit e o de cada academia, a última conciliação de cada conta no Asaas e as falhas de lançamento (`razao_falhas`).
2. **Pendências da conciliação** com ciclo completo (princípio 4: motivo → responsável → prazo → ação → desfecho → próxima checagem). Cada diferença da conciliação diária abre uma pendência, e a pendência só fecha com o desfecho.
3. **Ajuste de conciliação**: o lançamento `ajuste_conciliacao`, que só a área Financeiro faz, com as duas etapas e o motivo, ligado à pendência que fecha.
4. **Movimentos que não são cobrança**: a transferência para o banco (conta `transferencias`), a tarifa de saque e a taxa de nota fiscal (`despesas_provedor`). Hoje eles caem como "fora do escopo" na conciliação.
5. **Disputa (chargeback)**: o aviso de contestação do cartão abre uma pendência do tipo disputa, com prazo, até o Asaas dizer o resultado. O estorno de dinheiro continua pelo evento `estornada` do razão.
6. **Extrato conciliado na Gestão 360** (prometido no degrau 1): entradas, taxas, saldo no Asaas e a situação da última conciliação, lido pela visão `razao_extrato_academia`. Só a gestão vê.
7. **Fechamento do mês para o contador**: o balancete por conta (saldo inicial, débitos, créditos e saldo final da competência) e os lançamentos do mês, em CSV, gerado no navegador.

## Decisões (recomendação; a confirmar)

- **As pendências ficam numa tabela própria, `razao_pendencias`, e não em `tarefas`.** A fila de tarefas pede `organization_id` e é da academia, e a conta da ArkeFit não tem organização. Misturar o dinheiro da ArkeFit na fila da academia também mostraria à recepção o que é do Financeiro.
- **O CSV sai no navegador**, a partir de uma leitura `security invoker`, sem função nova de servidor. Um PDF com timbre fica para quando o contador pedir.
- **A disputa não mexe no razão sozinha.** Ela é só uma pendência com prazo. O dinheiro se move quando o Asaas confirmar o estorno, pelo caminho que já existe.
- **O COSIF continua nulo.** O mapeamento definitivo é trabalho da licença (degrau 5), não deste.

## Dados

- `razao_pendencias`:
  - `id`, `organization_id` (nulo = conta da ArkeFit, exceção declarada como `razao_contas`);
  - `conciliacao_id`, `tipo` (`diferenca` | `sem_origem` | `falha_lancamento` | `disputa`);
  - `referencia` (a cobrança ou o movimento), `centavos`, `motivo`;
  - `responsavel` (user_id da equipe ArkeFit), `prazo` (date), `acao`;
  - `desfecho` (`ajustado` | `explicado` | `resolvido_no_provedor`), `desfecho_texto`, `fechada_em`, `proxima_checagem`.
  - Uma pendência aberta por `(tipo, referencia)`, por índice parcial: a conciliação do dia seguinte não duplica.
- Contas novas no plano: `transferencias` e `despesas_provedor`, nascidas pelo `razao_conta()`.
- RLS: uma regra por operação.
  - A leitura vai para `(select acesso_arkefit('financeiro'))`. A gestão da academia não lê pendência: ela vê só o resultado da conciliação no extrato.
  - A escrita é só por RPC `security definer` que confere `acesso_arkefit('financeiro')` e as duas etapas: `razao_pendencia_assumir`, `razao_pendencia_fechar` e `razao_ajustar`. Cada uma vai à auditoria só com ids.

## Fluxo

1. O `asaas-reconciliar` grava a conciliação, como hoje, e chama `razao_abrir_pendencias(conciliacao_id)`.
   - Essa função abre uma pendência por diferença (idempotente pelo índice).
   - Ela também lança a transferência e as tarifas reconhecidas, que deixam de ser diferença.
   - O prazo é o próximo dia útil, e o aviso vai pela área com `emails_da_area('financeiro')`.
2. No painel, a pessoa do Financeiro assume a pendência, registra a ação e fecha com o desfecho.
   - "Ajustado" exige o `razao_ajustar`, que lança o `ajuste_conciliacao` e soma zero.
   - "Explicado" e "resolvido no provedor" exigem o texto.
3. A conciliação do dia seguinte confere: a pendência que voltar a aparecer depois de fechada reabre, com a próxima checagem.
4. O webhook, ao receber `PAYMENT_CHARGEBACK_REQUESTED` ou `PAYMENT_CHARGEBACK_DISPUTE`, abre a disputa, com o prazo de resposta do Asaas. `PAYMENT_AWAITING_CHARGEBACK_REVERSAL` fecha a disputa como ganha. Esse evento entra no `traduzirAviso`.

## Telas

- **Visão Master → Financeiro**, com três abas: Saldos, Pendências e Fechamento do mês. A rota e as chamadas entram em `ROTAS_DA_VISAO_MASTER` e `CHAMADAS_DA_VISAO_MASTER` com a área `financeiro`.
- **Gestão 360 → Extrato conciliado** (só a gestão), como no degrau 1.
- **Regras de sempre:**
  - `reais()`, `todasAsLinhas` e `<ErroAoCarregar>` em cada estado vazio;
  - datas por `dataBrasilia`;
  - páginas por `paginaPreguicosa`;
  - um artigo na Central de Ajuda para o extrato da academia. O painel da ArkeFit não tem artigo, porque é interno.

## Provas

- **Banco, em transação desfeita:**
  - a diferença abre uma pendência e a repetição não duplica;
  - o ajuste soma zero;
  - quem não é do Financeiro não lê nem fecha, e a sessão sem as duas etapas é recusada;
  - a transferência é lançada e sai da diferença.
- **Guardas:**
  - `rlsSemRegra`, se alguma tabela ficar só do servidor;
  - `acessosArkefit`, com as rotas e as chamadas novas;
  - o CSV soma zero por competência, num teste da regra pura.
- **Tela:** só depois de subir, quando André e Jean decidirem. Até lá, os testes de componente.

## Fora do degrau 3

- O segundo provedor (degrau 4), a antecipação e o saque pedidos pela ArkeFit.
- O mapeamento COSIF, os balancetes regulatórios e a auditoria independente (degrau 5).
- Resolver a disputa pela tela (mandar documento ao Asaas continua pelo painel do Asaas).
