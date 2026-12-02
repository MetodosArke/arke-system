# Plano: operação do mentor (etapa 1)

Especificação: `docs/superpowers/specs/2026-12-01-operacao-do-mentor-design.md`. Branch `mentor-operacao`. Sem push, sem PR, sem aplicar em produção: o plpgsql é provado em transação desfeita (`rodar-sql.mjs`), e o `types.ts` vai à mão.

## Decisões onde a especificação é omissa

1. **Tipos de chamado sem enum novo.** `alter type ... add value` não pode ser usado na mesma transação, e a prova é em transação desfeita. Os chamados novos usam tipos que já existem, e a origem (`origem_evento`) diz o que são: `consulta:`, `preconsulta:`, `checkin_alerta:`, `checkin_falta:`, `score_queda:`, `revisao_plano:` e `chat:`. O semáforo sai da origem e do tipo (`src/lib/semaforoMentor.ts`).
2. **Cadência:** o ajuste vence no fim da janela (Integrado 6 semanas, Elite 2); a consulta periódica fica prevista no começo da janela (Integrado 60 dias, Elite 30). O teto da Operação é 120 alunos equivalentes por mentor (o máximo do Integrado; o Elite pesa 3, e 40 × 3 = 120).
3. **Agenda:** a 1ª consulta fica prevista para 2 dias depois da entrada. O chamado "Marcar a consulta" nasce 7 dias antes da data prevista (a 1ª, na hora). É um chamado por consulta: marcar muda o chamado para `aguardando`, com a data e o prazo de registrar até o dia seguinte; registrar fecha com o resumo como desfecho. "Faltou" fecha a consulta e prevê outra do mesmo tipo para 2 dias depois. Remarcar uma consulta marcada grava o status `remarcada`.
4. **Semana:** domingo a sábado, como a Pontuação ARKE. O check-in semanal é da semana em que foi respondido (um por semana). O score usa as 4 semanas fechadas antes da data, desde a entrada no Método; o check-in da semana corrente entra só como bônus (não pune a semana em andamento).
5. **Score (versão 1):** constância = média de min(dias de treino ÷ meta, 1) nas semanas contadas; a semana com dor, pedido de ajuda ou falta justificada no check-in sai da conta (não tira ponto). Acompanhamento = (check-ins + pré-consultas preenchidas) ÷ (semanas + pré-consultas devidas). Hábitos = metade água (média de min(água ÷ meta, 1) por dia) e metade dieta (dias com a dieta marcada), cada metade só se o aluno tem a meta (sem meta, a metade vale cheia). Sem semana fechada desde a entrada, o score fica vazio.
6. **Alerta do check-in:** dor, "preciso de ajuda", ou sono 1–2 em duas semanas seguidas. A falta do check-in em 2 semanas seguidas e a queda de 15 pontos em 2 semanas abrem chamado pela rotina semanal. O motivo do chamado não diz o que o aluno respondeu (fica no check-in, que só o mentor lê).
7. **Chat:** a mensagem do aluno sem chamado aberto abre um (`chat:`), com o prazo do nível pelo gatilho do SLA; a resposta do mentor fecha os chamados de chat do aluno.
8. **Pré-consulta:** peso e cintura ficam na própria pré-consulta (o peso nunca entra no score). A leitura postural opcional usa a autoleitura no celular do aluno e grava em `leituras_posturais` com o aluno como autor, sem foto, pela base de saúde que já cobre a leitura feita pela equipe; o menor segue a trava do gatilho.
9. **Aviso D-3:** push e e-mail por uma edge function nova (`aviso-preconsulta`), chamada pelo cron às 10h, com a reserva em `consultas_metodo.aviso_d3_em`.
10. **Dia do check-in:** coluna `alunos.dia_checkin_semanal` (0 = domingo), gravada por RPC do aluno.

## Tarefas

### 1. Banco (`supabase/migrations/20261491010000_operacao_mentor_jornada.sql`)
- `cadencia_do_nivel(text)`; `consultas_metodo`, `preconsultas_metodo`, `checkins_semanais`, `score_metodo_semanal` (uuid, `organization_id`, `aluno_id`, uma regra de leitura do aluno e da equipe do Método, sem academia, mais a restritiva das duas etapas; escrita só por RPC).
- Gatilhos: agenda na entrada do Método, chamado de chat e fechamento na resposta, SLA do chat pelo nível em `aplicar_sla_util_mentor` (o `trg_ultimo_` continua o último).
- RPCs do mentor (`marcar_consulta_metodo`, `registrar_consulta_metodo`), do aluno (`responder_checkin_semanal`, `responder_preconsulta`, `gravar_autoleitura_preconsulta`, `definir_dia_checkin_semanal`), leituras (`get_fila_mentor` com origem, consulta e score; `get_reconheca_mentor`; `get_capacidade_mentores`).
- Funções das rotinas: `abrir_chamados_da_agenda`, `abrir_chamados_revisao_plano`, `abrir_chamados_preconsulta_d1`, `calcular_score_metodo`, `gravar_scores_da_semana`, `rodar_operacao_mentor_diaria`, `rodar_operacao_mentor_semanal`, `alunos_para_aviso_preconsulta`, `reservar_aviso_preconsulta`.
- Saída do aluno alcança as tabelas novas; EXECUTE de gatilho revogado.
- Teste: transação desfeita com os cenários da especificação. Commit: "Operação do mentor: banco".

### 2. Regras puras e espelhos
- `src/lib/cadenciaMetodo.ts`, `scoreMetodo.ts`, `agendaMetodo.ts`, `checkinSemanal.ts`, `semaforoMentor.ts`, com teste ao lado; `operacaoMentor.espelhos.test.ts` confere os números da migration contra os do TS.
- Commit: "Operação do mentor: regras puras e espelhos".

### 3. Rotinas (`20261492010000_operacao_mentor_rotinas.sql`)
- `arke-operacao-mentor-diaria`, `arke-operacao-mentor-semanal`, `arke-aviso-preconsulta` (edge function), cada uma registrando a execução sem engolir erro; `node scripts/migracao/rotinas.mjs --escrever`.
- Edge function `supabase/functions/aviso-preconsulta/` (`regras.ts` testável), `config.toml`.
- Commit: "Operação do mentor: rotinas e aviso D-3".

### 4. Prazo do chat e revisão do plano
- Já no banco (tarefa 1); aqui os testes do SLA pelo nível e da revisão, e o rótulo na fila. Commit junto da tarefa 5 se for só tela.

### 5. Agenda na fila e registro
- `src/components/superadmin/ConsultaDoChamado.tsx` (marcar, registrar, ver pré-consulta), na fila; `ConsultasDoAluno` na ficha. Commit: "Operação do mentor: agenda das consultas na fila".

### 6. Pré-consulta D-3 no app
- `src/pages/app/AlunoPreconsulta.tsx` (paginaPreguicosa, `/app/preconsulta/:consultaId`), Próxima Ação `preconsulta`, cartão do próximo marco. Commit: "Operação do mentor: pré-consulta no app".

### 7. Check-in semanal no app e na fila
- `src/pages/app/AlunoCheckinSemanal.tsx` (`/app/checkin-semanal`), Próxima Ação `checkin_semanal`, check-ins na ficha (aba Evolução). Commit: "Operação do mentor: check-in semanal".

### 8. Score para o aluno e o mentor
- `ScoreMetodoCard` na home do aluno do Método; número e tendência na carteira e na fila. Commit: "Operação do mentor: score".

### 9. Semáforo e "Reconheça"
- Cor e filtro na fila, lista "Reconheça" com mensagem e o botão do WhatsApp do aparelho (`linkWhatsApp`). Commit: "Operação do mentor: semáforo e Reconheça".

### 10. Capacidade em alunos equivalentes
- `OperacaoMentor` lê `get_capacidade_mentores`. Commit: "Operação do mentor: capacidade".

### 11. Central de Ajuda
- `vm-mentoria.md`, `app-metodo-arke.md`, `app-tela-inicial.md`; `npm run ajuda:indice`. Commit: "Operação do mentor: Central de Ajuda".

### 12. Guardas, prova e registro
- `checkinSemanalSemAcademia.guarda.test.ts`; listas de `acessosArkefit`, `perfilSimulado`, `duasEtapasNoBanco`, `saidaDoAluno`.
- `npm run check`, `npx vitest run`, Playwright local contra produção (Visão Master e app de um aluno do Método da Ponto Alto, computador e celular), defeito plantado.
- `docs/registro/metodo-arke.md` com "Conferido". Commit: "Operação do mentor: registro".
