# Ronda Diária: o CRM do dia para a academia (etapas 1 e 2)

Especificação aprovada por partes com o responsável em 25/11/2026. Referência de produto: a tela de CRM do Pacto (apresentação comercial de 16/11/2026, minutos 29 a 41), com nome e desenho próprios.

## Objetivo

A academia abre o dia e vê, numa tela só, **com quem falar hoje e por quê**: interessados, renovações, cobranças, faltosos, risco, pós-venda e aniversários. Registra cada contato (canal, resultado, objeção, retorno agendado) e acompanha o **Objetivo do dia**. É o mesmo motor e a mesma tela que a Visão Master usará depois (etapa 3).

**Sucesso:** a recepção e os professores trabalham a Ronda do dia sem outra lista; as automações de retenção continuam abrindo tarefas como hoje; nenhum dado de saúde chega à recepção.

## As etapas do CRM

1. **Motor e tela da Ronda Diária** (esta especificação).
2. **Fases da academia** (esta especificação).
3. Fases da Visão Master: leads comerciais, demonstrações, academias em risco, contrato B2B, pós-implantação. Mesmas tabelas, com a academia cliente e o lead comercial como alvo.
4. Objetivo por colaborador e indicadores (conversão de vendas, índice de renovação).
5. Entrada automática de lead pela página da academia e pelo site.

O WhatsApp oficial pela academia (o Prime da academia, com IA) fica como **módulo pago futuro**, fora destas etapas.

## Decisões

| Tema | Decisão |
|---|---|
| Nome | **Ronda Diária**; a meta do dia é o **Objetivo do dia** |
| Retenção | A Ronda entra **logo abaixo de Atendimento (Fila)**; a fila continua com todos os tipos de tarefa, e as de cobrança, inércia e engajamento baixo aparecem também na Ronda (as mesmas linhas). A Retenção continua como relatório. As rotinas que abrem tarefas **não mudam** |
| Funil | O quadro do Funil **fica**; a Ronda lê os mesmos `leads` |
| Quem usa | Gestor e recepção (Ronda geral, com filtro por professor) e **professor** (a Ronda dele) |
| Dono do aluno | Campo novo **professor de referência** no cadastro |
| Como nasce a lista | **Foto do dia**: rotina de madrugada gera os itens; lead novo entra na hora |
| WhatsApp | **Botão que abre o WhatsApp do aparelho** com o número e o script. Nada é enviado pelo sistema |

## Dados

### `alunos.professor_referencia_id`

- `uuid` nulo, referência ao usuário do professor (`auth.users`), da mesma academia.
- Quem troca: gestor ou recepção, um aluno ou em lote, por RPC. A troca vai para a auditoria só com ids.
- Preenchimento automático: quando um treino é publicado (`treinos.publicado_por`) para um aluno **sem** professor, o autor vira o professor de referência. Troca manual nunca é desfeita pelo automático.
- A coluna é lida pela recepção (não é saúde).

### `ronda_itens`

Uma linha por pessoa, por fase, por dia.

| Coluna | Tipo | Nota |
|---|---|---|
| `id` | uuid | |
| `organization_id` | uuid | RLS |
| `data` | date | dia da Ronda (Brasília) |
| `fase` | text | lista fechada (ver Fases) |
| `aluno_id` | uuid nulo | um dos dois alvos |
| `lead_id` | uuid nulo | um dos dois alvos |
| `tarefa_id` | uuid nulo | quando o item vem de uma tarefa |
| `responsavel_id` | uuid nulo | professor; nulo = Ronda geral |
| `motivo` | text | texto neutro, sem saúde |
| `feito_em` | timestamptz nulo | |
| `feito_por` | uuid nulo | |
| `contato_id` | uuid nulo | o contato que fechou o item |
| `created_at` | timestamptz | |

- Exatamente um alvo (`aluno_id` ou `lead_id`), por `check`.
- Único por (`organization_id`, `data`, `fase`, alvo), em dois índices parciais (um por alvo). O `on conflict` repete o predicado.
- Ninguém insere pela API: só a rotina e o gatilho do lead novo.

### `ronda_contatos`

| Coluna | Tipo | Nota |
|---|---|---|
| `id` | uuid | |
| `organization_id` | uuid | RLS |
| `aluno_id` / `lead_id` | uuid nulo | um dos dois |
| `item_id` | uuid nulo | o item da Ronda, quando houver |
| `canal` | text | `ligacao`, `whatsapp`, `email`, `pessoal` |
| `resultado` | text | `registro`, `objecao`, `agendado` |
| `objecao` | text nulo | obrigatório quando `resultado = objecao` |
| `agendado_para` | timestamptz nulo | obrigatório quando `resultado = agendado`, no futuro |
| `comentario` | text | obrigatório, não vazio |
| `criado_por` | uuid | |
| `created_at` | timestamptz | |

- Grava só pela RPC `registrar_contato_ronda` (`security definer`), que confere quem chama, marca o item como feito e, se o item tem `tarefa_id`, fecha a tarefa pelo caminho de desfecho que já existe.
- Não se edita nem se apaga pela API.
- Contato em item de dia anterior é recusado: o histórico é só leitura.

### `ronda_scripts`

| Coluna | Tipo | Nota |
|---|---|---|
| `id` | uuid | |
| `organization_id` | uuid nulo | nulo = texto padrão da ArkeFit |
| `fase` | text | |
| `texto` | text | aceita `{nome}`, `{primeiro_nome}`, `{academia}` |
| `updated_at` | timestamptz | |

- Único por (`organization_id`, `fase`); o texto da academia vence o padrão.
- A academia edita o dela (gestor). O padrão da ArkeFit nasce por migration.

## Fases da academia

Lista fechada de `fase`. "Geral" = `responsavel_id` nulo.

| Grupo | Fase (`fase`) | Regra | Para quem |
|---|---|---|---|
| Interessados | `lead_novo` | lead em `novo`, sem contato registrado; fica até o primeiro contato | Geral |
| | `experimental_amanha` | `aula_experimental_em` é amanhã | Geral |
| | `visitou_nao_fechou` | `aula_experimental_em` foi ontem e o lead não está em `matriculado` nem `perdido` | Geral |
| | `indicacao` | lead com origem indicação, sem contato | Geral |
| Vendas e renovação | `renovacao` | matrícula ativa em plano trimestral, semestral ou anual cujo próximo ciclo (`data_inicio` + n × periodicidade) cai nos próximos 10 dias | Geral |
| | `mensalidade_atrasada` | tarefa aberta de cobrança da academia | Geral |
| | `ex_aluno` | matrícula `cancelada_em` há exatamente 30, 90 ou 180 dias, e sem matrícula ativa | Geral |
| Fidelização | `faltoso` | tarefa aberta de inércia da academia | Professor |
| | `risco` | tarefa aberta de engajamento baixo da academia | Professor |
| | `pos_venda` | matrícula com `data_inicio` há exatamente 7, 30, 60 ou 90 dias | Professor |
| | `aniversario` | `data_nascimento` com dia e mês de hoje, aluno ativo | Professor |
| Retornos | `retorno` | contato com `resultado = agendado` e `agendado_para` hoje | Quem agendou |

- **Professor:** o professor de referência do aluno; sem professor, vai para a Ronda geral.
- **Aluno do Método:** faltoso, risco e pós-venda ficam com o mentor (as tarefas já são do mentor pelo `dono`); a academia vê só renovação, mensalidade e aniversário.
- **Saúde:** tarefa de saúde (`tarefa_de_saude()`) nunca vira item.
- **Objetivo do dia:** total de itens do dia visíveis para quem olha; a porcentagem é a dos feitos. Item não feito não é copiado para o dia seguinte: volta só se a pessoa continuar na condição.
- **Lead novo durante o dia:** gatilho em `leads` cria o item `lead_novo` (ou `indicacao`) de hoje, sem duplicar.

## A rotina da madrugada

- `gerar_ronda_do_dia(data)`, idempotente (`on conflict do nothing`), por todas as academias ativas.
- Agendada no pg_cron **por migration**, por volta de 04:00 de Brasília (07:00 GMT), depois das rotinas que abrem tarefas. Registra a execução para o alerta de rotinas. O roteiro de reconstrução é gerado de novo (`rotinas.mjs --escrever`).
- Itens de mais de 12 meses saem na mesma rotina (os contatos ficam).

## A tela

- **Menu da academia:** **Ronda Diária** logo abaixo de **Atendimento (Fila)**. (Superado em 01/12/2026: fica logo depois do **Funil de Vendas**.) A fila continua com todos os tipos de tarefa; as tarefas de cobrança, inércia e engajamento baixo aparecem também na Ronda, e são as mesmas linhas. Retenção continua como relatório. (Corrigido em 25/11/2026: a fila que a academia trabalha é o Atendimento, e não a Retenção.)
- **Gestor e recepção** abrem na Ronda geral, com filtro por professor. **Professor** abre na dele.
- **Três colunas** (no celular, uma por vez, com voltar):
  1. **Fases:** os quatro grupos com "feitos / total" e visto na fase fechada; no alto, o Objetivo do dia com a porcentagem e o seletor de data (dias anteriores só leitura).
  2. **Pessoas da fase:** nome, idade, situação (ativo, inadimplente, Método) e sinal de "contatado hoje".
  3. **Ficha:** matrícula, último acesso e vencimento; contadores por canal; motivo; botão **Script**; registro (canal, resultado, objeção ou data e hora do retorno, comentário obrigatório); histórico de contatos e de objeções.
- **Abrir no WhatsApp:** com o canal WhatsApp, abre `https://wa.me/55<telefone>?text=<script>` com o telefone só em dígitos. Sem telefone, o botão fica desligado com o aviso. Ao voltar, a pessoa registra o resultado.
- **Fazer indicação:** cria um lead no Funil com origem indicação e o aluno que indicou na observação.
- **Scripts:** aba de configuração dentro da Ronda (gestor).
- Fora agora: envio em massa, objetivo por pessoa (etapa 4).

## Segurança

- RLS com **uma regra por tabela e operação**.
  - `ronda_itens`: leitura para gestor e recepção (toda a academia, menos itens de saúde, que não existem por construção) e para o professor (os dele e os gerais). Sem inclusão, alteração ou exclusão pela API.
  - `ronda_contatos`: leitura para quem lê o alvo; inclusão só pela RPC.
  - `ronda_scripts`: leitura para a equipe da academia e o padrão; escrita do gestor na linha da academia.
- Funções `security definer` conferem quem chama; funções de gatilho nascem sem EXECUTE para o PUBLIC (bloco de revogação).
- Sessão simulada segue as regras de sempre.

## Erros

- Erro de carregamento mostra `<ErroAoCarregar>`, nunca a lista vazia.
- Comentário vazio, objeção sem texto e retorno sem data futura: recusados na tela e no banco.
- Contato em dia anterior: recusado no banco.
- A RPC devolve o motivo da recusa pelo código (`P0001`).

## Testes e prova

- Regras puras em `src/lib/rondaDiaria.ts`, com teste ao lado: fase de cada pessoa, marcos de pós-venda e de ex-aluno, próximo ciclo da renovação, script com os campos, link do WhatsApp com o telefone em dígitos.
- Guarda nova: `rondaSemSaude.guarda.test.ts` (a geração da Ronda exclui tarefa de saúde).
- Banco, em transação desfeita: a rotina gera as fases; professor vê só os dele e os gerais; recepção sem saúde; contato fecha a tarefa; duplicado recusado; contato em dia anterior recusado; aluno do Método sem fidelização na academia.
- Tela na Ponto Alto, no computador e no celular.
- Defeito plantado para ver o teste falhar.

## Documentação na entrega

- Artigo da Central de Ajuda sobre a Ronda Diária (o de Retenção fica, porque a tela continua como relatório); `npm run ajuda:indice`.
- `CLAUDE.md`: a regra do WhatsApp passa a permitir o botão que abre o WhatsApp do aparelho; o envio pelo sistema continua fora.
- Registro em `docs/registro/` com a linha "Conferido".
