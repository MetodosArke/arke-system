-- MIGRAÇÃO — passo 2, no projeto NOVO, depois de restaurar o schema.
--
-- O que um dump de schema do `public` NÃO traz, e por isso mora aqui:
--
--  * Os buckets de Storage. Eles são linhas em `storage.buckets`, que é dado e
--    não schema — e o schema `storage` já existe no projeto novo, então dumpá-lo
--    junto só produziria conflito.
--  * As regras de `storage.objects`. Mesma razão: a tabela é do Supabase, as
--    regras são nossas.
--  * Os tokens do Vault. O Vault cifra com uma chave que é do projeto, então
--    segredo copiado de outro projeto não decifra nunca mais. Aqui eles nascem
--    de novo. Os `if not exists` das migrations originais existem para não
--    trocar token em produção; neste arquivo a criação é incondicional, porque
--    o projeto é novo e o que estiver lá é lixo de restauração.
--  * As rotinas do pg_cron. `cron.job` pertence à extensão, e o pg_dump ignora
--    tabela de extensão. As que chamam edge function trazem a URL do projeto
--    escrita por extenso — é por isso que recriá-las é obrigatório, e não
--    opcional: restauradas como estavam, apontariam para o projeto antigo.
--
-- Os tokens e as rotinas NÃO são escritos à mão: os dois blocos entre as
-- marcas `>>>` e `<<<` são gerados por `node scripts/migracao/rotinas.mjs
-- --escrever` a partir das migrations que agendam cada rotina, na ordem da
-- reconstrução do banco. Rotina nova entra pela migration; o teste
-- `src/lib/rotinasBanco.guarda.test.ts` falha até o roteiro ser gerado de
-- novo. Até 06/10/2026 a lista era escrita aqui, com 14 rotinas, e o
-- `unschedule` de tudo apagava as outras que as migrations tinham criado.
--
-- Antes de rodar: se o projeto de destino não for lzyxqjibkfblrrjboylp, troque
-- esse endereço em todo o bloco de rotinas (cada `net.http_post` o traz).

-- ---------------------------------------------------------------- Storage ---

-- Os 11 buckets de produção (retrato de 06/10/2026, `equipe-arkefit-documentos`,
-- de 20261430010000, e `avaliacao-postural`, de 20261470010000). Os que uma migration cria
-- ou altera têm aqui os mesmos valores dela, e `src/lib/bucketsBanco.guarda.test.ts`
-- falha se um bucket novo de migration ficar fora desta lista (como ficou
-- `termos-biometria`, de 20261250010000, até 06/10/2026). Avatars, dietas,
-- email-assets e os dois de exercício nasceram pelo painel, antes das
-- migrations: para eles, esta lista é o registro.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('atestados',         'atestados',         false,  5242880, array['application/pdf','image/jpeg','image/png','image/webp']),
  ('avaliacao-postural', 'avaliacao-postural', false, 2097152, array['image/jpeg']),
  ('avatars',           'avatars',           true,   1572864, array['image/png','image/jpeg','image/webp','image/svg+xml']),
  ('chat-videos',       'chat-videos',       false, 10485760, array['video/mp4','video/webm','video/quicktime']),
  ('dietas',            'dietas',            false,  3145728, array['image/png','image/jpeg','image/webp','application/pdf']),
  ('email-assets',      'email-assets',      true,   2097152, null),
  ('equipe-arkefit-documentos', 'equipe-arkefit-documentos', false, 10485760, array['application/pdf','image/jpeg','image/png']),
  ('exercicio-imagens', 'exercicio-imagens', true,   5242880, array['image/png','image/jpeg','image/webp','image/gif']),
  ('exercicio-videos',  'exercicio-videos',  true,  15728640, array['video/mp4','video/webm','video/quicktime']),
  ('feed-images',       'feed-images',       true,   5242880, array['image/png','image/jpeg','image/webp','image/gif']),
  ('termos-biometria',  'termos-biometria',  false,  5242880, array['application/pdf','image/jpeg','image/png','image/webp'])
on conflict (id) do update
   set public = excluded.public,
       file_size_limit = excluded.file_size_limit,
       allowed_mime_types = excluded.allowed_mime_types;

-- As regras são as vigentes nas migrations: uma por operação para
-- `authenticated`, mais a leitura pública para `anon` (20261214010000), com
-- o termo da digital na leitura e na inclusão (20261250010000), o teto
-- diário de envio na inclusão (20261322010000) e os documentos da equipe
-- ArkeFit na leitura, na inclusão e na exclusão (20261430010000) e as fotos
-- da avaliação postural nas mesmas três (20261470010000).
-- `bucketsBanco.guarda` confere cada uma contra a última versão das migrations.
drop policy if exists "objetos: leitura pública" on storage.objects;
drop policy if exists "objetos: leitura" on storage.objects;
drop policy if exists "objetos: inclusão" on storage.objects;
drop policy if exists "objetos: alteração" on storage.objects;
drop policy if exists "objetos: exclusão" on storage.objects;

create policy "objetos: leitura pública"
  on storage.objects for select to anon
  using (
    bucket_id = any (array['avatars','email-assets','exercicio-videos','exercicio-imagens','feed-images'])
  );

create policy "objetos: leitura"
  on storage.objects for select to authenticated
  using (
    (bucket_id = any (array['avatars', 'email-assets', 'exercicio-videos', 'exercicio-imagens', 'feed-images']))
    or ((bucket_id = any (array['atestados', 'chat-videos', 'termos-biometria'])) and public.pode_acessar_atestado(name))
    or (bucket_id = 'equipe-arkefit-documentos' and public.pode_ver_documento_equipe_arkefit(name))
    or (bucket_id = 'avaliacao-postural' and public.pode_ver_foto_postural(name))
  );

create policy "objetos: inclusão"
  on storage.objects for insert to authenticated
  with check (
    (
      (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text)
      or (bucket_id = 'feed-images' and (storage.foldername(name))[1] = (select auth.uid())::text)
      or (bucket_id = any (array['exercicio-videos', 'exercicio-imagens']) and public.pode_gravar_midia_exercicio((storage.foldername(name))[1]))
      or (bucket_id = any (array['atestados', 'chat-videos']) and public.pode_acessar_atestado(name))
      or (bucket_id = 'termos-biometria' and public.pode_gravar_termo_biometria(name))
      or (bucket_id = 'equipe-arkefit-documentos' and public.pode_ver_documento_equipe_arkefit(name))
      or (bucket_id = 'avaliacao-postural' and public.pode_gravar_foto_postural(name))
    )
    and public.envio_dentro_do_teto(bucket_id, name)
  );

create policy "objetos: alteração"
  on storage.objects for update to authenticated
  using (
    (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text)
    or (bucket_id = any (array['exercicio-videos','exercicio-imagens'])
        and public.pode_gravar_midia_exercicio((storage.foldername(name))[1]))
    or (bucket_id = 'atestados' and public.pode_acessar_atestado(name))
  )
  with check (
    (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text)
    or (bucket_id = any (array['exercicio-videos','exercicio-imagens'])
        and public.pode_gravar_midia_exercicio((storage.foldername(name))[1]))
    or (bucket_id = 'atestados' and public.pode_acessar_atestado(name))
  );

create policy "objetos: exclusão"
  on storage.objects for delete to authenticated
  using (
    (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text)
    or (bucket_id = 'feed-images' and (storage.foldername(name))[1] = auth.uid()::text)
    or (bucket_id = any (array['exercicio-videos','exercicio-imagens'])
        and public.pode_gravar_midia_exercicio((storage.foldername(name))[1]))
    or (bucket_id = any (array['atestados','chat-videos']) and public.pode_acessar_atestado(name))
    or (bucket_id = 'equipe-arkefit-documentos' and public.pode_apagar_documento_equipe_arkefit(name))
    or (bucket_id = 'avaliacao-postural' and public.pode_apagar_foto_postural(name))
  );

grant execute on function public.pode_acessar_atestado(text) to authenticated;
grant execute on function public.pode_gravar_midia_exercicio(text) to authenticated;
grant execute on function public.pode_gravar_termo_biometria(text) to authenticated;
grant execute on function public.envio_dentro_do_teto(text, text) to authenticated;
grant execute on function public.pode_ver_documento_equipe_arkefit(text) to authenticated;
grant execute on function public.pode_apagar_documento_equipe_arkefit(text) to authenticated;


-- ------------------------------------------------------ Tokens do Vault -----

-- >>> tokens do Vault (gerado por scripts/migracao/rotinas.mjs; não editar à mão)
-- Os 3 tokens que as rotinas leem. Nascem novos: os do projeto antigo não
-- decifram aqui, e é exatamente o desejado.
delete from vault.secrets where name in ('alerta_rotinas_token', 'briefing_semanal_token', 'reconciliacao_asaas_token');

select vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'alerta_rotinas_token', 'Autentica o pg_cron nas edge functions.');
select vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'briefing_semanal_token', 'Autentica o pg_cron nas edge functions.');
select vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'reconciliacao_asaas_token', 'Autentica o pg_cron nas edge functions.');

-- <<< tokens do Vault

-- ------------------------------------------------------------- Rotinas ------

-- >>> rotinas (gerado por scripts/migracao/rotinas.mjs; não editar à mão)
-- 45 rotinas, as mesmas que as migrations deixam agendadas. Horários em UTC,
-- como o pg_cron os guarda. Cada uma diz de que migration veio.
select cron.unschedule(jobid) from cron.job;

-- supabase/historico/20260917203102_fase2_mapa_onboarding_anamnese.sql
select cron.schedule('arke-ativacao-pendente', '0 * * * *', $cmd$select public.gerar_tarefas_ativacao_pendente();$cmd$);

-- supabase/historico/20260917212548_fase4_atendimento_automacoes_sla.sql
select cron.schedule('arke-barreira-rotina', '0 6 * * *', $cmd$select public.gerar_tarefas_barreira_rotina();$cmd$);

-- supabase/historico/20260917212548_fase4_atendimento_automacoes_sla.sql
select cron.schedule('arke-escalonamento-sla', '0 * * * *', $cmd$select public.escalar_tarefas_vencidas();$cmd$);

-- supabase/migrations/20261017010000_financeiro_completo.sql
select cron.schedule('arke-lancamentos-recorrentes', '0 5 * * *', $cmd$select public.gerar_lancamentos_recorrentes();$cmd$);

-- supabase/migrations/20261017010000_financeiro_completo.sql
select cron.schedule('arke-lancamentos-atrasados', '0 6 * * *', $cmd$select public.marcar_lancamentos_atrasados();$cmd$);

-- supabase/migrations/20261022020000_elite_diferenciais.sql
select cron.schedule('arke-acolhimento-elite', '0 7 * * *', $cmd$select public.gerar_tarefas_acolhimento_elite();$cmd$);

-- supabase/migrations/20261025030000_automacao_engajamento_baixo.sql
select cron.schedule('arke-engajamento-baixo', '0 8 * * 1', $cmd$select public.gerar_tarefas_engajamento_baixo();$cmd$);

-- supabase/migrations/20261201010000_reconciliacao_asaas.sql
select cron.schedule('arke-reconciliacao-asaas', '30 4 * * *', $cmd$
    select net.http_post(
      url := 'https://lzyxqjibkfblrrjboylp.supabase.co/functions/v1/asaas-reconciliar',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'x-reconciliacao-token',
        (select decrypted_secret from vault.decrypted_secrets where name = 'reconciliacao_asaas_token')
      ),
      body := '{"modo":"varredura"}'::jsonb,
      timeout_milliseconds := 120000
    );
  $cmd$);

-- supabase/migrations/20261204010000_alerta_rotinas_email.sql
select cron.schedule('arke-alerta-rotinas', '50 * * * *', $cmd$
    select net.http_post(
      url := 'https://lzyxqjibkfblrrjboylp.supabase.co/functions/v1/alertar-rotinas',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'x-alerta-token',
        (select decrypted_secret from vault.decrypted_secrets where name = 'alerta_rotinas_token')
      ),
      body := '{}'::jsonb,
      timeout_milliseconds := 60000
    );
  $cmd$);

-- supabase/historico/20260923003248_cron_situacao_mensalidade.sql
select cron.schedule('arke-situacao-mensalidade', '30 5 * * *', $cmd$ select public.sincronizar_situacao_por_mensalidade() $cmd$);

-- supabase/historico/20260923081238_cron_avanco_fases.sql
select cron.schedule('arke-avanco-fases', '45 5 * * *', $cmd$ select public.varrer_avanco_fases() $cmd$);

-- supabase/historico/20260923084042_cron_inercia_mentor.sql
select cron.schedule('arke-inercia-mentor', '10 6 * * *', $cmd$ select public.gerar_tarefas_inercia() $cmd$);

-- supabase/historico/20260923095103_cron_briefing_semanal.sql
select cron.schedule('arke-briefing-semanal', '0 11 * * 1', $cmd$
    select net.http_post(
      url := 'https://lzyxqjibkfblrrjboylp.supabase.co/functions/v1/briefing-semanal',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'x-briefing-token',
        (select decrypted_secret from vault.decrypted_secrets where name = 'briefing_semanal_token')
      ),
      body := '{}'::jsonb
    );
  $cmd$);

-- supabase/migrations/20261211030000_rodada5_alerta_atestado.sql
select cron.schedule('arke-alerta-atestado', '15 7 * * *', $cmd$select public.gerar_tarefas_atestado();$cmd$);

-- supabase/migrations/20261239010000_fechar_giros_pendentes.sql
select cron.schedule('arke-fechar-giros-pendentes', '7 * * * *', $cmd$select public.fechar_giros_pendentes()$cmd$);

-- supabase/migrations/20261241010000_retencao_logs_catraca.sql
select cron.schedule('arke-retencao-logs-catraca', '40 3 * * *', $cmd$select public.limpar_acessos_catraca_antigos()$cmd$);

-- supabase/migrations/20261244010000_telemetria_comandos_gateway.sql
select cron.schedule('arke-comandos-gateway', '17 * * * *', $cmd$select public.expirar_comandos_gateway()$cmd$);

-- supabase/migrations/20261251010000_alerta_catraca_gestor.sql
select cron.schedule('arke-alerta-catracas', '*/2 * * * *', $cmd$
    select net.http_post(
      url := 'https://lzyxqjibkfblrrjboylp.supabase.co/functions/v1/alertar-catracas',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'x-alerta-token',
        (select decrypted_secret from vault.decrypted_secrets where name = 'alerta_rotinas_token')
      ),
      body := '{}'::jsonb,
      timeout_milliseconds := 60000
    );
  $cmd$);

-- supabase/migrations/20261272010000_vigia_modo_sombra.sql
select cron.schedule('arke-vigia-resumo', '0 11 * * *', $cmd$
    select net.http_post(
      url := 'https://lzyxqjibkfblrrjboylp.supabase.co/functions/v1/vigia-resumo',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'x-alerta-token',
        (select decrypted_secret from vault.decrypted_secrets where name = 'alerta_rotinas_token')
      ),
      body := '{}'::jsonb,
      timeout_milliseconds := 60000
    );
  $cmd$);

-- supabase/migrations/20261273010000_vigia_execucao.sql
select cron.schedule('arke-vigia-analise', '*/5 * * * *', $cmd$
    select net.http_post(
      url := 'https://lzyxqjibkfblrrjboylp.supabase.co/functions/v1/vigia',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'x-alerta-token',
        (select decrypted_secret from vault.decrypted_secrets where name = 'alerta_rotinas_token')
      ),
      body := '{}'::jsonb,
      timeout_milliseconds := 60000
    );
  $cmd$);

-- supabase/migrations/20261278010000_nfse_academia.sql
select cron.schedule('arke-emitir-notas', '*/10 * * * *', $cmd$
    select net.http_post(
      url := 'https://lzyxqjibkfblrrjboylp.supabase.co/functions/v1/nfse-emitir',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'x-alerta-token',
        (select decrypted_secret from vault.decrypted_secrets where name = 'alerta_rotinas_token')
      ),
      body := '{}'::jsonb,
      timeout_milliseconds := 120000
    );
  $cmd$);

-- supabase/migrations/20261281010000_encerramento_organizacao.sql
select cron.schedule('arke-encerramentos', '40 * * * *', $cmd$
    select net.http_post(
      url := 'https://lzyxqjibkfblrrjboylp.supabase.co/functions/v1/encerramento-organizacao',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'x-alerta-token', (select decrypted_secret from vault.decrypted_secrets where name = 'alerta_rotinas_token')
      ),
      body := '{}'::jsonb,
      timeout_milliseconds := 300000
    );
  $cmd$);

-- supabase/migrations/20261291010000_prontidao_escala.sql
select cron.schedule('arke-retencao-historicos', '55 3 * * *', $cmd$select public.limpar_historicos_antigos()$cmd$);

-- supabase/migrations/20261298010000_agente_comercial.sql
select cron.schedule('arke-agente-comercial', '*/5 * * * *', $cmd$
    select net.http_post(
      url := 'https://lzyxqjibkfblrrjboylp.supabase.co/functions/v1/agente-comercial',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'x-alerta-token',
        (select decrypted_secret from vault.decrypted_secrets where name = 'alerta_rotinas_token')
      ),
      body := '{}'::jsonb,
      timeout_milliseconds := 120000
    );
  $cmd$);

-- supabase/migrations/20261301010000_crm_comercial.sql
select cron.schedule('arke-retencao-leads-comerciais', '50 3 * * *', $cmd$select public.limpar_leads_comerciais_antigos()$cmd$);

-- supabase/migrations/20261315010000_agente_implantacao.sql
select cron.schedule('arke-agente-implantacao', '20 * * * *', $cmd$
    select net.http_post(
      url := 'https://lzyxqjibkfblrrjboylp.supabase.co/functions/v1/agente-implantacao',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'x-alerta-token',
        (select decrypted_secret from vault.decrypted_secrets where name = 'alerta_rotinas_token')
      ),
      body := '{}'::jsonb,
      timeout_milliseconds := 120000
    );
  $cmd$);

-- supabase/migrations/20261340010000_prazos_da_politica.sql
select cron.schedule('arke-dados-de-passagem', '17 * * * *', $cmd$select public.limpar_dados_de_passagem()$cmd$);

-- supabase/migrations/20261353010000_troca_de_plano_sem_apagar_digital.sql
select cron.schedule('arke-remocoes-fim-de-matricula', '23 * * * *', $cmd$select public.executar_remocoes_fim_de_matricula()$cmd$);

-- supabase/migrations/20261374010000_vigia_desfecho_e_rotina_do_mrr.sql
select cron.schedule('arke-vigia', '*/5 * * * *', $cmd$select public.vigia_fechar_acoes_sem_desfecho(); select public.vigia_varrer()$cmd$);

-- supabase/migrations/20261374010000_vigia_desfecho_e_rotina_do_mrr.sql
select cron.schedule('snapshot-mrr-diario', '5 3 * * *', $cmd$select public.capturar_snapshot_mrr();$cmd$);

-- supabase/migrations/20261377010000_saida_asaas_pendente.sql
select cron.schedule('arke-saida-asaas', '25 * * * *', $cmd$
    select net.http_post(
      url := 'https://lzyxqjibkfblrrjboylp.supabase.co/functions/v1/retentar-saida-asaas',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'x-alerta-token', (select decrypted_secret from vault.decrypted_secrets where name = 'alerta_rotinas_token')
      ),
      body := '{}'::jsonb,
      timeout_milliseconds := 120000
    );
  $cmd$);

-- supabase/migrations/20261380010000_registros_de_acesso_marco_civil.sql
select cron.schedule('arke-registros-de-acesso', '10 7 * * *', $cmd$select public.limpar_registros_acesso_aplicacao()$cmd$);

-- supabase/migrations/20261403010000_matricula_publica_confirmada.sql
select cron.schedule('arke-matriculas-nao-confirmadas', '35 7 * * *', $cmd$select public.apagar_matriculas_publicas_nao_confirmadas()$cmd$);

-- supabase/migrations/20261446010000_pesquisa_de_mercado.sql
select cron.schedule('arke-retencao-pesquisa-mercado', '55 3 * * *', $cmd$select public.limpar_pesquisa_mercado_emails()$cmd$);

-- supabase/migrations/20261447010000_recuperacao_da_mensalidade.sql
select cron.schedule('arke-aviso-cobranca', '0 13 * * *', $cmd$
    select net.http_post(
      url := 'https://lzyxqjibkfblrrjboylp.supabase.co/functions/v1/aviso-cobranca-atrasada',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'x-alerta-token', (select decrypted_secret from vault.decrypted_secrets where name = 'alerta_rotinas_token')
      ),
      body := '{}'::jsonb,
      timeout_milliseconds := 120000
    );
  $cmd$);

-- supabase/migrations/20261454010000_avisos_de_retencao.sql
select cron.schedule('arke-aviso-retencao', '30 13 * * *', $cmd$
    select net.http_post(
      url := 'https://lzyxqjibkfblrrjboylp.supabase.co/functions/v1/aviso-retencao-aluno',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'x-alerta-token', (select decrypted_secret from vault.decrypted_secrets where name = 'alerta_rotinas_token')
      ),
      body := '{}'::jsonb,
      timeout_milliseconds := 120000
    );
  $cmd$);

-- supabase/migrations/20261465010000_prime_eventos.sql
select cron.schedule('arke-retencao-prime-eventos', '50 3 * * *', $cmd$select public.limpar_prime_eventos()$cmd$);

-- supabase/migrations/20261468010000_ronda_geracao.sql
select cron.schedule('arke-ronda-diaria', '15 8 * * *', $cmd$select public.rodar_ronda_diaria()$cmd$);

-- supabase/migrations/20261476010000_ronda_arkefit_geracao.sql
select cron.schedule('arke-ronda-arkefit', '20 8 * * *', $cmd$select public.rodar_ronda_arkefit()$cmd$);

-- supabase/migrations/20261487010000_repasse_parceira.sql
select cron.schedule('arke-repasses-parceira', '0 12 * * *', $cmd$select public.gerar_repasses_parceira()$cmd$);

-- supabase/migrations/20261492010000_operacao_mentor_rotinas.sql
select cron.schedule('arke-operacao-mentor-diaria', '0 10 * * *', $cmd$select public.rodar_operacao_mentor_diaria()$cmd$);

-- supabase/migrations/20261492010000_operacao_mentor_rotinas.sql
select cron.schedule('arke-operacao-mentor-semanal', '0 9 * * 1', $cmd$select public.rodar_operacao_mentor_semanal()$cmd$);

-- supabase/migrations/20261492010000_operacao_mentor_rotinas.sql
select cron.schedule('arke-aviso-preconsulta', '0 13 * * *', $cmd$
    select net.http_post(
      url := 'https://lzyxqjibkfblrrjboylp.supabase.co/functions/v1/aviso-preconsulta',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'x-alerta-token', (select decrypted_secret from vault.decrypted_secrets where name = 'alerta_rotinas_token')
      ),
      body := '{}'::jsonb,
      timeout_milliseconds := 120000
    );
  $cmd$);

-- supabase/migrations/20261506010000_avisos_do_dia_a_dia.sql
select cron.schedule('arke-avisar', '* * * * *', $cmd$
    select net.http_post(
      url := 'https://lzyxqjibkfblrrjboylp.supabase.co/functions/v1/avisar',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'x-alerta-token', (select decrypted_secret from vault.decrypted_secrets where name = 'alerta_rotinas_token')
      ),
      body := '{}'::jsonb,
      timeout_milliseconds := 60000
    );
  $cmd$);

-- supabase/migrations/20261514010000_agente_financeiro.sql
select cron.schedule('arke-agente-financeiro', '30 12 * * *', $cmd$
    select net.http_post(
      url := 'https://lzyxqjibkfblrrjboylp.supabase.co/functions/v1/agente-financeiro',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'x-alerta-token', (select decrypted_secret from vault.decrypted_secrets where name = 'alerta_rotinas_token')
      ),
      body := '{}'::jsonb,
      timeout_milliseconds := 60000
    );
  $cmd$);

-- <<< rotinas

-- Nenhuma rotina pode ter sobrado apontando para o projeto antigo.
select jobname, schedule, active
  from cron.job
 where command like '%jbkrxrfdrmrkyldrrdpq%';
