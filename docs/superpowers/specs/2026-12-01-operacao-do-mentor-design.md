# Operação do mentor: Integrado e Elite, agenda da jornada, pré-consulta, check-in semanal e score

Especificação de 01/12/2026. Ela parte do fluxo original da Jornada ARKE® (o pós-fechamento, em imagem), dos dois documentos que o responsável montou com o Gemini e das decisões dele no mesmo dia. Aguarda a revisão dele antes do plano de implementação.

Esta é a **primeira etapa** do lado do mentor: a operação. A IA que ajuda o mentor (o dossiê antes da 1ª consulta, a triagem do check-in, a mensagem de resgate e o resumo de 30, 60 e 90 dias) é a **segunda etapa**, que se apoia nos dados que esta cria.

## Objetivo

O mentor abre o dia e a fila já diz o que fazer com cada aluno: quem está no vermelho, que consulta vence e em que prazo, quem mandou o check-in da semana, quem precisa de reconhecimento. Os prazos e as cadências respeitam o que o aluno comprou, Integrado ou Elite.

O aluno, por sua vez, sabe qual é o próximo marco da jornada, recebe o pedido da pré-consulta três dias antes e responde o check-in da semana em menos de um minuto.

**Sucesso:**
- cada aluno do Método nasce com a agenda da jornada dele, e as consultas aparecem na fila do mentor com o prazo;
- o prazo do chat e a cadência de ajuste seguem o nível;
- o protocolo pré-consulta substitui o link do Shaped, com as nossas ferramentas;
- o check-in semanal é respondido no app e lido pelo mentor;
- o score do aluno (0 a 100, contra as metas dele) aparece para ele e para o mentor;
- a fila tem semáforo: vermelho, amarelo e verde.

## O que já existe e não muda

- **Os chamados por sensores:** sem sinal, ciclo vencido, dor e pedido de ajuste.
- **O prazo em horas de expediente** (`prazo_util`, `sla_mentor_horas`), e a prioridade, que sobe no Elite (`trg_tarefas_bump_prioridade_elite`).
- **O avanço automático de fases,** com a trava por dor.
- **A sugestão de progressão de carga.**
- **O rascunho de resposta no chat,** com aprovação do mentor.
- **O Mapa Completo** como acolhimento M.A.P.A., a **Leitura Postural** (pela equipe e no celular da pessoa) e a **avaliação física pela mentoria**.
- **A carteira, a carga por mentor e a capacidade da célula.**

## Decisões do responsável (01/12/2026)

| Tema | Decisão |
|---|---|
| Por onde começar | Pela operação; a IA vem depois |
| Score | De 0 a 100, só contra as metas do próprio aluno, sem comparação com a turma |
| Consultas | O vídeo é por fora (Google Meet ou similar, com o link na consulta); a agenda, os lembretes e o registro ficam no sistema |
| WhatsApp | Fora do sistema como canal, como sempre. O aviso vai por push e e-mail, e o mentor pode abrir o WhatsApp do aparelho com o texto pronto (o botão que já existe na Ronda) |
| Composição corporal | Só pela avaliação física, nunca por foto. **Superado em 02/12/2026:** passa a valer a estimativa por foto, calculada no celular (`2026-12-02-composicao-corporal-por-foto-design.md`) |

## 1. Integrado e Elite na operação

A tabela da cadência fica num lugar só (`cadencia_do_nivel`, no banco, com o espelho em `src/lib/cadenciaMetodo.ts` e um teste que confere os dois):

| | Integrado | Elite |
|---|---|---|
| Prazo da resposta no chat | 24 horas de expediente | 4 horas de expediente |
| Ajuste de treino e dieta | a cada 4 a 6 semanas | a cada 2 semanas, ou sob demanda |
| Consultas depois dos 90 dias | a cada 60 a 90 dias | a cada 30 a 45 dias |
| Capacidade por mentor (referência) | 80 a 120 alunos | 25 a 40 alunos |

- **O prazo do chat:** a mensagem do aluno sem resposta vira chamado com o prazo do nível, pelo mesmo gatilho de horas de expediente.
- **O ajuste de treino e dieta:** quando o ciclo do nível vence sem uma versão nova publicada, nasce o chamado "Revisão do plano".
- **A capacidade:** a tela de Operação passa a mostrar a carga por mentor em "alunos equivalentes" (um Elite pesa como três Integrados, pela referência da tabela) e avisa quando passa do teto.

## 2. A agenda da jornada

- **Tabela `consultas_metodo`:** aluno, tipo, data prevista, data marcada, link da chamada (opcional), status (`prevista`, `marcada`, `feita`, `faltou`, `remarcada`), resumo do mentor e próximo passo.
- **Os tipos:** `primeira` (a 1ª consulta, o diagnóstico), `revisao_30`, `revisao_60`, `transformacao_90` e `periodica`.
- **Nascem sozinhas** quando o aluno entra no Método:
  - a 1ª consulta prevista para 2 a 3 dias depois;
  - as de 30, 60 e 90 dias contadas da 1ª consulta feita;
  - depois dos 90 dias, a próxima periódica pela cadência do nível, a cada consulta feita.
- **Na fila do mentor:** cada consulta prevista vira chamado "Marcar a consulta", com prazo. A consulta marcada mostra a data, o link e o botão de registrar.
- **O registro da consulta:** o resumo e o próximo passo, num formulário curto. A consulta feita fecha o chamado e agenda a próxima.
- **O aluno vê** no app o próximo marco ("Sua revisão de 30 dias: 12/12, às 19h, com o link da chamada") e o histórico.
- **A ligação com o resto:** a revisão de 90 dias puxa o comparativo (o Mapa de novo, a leitura postural em desenho e as medidas, o dia 0 lado a lado com o dia 90). O comparativo em si é a segunda etapa; aqui fica só o lugar para ele.

## 3. O protocolo pré-consulta (D-3)

- **Três dias antes de cada consulta marcada,** o aluno recebe o aviso (push e e-mail) e um cartão na home ("Prepare a sua consulta"), que vira a **Próxima Ação** dele (`definirProximaAcao`). São três itens:
  1. **atualizar o peso** (e a cintura, se quiser);
  2. **refazer a leitura postural** no próprio celular (a autoleitura que acabou de entrar), opcional;
  3. **o questionário curto**, com 5 perguntas, como "Como está sendo seguir seu plano?", conquistas, dificuldades, energia e sono.
- **O mentor vê na consulta** o que o aluno preencheu e o que ficou em branco. Faltando 1 dia sem nada preenchido, nasce um chamado amarelo "Pré-consulta pendente".
- **Substitui o link do Shaped.** Nada sai para ferramenta de fora.
- **Os dados de saúde** (dor, sono, energia) ficam onde a regra já manda: só quem atende a saúde lê, e no Método só o mentor.

## 4. O check-in semanal

- **Uma vez por semana,** no dia que o aluno escolher (padrão: domingo), o app pede o check-in. Ele responde em menos de um minuto:
  - quantos treinos fez, contra a meta;
  - alimentação, hidratação, sono, energia, humor e estresse, cada um numa escala curta;
  - uma linha opcional: "Algo que o seu mentor precisa saber?".
- **Tabela `checkins_semanais`:** aluno, semana, respostas e comentário. A tabela `checkins` de hoje (a presença do dia) continua como está.
- **O mentor** vê o check-in na ficha (aba Evolução) e na fila: o check-in com um sinal de alerta (dor, sono ruim duas semanas seguidas, ou "preciso de ajuda") abre chamado amarelo, e o check-in sem nada de anormal fica só registrado. A resposta do mentor vai pelo chat que já existe.
- **Faltou o check-in** duas semanas seguidas: entra no score e acende o amarelo.
- **Dor, pedido de ajuda e falta justificada não tiram ponto,** a regra do produto.

## 5. O score do aluno

- **De 0 a 100, contra as metas do próprio aluno,** recalculado uma vez por semana (e quando chega um check-in). Três partes, com os pesos numa constante com versão, para calibrar:

| Parte | O que mede | Peso inicial |
|---|---|---|
| Constância | Treinos feitos sobre a meta de dias por semana, nas últimas 4 semanas | 50 |
| Acompanhamento | Check-ins semanais respondidos e pré-consultas preenchidas | 30 |
| Hábitos | Água e dieta marcadas no app, sobre as metas dele | 20 |

- **Sem comparação com a turma** e sem nada corporal (o peso não entra no score).
- **Regra pura** em `src/lib/scoreMetodo.ts`, com o espelho em SQL para a rotina e um teste que confere os dois.
- **O aluno vê** o número e as três partes, com o que fazer para subir ("2 de 3 treinos desta semana").
- **O mentor vê** o número e a tendência na carteira e na fila.

## 6. O semáforo na fila

- **Vermelho (risco de evasão):** os chamados de sem sinal que já existem, mais score em queda de 15 pontos ou mais em 2 semanas.
- **Amarelo (ponto de atenção):** dor relatada (já existe), check-in com alerta, check-in faltando 2 semanas e pré-consulta pendente no D-1.
- **Verde (tração e reconhecimento):** score de 80 ou mais por 3 semanas seguidas. Não é chamado com prazo: é uma lista "Reconheça" no topo da fila, com o botão de mensagem e o botão que abre o WhatsApp do aparelho com o texto pronto.
- **A ordem da fila** não muda (vencidos, prioridade, prazo); o semáforo é a cor e o filtro.

## Fora desta etapa

- **A IA** (dossiê, triagem do check-in, resgate e resumo de evolução): é a etapa 2.
- **O comparativo visual de 90 dias:** é a etapa 2.
- **Comunidade, desafios e indicações** (L.E.G.A.D.O.): depois.
- **A videochamada dentro do sistema:** não.

## Segurança

- Uma regra por tabela e operação, mais a restritiva das duas etapas. As tabelas novas têm `aluno_id`, então são do aluno, do mentor dele e da equipe do Método (`equipe_metodo()`); a academia não lê o check-in semanal nem a pré-consulta, porque têm saúde (`tarefasPorDono.guarda` e uma guarda nova, `checkinSemanalSemAcademia.guarda`).
- A escrita do aluno vai por RPC `security definer`, que confere o aluno, e o PATCH confere as linhas.
- As rotinas (agenda, D-3, score semanal) nascem por migration no pg_cron, registram a execução sem engolir erro e entram no roteiro de reconstrução.
- A saída do aluno alcança as tabelas novas (`saidaDoAluno.guarda`).
- Na sessão simulada, o aluno não responde pelo outro (`perfilSimulado.guarda`).

## Testes e prova

- **Regra pura:**
  - a cadência por nível;
  - o score (cada parte, os limites, dor e falta justificada sem tirar ponto);
  - as datas da agenda;
  - o semáforo.
- **Espelhos:** os de SQL conferidos com os mesmos casos.
- **Banco, em transação desfeita:**
  - a agenda nasce na entrada do Método;
  - a consulta feita agenda a próxima;
  - o D-3 vira Próxima Ação e o D-1 vazio vira chamado;
  - o check-in com alerta abre chamado;
  - a academia não lê check-in nem pré-consulta;
  - o prazo do chat segue o nível.
- **Tela,** no computador e no celular:
  - a fila com o semáforo e o "Reconheça";
  - a consulta marcada e registrada;
  - no app, o check-in e a pré-consulta;
  - o score para o aluno e para o mentor.
- **Defeito plantado** para ver um teste falhar.

## Documentação

- Central de Ajuda: o artigo da Mentoria (Visão Master) e os do app do aluno (check-in, pré-consulta, score, próximos marcos); `npm run ajuda:indice`.
- O registro em `docs/registro/metodo-arke.md`, com a linha "Conferido".
