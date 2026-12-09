# Degrau 1 do motor de pagamentos: razão contábil e conciliação

Data: 09/12/2026. Decisão de André e Jean: a ArkeFit constrói o próprio motor de pagamentos em paralelo ao Asaas, com destino de fintech completa. O desenho geral, com os cinco degraus e o que a licença exige, está em https://claude.ai/artifact/VwFDGDuQH3KqFJ7Z1nY8Aa.

## Objetivo

Registrar cada centavo que passa pelo ArkeFit num razão em partidas dobradas, da ArkeFit e das academias, e conferi-lo todo dia contra o extrato do Asaas. **Nenhum fluxo de cobrança muda.** O razão observa o que já acontece.

O razão nasce no formato que o Banco Central exige de uma instituição de pagamento (degrau 5), para não ser refeito depois.

## Base regulatória considerada

Leitura de fontes secundárias, que deve ser confirmada com advogado de meios de pagamento antes do degrau 4.

- Resolução BCB 92/2021: instituição de pagamento escritura pelo COSIF (atributo "Y").
- Resolução BCB 390/2024: elenco de contas com no mínimo cinco níveis.
- Resolução BCB 80/2021: o dinheiro de clientes fica separado do patrimônio próprio.
- Resolução BCB 494/2025: acabou a dispensa de autorização por volume. Até a licença, a ArkeFit não guarda dinheiro de cliente em nome próprio. O razão **espelha** saldos que estão no Asaas, ou no parceiro do degrau 4, e não os custodia.

O que isso impõe ao desenho:
1. Cada conta do razão tem uma natureza contábil e um campo opcional de código COSIF. O mapeamento definitivo entra na fase 5.
2. Toda conta é marcada como **recurso de cliente** (da academia ou do aluno) ou **recurso próprio** (da ArkeFit). Um lançamento nunca mistura os dois sem passar por uma conta de liquidação explícita.
3. Os lançamentos são imutáveis. Um erro se corrige por estorno.
4. Cada lançamento tem uma data de competência e uma data de liquidação.

## Fontes de dinheiro hoje

| Tabela | O que é | Em qual conta Asaas | Campos de valor |
|---|---|---|---|
| `mensalidades` | mensalidade do aluno | da academia (padrão) ou da ArkeFit; também dinheiro, cartão na maquininha e outros, fora do Asaas | `valor`, `taxa_gateway`, `valor_liquido_academia`, `valor_repasse_arke` |
| `cobrancas_avulsas` | cobrança avulsa | `conta_asaas` | iguais |
| `pagamentos` | parcela da assinatura do Método | ArkeFit, com split para a academia | iguais |
| `cobrancas_b2b` | plano B2B da academia | ArkeFit | `valor`, `taxa_gateway` |

Os status `pendente`/`atrasado`, `confirmado`, `estornado`/`cancelado` só andam pelas transições de `trg_transicao_cobranca`.

## Modelo de dados

Valores em **centavos** (`bigint`). As colunas de origem são `numeric` em reais; a conversão é `round(valor * 100)`, num lugar só.

### `razao_contas`
- `id`, `organization_id` (nulo só para as contas da ArkeFit, que é a exceção declarada, como `plataforma_config`).
- `tipo`: `a_receber`, `saldo_provedor`, `caixa_fora_provedor`, `taxas_provedor`, `receita_mensalidade`, `receita_avulsa`, `repasse_a_pagar_arke` (da academia), `repasse_a_receber` (da ArkeFit), `receita_metodo`, `receita_b2b`, `liquidacao`.
- `natureza`: `ativo`, `passivo`, `receita`, `despesa`, `patrimonio`.
- `recurso`: `cliente` ou `proprio`.
- `provedor`: `asaas` ou nulo. É o "botão" futuro, e um provedor novo ganha contas novas.
- `codigo_cosif`: texto, nulo até a fase 5.
- Única por (`organization_id`, `tipo`, `provedor`). As contas são criadas sob demanda pela função de lançamento.

### `razao_lancamentos`
- `id`, `transacao_id` (agrupa as pernas de um mesmo fato), `conta_id`, `valor_centavos` (positivo é débito, negativo é crédito).
- `competencia` (date), `liquidado_em` (timestamptz, nulo enquanto não liquidado), `criado_em`.
- `origem_tabela`, `origem_id`, `evento` (`emitida`, `confirmada`, `estornada`, `cancelada`, `carga_inicial`, `ajuste_conciliacao`).
- Índice único em (`origem_tabela`, `origem_id`, `evento`, `conta_id`). O mesmo fato nunca lança duas vezes, mesmo com webhook repetido.
- Regra de soma zero: um gatilho de restrição adiado (`deferrable initially deferred`) confere que cada `transacao_id` soma 0 no fim da transação.
- Sem UPDATE e sem DELETE para ninguém, `service_role` incluída. Um gatilho recusa.

### `razao_conciliacoes`
Uma linha por conta Asaas por dia: `organization_id` (nulo para a ArkeFit), `dia`, `movimentos_provedor`, `movimentos_razao`, `diferencas` (jsonb, cada uma com motivo), `situacao` (`ok`, `com_diferenca`, `erro`).

Cada diferença abre uma pendência em `tarefas` com dono da ArkeFit (área Financeiro), seguindo o ciclo motivo → responsável → prazo → ação → desfecho.

## Os lançamentos por evento

Uma função `security definer`, `razao_lancar(origem_tabela, origem_id, evento)`, lê a cobrança e grava as pernas. Ela nasce sem EXECUTE para `authenticated`. Os gatilhos `after insert or update of status` nas quatro tabelas a chamam. Pela regra do repositório, o gatilho é `after insert or update` porque a cobrança pode nascer confirmada.

Mensalidade ou avulsa na conta da academia, de valor V e taxa T:
- **emitida:** D `a_receber` (academia) V / C `receita_mensalidade` (academia) V.
- **confirmada:** D `saldo_provedor` (academia) V−T, D `taxas_provedor` (academia) T / C `a_receber` (academia) V.
- **estornada ou cancelada depois de confirmada:** o reverso das duas.
- **cancelada antes de confirmar:** o reverso só da emitida.

Mensalidade paga fora do Asaas (dinheiro, maquininha): **confirmada** lança D `caixa_fora_provedor` em vez de `saldo_provedor`, sem taxa. A conciliação ignora essa conta.

Cobrança na conta da ArkeFit com split para a academia (Método, mensalidade antiga): os dois lados, na mesma transação.
- **ArkeFit:** D `saldo_provedor` (Arke) repasse−T, D `taxas_provedor` (Arke) T / C `receita_metodo` repasse.
- **Academia:** D `saldo_provedor` (academia) líquido / C `receita_*` (academia) líquido.
- O valor da academia vai para a carteira dela no Asaas pelo split, por isso entra no `saldo_provedor` dela.

B2B: na **confirmada**, D `saldo_provedor` (Arke) V−T, D `taxas_provedor` (Arke) T / C `receita_b2b` V.

A tabela completa, caso a caso, com os valores das colunas de origem, vira teste em `src/lib/razao.test.ts`, que espelha a função do banco, como `repasse.ts` espelha `repasse_arke()`.

## Carga inicial

Uma migration roda `razao_lancar` para cada cobrança existente, na ordem de criação, com o evento correspondente ao status atual e `evento = carga_inicial` nas pernas. Antes, roda em transação desfeita, contando lançamentos e confirmando que cada transação soma zero.

## Conciliação diária

O `asaas-reconciliar` já roda e já percorre a conta da ArkeFit e a de cada academia (`listagensDaVarredura`, `ContaDaVarredura`). Ele ganha um passo:

1. Ler o extrato da conta no Asaas (`GET /v3/financialTransactions` do dia anterior).
2. Somar por cobrança e comparar com os lançamentos de `saldo_provedor` e `taxas_provedor` daquela conta no mesmo dia de liquidação.
3. Gravar `razao_conciliacoes` e abrir uma tarefa por diferença.

**Ajustes de 09/12, na execução:**
- A comparação é **por cobrança**, não por dia. O cartão cai no extrato dias depois do pagamento, então o mesmo dia nos dois lados daria diferença falsa.
- No degrau 1, as diferenças ficam só em `razao_conciliacoes`. A tarefa para a área Financeiro entra com o backoffice (degrau 3), porque as contas da ArkeFit não têm `organization_id` e a fila de tarefas pede um.
- Formato do extrato conferido no sandbox:
  - os campos `paymentId`, `type`, `value`, `splitId` e `invoiceId`;
  - o split sai da conta da ArkeFit como `INTERNAL_TRANSFER_DEBIT`, ligado à cobrança;
  - a taxa de nota fiscal (`INVOICE_FEE`) vem sem cobrança ligada e é tratada como fora do escopo. Lançá-la como despesa da ArkeFit entra no próximo incremento.

A conciliação **não lança sozinha**. O ajuste é um lançamento `ajuste_conciliacao`, feito por uma função que só a área Financeiro da ArkeFit chama, com as duas etapas e um motivo.

Movimentos do extrato que não são cobrança (transferência para o banco, tarifa de saque) aparecem como diferença "sem origem". A transferência para o banco é registrada como D `transferencias` / C `saldo_provedor`, e a conta `transferencias` entra no próximo incremento. No degrau 1 ela fica marcada como "fora do escopo" na conciliação, sem abrir tarefa.

## Quem vê

- **Academia:** a gestão lê os lançamentos das próprias contas pela visão `razao_extrato_academia` (`security invoker`). Ela entra na Gestão 360 como "Extrato conciliado": entradas, taxas, saldo no Asaas e a situação da última conciliação. Recepção e professor não veem. A tela segue `<ErroAoCarregar>`, `todasAsLinhas` e `reais()`.
- **ArkeFit:** a área Financeiro da Visão Master (`acesso_arkefit('financeiro')`, duas etapas) lê tudo e as conciliações. As chamadas novas entram em `CHAMADAS_DA_VISAO_MASTER`.
- **Escrita:** só o banco. Ninguém escreve pela API.

## Fora do degrau 1

- Mudar qualquer fluxo de cobrança ou o webhook.
- A interface de provedor (degrau 2) e o backoffice completo (degrau 3).
- O mapeamento COSIF definitivo e os balancetes.
- Antecipação, saque e transferência como lançamentos completos.

## Riscos

- **Taxa nula:** `taxa_gateway` pode chegar depois da confirmação. O lançamento usa 0 e, quando a taxa chega, lança uma transação `taxa_ajuste` (outra transação, nunca edição).
- **Arredondamento:** reais para centavos em um ponto só, com teste de soma.
- **Volume:** um lançamento por perna, com índices por conta e competência. Sem problema na escala do plano free.
- **Um gatilho que falha quebra a cobrança.** O `razao_lancar` captura o próprio erro, grava em `razao_falhas` e deixa a cobrança seguir. A conciliação aponta o furo no dia seguinte. Para um espelho, perder o lançamento é melhor que perder o pagamento.

## Como provar

1. **Banco, em transação desfeita:** um caso de cada linha da tabela de eventos, soma zero, a duplicata recusada, o UPDATE e o DELETE recusados.
2. **Carga inicial:** a contagem e a soma zero, antes de aplicar.
3. **Sandbox do Asaas** (`npm run sandbox:ciclo`, `sandbox:conta-academia`): a cobrança paga gera os lançamentos, e a conciliação do dia fecha `ok`.
4. **Tela:** o extrato na Ponto Alto, no computador e no celular.
5. **Defeito plantado:** trocar o sinal de uma perna e ver o teste e a soma zero falharem.
