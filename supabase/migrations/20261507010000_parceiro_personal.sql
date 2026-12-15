set lock_timeout = '5s';

-- Personal como parceiro (14/12/2026): o Jean vai oferecer a parceria a um
-- grupo de personais, pessoa física. O cadastro já servia (a conta do Asaas
-- aceita CPF, o repasse aceita chave PIX de CPF e o link do dia não vence),
-- mas a linha do aceite do Mapa dizia "A {parceira}, onde você está sendo
-- avaliado", que só serve para academia. A linha nova serve aos dois; a
-- versão sobe e o hash da linha nova entra aqui.

create or replace function public.versao_aceite_mapa_dia()
returns text
language sql
immutable
set search_path = public
as $$ select '2026-12-14.dia'::text $$;

create or replace function public.hash_texto_consentimento(_proposito text, _versao text)
returns text
language sql
immutable
set search_path = public
as $$
  select case _proposito || '@' || coalesce(_versao, '')
           when 'saude@2026-09-23' then '7917bba2d63139fcd507e40d98667254e897afd51091d8c4b4b6a3c691720bc1'
           when 'biometria@2026-10-03' then '72b7b71db4cc6355a8e834509eee84ee0987aea37b4ed026f0c998157e1d5b5f'
           when 'ia_anamnese@2026-09-23.4' then '2ed0994c040636d6fc4e03e633d1b01152873c37d6a4dde2ac769952bcc100b8'
           when 'ia_chat@2026-09-23.4' then 'e01ab8cfd98136124d012471e6abfccc3cba244ed81d3e521e488c9438d831f3'
           when 'fotos_postural@2026-11-25' then '6c5e0caf14ffc099d5e7b415d65b90b3fba3b67b9f61653fd2b781126d2cadda'
           when 'mapa@2026-11-25' then 'ea9d29e808d761583f66ae50a11b51672862fb8c3ca69245e43d046df8db2966'
           when 'postural_lead@2026-12-02' then 'f7abee7263eb7b0d43a24bbc9fc3fc603d3e57ab370e428ccc601c105d4e3561'
           when 'mapa@2026-12-01.dia' then '8405162c413431b97d21a71752684705be7b9674c350cb3677546bbbcb0ec216'
           when 'mapa@2026-12-14.dia' then 'ed4925067bc46e20cd994cee23078758245f9c55a4f4b2aa72b9d862dc4d275f'
           when 'postural_lead@2026-12-02.corpo' then '38d58d98ceb0a7ce2f2767a2d2d69f7ed3a8f888b763579db2f3a0b55bd69eec'
         end;
$$;
