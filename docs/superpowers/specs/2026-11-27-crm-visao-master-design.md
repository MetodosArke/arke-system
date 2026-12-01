# CRM da Visão Master: três frentes, temperatura e a Ronda da ArkeFit

Especificação de 27/11/2026, com o desenho aprovado pelo responsável na mesma data. É a etapa 3 do CRM da especificação da Ronda Diária (`2026-11-25-ronda-diaria-design.md`), adiantada porque as vendas da ArkeFit começam agora. A Ronda das academias (kanban, números, temperatura) vem depois, com o mesmo desenho.

## Objetivo

A equipe comercial da ArkeFit (hoje André e Jean, depois o time comercial) abre o dia e sabe com quem falar e por quê, nas três frentes de venda:
1. **Academias**, box, studios e similares (B2B);
2. **Pessoa física**: o Método ARKE direto, sem vínculo com academia (B2C);
3. **Profissionais**: personal trainers autônomos.

Cada lead tem frente, etapa, responsável e temperatura. A Ronda da ArkeFit, em kanban, traz as vendas e o cuidado com os clientes, e os números do topo mostram o resultado por frente e por responsável.

**Sucesso:**
- um lead de qualquer frente entra, é trabalhado e é ganho sem sair da Visão Master;
- a Ronda da ArkeFit é a lista do dia de vocês;
- os números do período saem sem planilha.

## Fora desta entrega

- **A Letícia e o agente comercial:** ficam exatamente como estão (decisão do responsável em 27/11). Nada muda no acionamento, no e-mail nem no que ela lê. Um lead manual de qualquer frente não aciona a Letícia.
- **A Ronda das academias:** o kanban, os números e a temperatura dela entram na entrega seguinte.
- **O Mapa ARKE como porta de entrada da pessoa física:** está pausado e entra quando o Mapa voltar.

## 1. O Pipeline com três frentes (`leads_comerciais`)

- **Coluna nova `frente`:** `academia`, `pessoa_fisica` ou `profissional`, com padrão `academia`; os leads atuais ficam como `academia`.
- **Coluna nova `tipo_negocio`,** só na frente academia: `academia`, `box`, `studio` ou `outro`.
- **Coluna nova `registro_profissional`** (CREF), opcional, só na frente profissional.
- **O campo `academia`** passa a ser obrigatório só na frente academia, por `check`. Nas outras, o nome da pessoa é o que vale.
- **Coluna nova `responsavel_id`:** quem da equipe ArkeFit cuida do lead. Novo lead nasce com quem criou; o do site, sem responsável, até alguém assumir.
- **Coluna nova `apresentacao_em`** (timestamptz nula): a apresentação agendada. Serve à temperatura e à Ronda.
- **Etapas:** os ids continuam (`novo`, `qualificacao`, `demonstracao`, `negociacao`, `ganho`, `perdido`). O rótulo de `demonstracao` passa a ser **"Apresentação agendada"** nas três frentes.
- **Tela** (`SuperAdminComercial`):
  - abas **Todas · Academias · Pessoa física · Profissionais**;
  - filtro por responsável e por temperatura;
  - o cartão mostra a frente, a temperatura e o responsável;
  - o formulário pede os campos da frente escolhida.
- **Ao ganhar:**
  - academia → o aviso de hoje ("crie a organização em Visão Geral");
  - pessoa física → abre a venda do Método direto (`VenderMetodo`), com nome e telefone preenchidos;
  - profissional → abre o cadastro de profissional autônomo, preenchido.
- **Contatos registrados:** a tabela nova `contatos_comerciais` (ver Ronda) guarda o histórico de cada lead, e a ficha do lead mostra esse histórico.

## 2. A temperatura (`src/lib/temperaturaLead.ts`, regra pura)

Pontuação de 0 a 100, depois a faixa: **quente** (70 ou mais), **morna** (40 a 69) e **fria** (abaixo de 40). Ganho e perdido não têm temperatura.

| Fator | Pontos |
|---|---|
| Etapa | novo 10 · qualificação 25 · apresentação agendada 40 · negociação 55 |
| Último contato registrado | hoje ou ontem +20 · até 3 dias +12 · até 7 dias +5 · mais de 14 dias −15 · nunca −5 |
| Apresentação | agendada no futuro +15 · feita (data passada) e o lead ainda aberto +10 |
| Origem indicação | +10 |
| Dias parado na etapa (`status_desde`) | até 3 +5 · 8 a 14 −10 · mais de 14 −20 |

O resultado fica entre 0 e 100. Os pesos ficam numa constante com versão, para calibrar depois. A faixa é calculada na tela e na rotina da Ronda (espelho em SQL, `temperatura_lead_comercial()`, com um teste que confere os dois com os mesmos casos).

## 3. A Ronda da ArkeFit

### Dados

- **`ronda_arkefit_itens`:** uma linha por alvo, por fase, por dia. Colunas:
  - `id`, `data`, `fase`, `motivo` (texto neutro), `responsavel_id` (nulo = geral);
  - os alvos, exatamente um, por `check`: `lead_id` (de `leads_comerciais`), `organization_id` ou `aluno_id` (aluno do Método direto);
  - `feito_em`, `feito_por`, `contato_id`, `created_at`.
  - Único por (data, fase, alvo), com índices parciais; o `on conflict` repete o predicado.
- **`contatos_comerciais`:** `id`, um alvo (`lead_id`, `organization_id` ou `aluno_id`), `item_id`, `canal` (`ligacao`, `whatsapp`, `email`, `pessoal`, `reuniao`), `resultado` (`registro`, `objecao`, `agendado`, `apresentacao_marcada`), `objecao`, `agendado_para`, `comentario` (obrigatório), `criado_por`, `created_at`.
  - Grava só pela RPC `registrar_contato_comercial`, que marca o item feito.
  - Se o resultado é `apresentacao_marcada`, preenche `apresentacao_em` e move o lead para `demonstracao`.
  - Não se edita nem se apaga.
- **`ronda_arkefit_scripts`:** o roteiro por fase e por frente (padrão por migration, editável pelo Sócio).
- **RLS:**
  - lê e grava quem tem `acesso_arkefit('comercial')`, com as duas etapas (como o resto da Visão Master), mais o Sócio;
  - escrita só pela RPC e pela rotina;
  - os itens de cliente (academia em risco, trial, pós-implantação, mensalidade B2B) também ficam visíveis para `acesso_arkefit('suporte')` e `acesso_arkefit('financeiro')`, conforme a fase (ver a tabela);
  - registrar em `ROTAS_DA_VISAO_MASTER` e `CHAMADAS_DA_VISAO_MASTER`.

### Fases

| Grupo | Fase | Regra | Área |
|---|---|---|---|
| Vendas | `lead_novo` | lead aberto em `novo`, sem contato registrado | comercial |
| | `apresentacao_amanha` | `apresentacao_em` é amanhã | comercial |
| | `apresentou_nao_fechou` | `apresentacao_em` foi ontem e o lead segue aberto | comercial |
| | `lead_esfriando` | lead aberto que **cai de faixa para fria** e está há 7 dias ou mais sem contato | comercial |
| | `indicacao` | lead aberto com origem indicação, sem contato | comercial |
| Clientes | `trial_vencendo` | organização em `trial` que vence em até 7 dias | comercial |
| | `pos_implantacao` | organização ativa há exatamente 7 ou 30 dias | suporte |
| | `academia_em_risco` | pelos números de `org_churn_metrics`: constância de 7 dias abaixo de 30% ou cancelamentos do mês em 5% dos alunos ou mais | suporte |
| | `mensalidade_b2b` | cobrança B2B vencida e em aberto | financeiro |
| | `metodo_direto` | aluno da organização do Método direto aos 7, 30 e 90 dias da adesão | comercial |
| Retornos | `retorno` | contato com `resultado = agendado` e `agendado_para` hoje | quem agendou |

- **Responsável:** o do lead; nos itens de cliente, nulo (Ronda geral da área).
- **A rotina** `gerar_ronda_arkefit(data)`:
  - idempotente;
  - agendada no pg_cron por migration logo depois da Ronda das academias (08:20 GMT);
  - registra a execução sem engolir erro (a lição da revisão da Ronda);
  - gera o roteiro de reconstrução de novo (`rotinas.mjs --escrever`).
- **Retorno para hoje mesmo:** nasce na hora pela RPC, como na Ronda das academias.

### Tela (`/superadmin/ronda`, no menu logo depois do Pipeline)

- **Kanban** com três colunas (Vendas, Clientes, Retornos).
  - Cartão por item: nome, frente, fase, motivo, temperatura (nos leads) e responsável.
  - Ações no cartão: **WhatsApp** (`wa.me` com o roteiro), **Registrar**, e abrir a ficha.
- **Ficha lateral:** dados, roteiro, registro do contato (com "apresentação marcada" e "retorno"), histórico e objeções.
- **Filtros:** frente, responsável e "só os meus". Dias anteriores só leitura.
- **Os números no topo:**
  - **hoje:** Objetivo do dia (feitos sobre o total) e contatos por canal;
  - **no período** (7 ou 30 dias), por frente e por responsável: leads novos, apresentações feitas, ganhos, conversão (ganhos sobre leads que saíram do aberto no período), receita nova por mês (soma da mensalidade das organizações e das adesões ganhas no período, quando houver o valor) e o tempo médio do novo ao ganho.
  - Os números saem de uma função `security invoker` (`numeros_crm_arkefit(_inicio, _fim)`), com o RLS de quem pede.

## Segurança

- Uma regra por tabela e operação, mais a restritiva das duas etapas.
- `security definer` confere `acesso_arkefit` e as duas etapas.
- Gatilhos sem EXECUTE para o PUBLIC.
- `on conflict` com o predicado do índice parcial.
- O aluno do Método direto entra na Ronda só com nome e motivo neutro: nada de saúde, nada de anamnese (`rondaSemSaude.guarda`, ou uma guarda nova equivalente).
- A saída do aluno (`anonimizar_dados_do_aluno`) apaga os itens dele e tira o texto dos contatos, como na Ronda das academias.

## Testes e prova

- **Regra pura:** temperatura (cada fator, os limites das faixas, ganho e perdido sem temperatura), o espelho em SQL com os mesmos casos e os números do período com dados sintéticos.
- **Banco, em transação desfeita:**
  - a rotina gera cada fase e não duplica;
  - quem não é comercial não lê;
  - suporte e financeiro só veem as fases deles;
  - a apresentação marcada move o lead;
  - o retorno de hoje nasce na hora;
  - a saída do aluno alcança a Ronda.
- **Tela,** no computador e no celular: um lead de cada frente criado, trabalhado e ganho (pessoa física abrindo a venda do Método preenchida), e a Ronda com os números.
- **Defeito plantado** para ver um teste falhar.

## Documentação

- A Central de Ajuda da Visão Master: o artigo do Pipeline atualizado e o artigo novo da Ronda da ArkeFit (`npm run ajuda:indice`).
- `docs/SEGURANCA.md`, se mudar acesso.
- O registro em `docs/registro/comercial.md` com a linha "Conferido".
