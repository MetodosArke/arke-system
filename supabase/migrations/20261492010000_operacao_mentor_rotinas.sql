set lock_timeout = '5s';

-- As rotinas da operação do mentor (01/12/2026; as funções estão em
-- 20261491010000). Ordem: depois de publicar a função `aviso-preconsulta`.
--
-- O pg_cron agenda em GMT; Brasília é UTC-3, sem horário de verão desde 2019.
--
-- * `arke-operacao-mentor-diaria`, 10h GMT = 7h de Brasília: os chamados da
--   agenda (a consulta prevista a 7 dias), da pré-consulta pendente no D-1 e
--   da revisão do plano. Antes do expediente da célula (8h), para a fila
--   abrir o dia pronta.
-- * `arke-operacao-mentor-semanal`, segunda 9h GMT = 6h de Brasília: o score
--   da semana de cada aluno do Método, a queda de 15 pontos em 2 semanas e o
--   check-in faltando nas 2 semanas fechadas. Na segunda, e não no domingo:
--   o check-in de domingo (o dia padrão) já entrou.
-- * `arke-aviso-preconsulta`, 13h GMT = 10h de Brasília: o aviso D-3 por push
--   e e-mail (edge function), dentro da janela das 8h às 20h que a função
--   confere de novo.
--
-- As duas primeiras não têm bloco de exceção: se algo falha, o cron marca a
-- falha e o alerta de rotinas vê; o registro da execução só sai quando tudo
-- rodou. A terceira registra o desfecho pela própria função
-- (`_shared/execucao.ts`).

insert into public.execucoes_agendadas (nome, ultima_ok) values ('aviso-preconsulta', now())
on conflict (nome) do nothing;

select cron.unschedule(jobid) from cron.job where jobname = 'arke-operacao-mentor-diaria';
select cron.schedule('arke-operacao-mentor-diaria', '0 10 * * *', $cmd$select public.rodar_operacao_mentor_diaria()$cmd$);

select cron.unschedule(jobid) from cron.job where jobname = 'arke-operacao-mentor-semanal';
select cron.schedule('arke-operacao-mentor-semanal', '0 9 * * 1', $cmd$select public.rodar_operacao_mentor_semanal()$cmd$);

select cron.unschedule(jobid) from cron.job where jobname = 'arke-aviso-preconsulta';
select cron.schedule(
  'arke-aviso-preconsulta',
  '0 13 * * *',
  $cron$
    select net.http_post(
      url := 'https://lzyxqjibkfblrrjboylp.supabase.co/functions/v1/aviso-preconsulta',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'x-alerta-token', (select decrypted_secret from vault.decrypted_secrets where name = 'alerta_rotinas_token')
      ),
      body := '{}'::jsonb,
      timeout_milliseconds := 120000
    );
  $cron$
);
