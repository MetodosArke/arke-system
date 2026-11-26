set lock_timeout = '5s';

-- Leitura Postural ARKE (especificação de 25/11/2026).
--
-- O professor tira quatro fotos do aluno, o aparelho lê os pontos do corpo
-- (MediaPipe, no navegador) e a regra pura (src/lib/leituraPostural.ts) mede
-- e classifica a postura. O que chega aqui são números: os pontos, as
-- medidas, os achados que o professor manteve e os que ele descartou. A foto
-- só sai do aparelho com a autorização do aluno (o propósito novo
-- `fotos_postural`), com o rosto pixelado, para o bucket privado
-- `avaliacao-postural`.
--
-- 1. O texto da autorização das fotos: a versão e a linha do hash.
-- 2. `aluno_consentimento_fotos_postural`, que só se grava pelas funções
--    `consentir_fotos_postural` e `revogar_fotos_postural`.
-- 3. `leituras_posturais`: a regra de leitura e a de inclusão de
--    `avaliacoes_fisicas` (a recepção não lê, porque é saúde), sem alteração
--    nem exclusão pela API (corrige-se com uma leitura nova; a exclusão é só
--    pela saída do aluno). O menor sem a liberação de saúde é recusado.
-- 4. O bucket `avaliacao-postural` e as regras de `storage.objects`.
-- 5. A saída do aluno alcança a leitura e a autorização.

-- ── 1. O texto da autorização ───────────────────────────────────────────────
-- O espelho de VERSAO_CONSENTIMENTO_FOTOS_POSTURAL
-- (src/lib/consentimentoFotosPostural.ts).
create or replace function public.versao_consentimento_fotos_postural()
returns text
language sql
immutable
set search_path = public
as $$ select '2026-11-25'::text $$;

revoke execute on function public.versao_consentimento_fotos_postural() from public, anon;
grant execute on function public.versao_consentimento_fotos_postural() to authenticated, service_role;

-- A tabela de 20261410010000, com a linha nova (o SHA-256 de
-- textoCanonicoFotosPostural(); consentimentoFotosPostural.test.ts confere).
-- As linhas antigas ficam.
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
         end;
$$;

revoke execute on function public.hash_texto_consentimento(text, text) from public, anon;
grant execute on function public.hash_texto_consentimento(text, text) to authenticated, service_role;

-- ── 2. A autorização das fotos ──────────────────────────────────────────────
create table public.aluno_consentimento_fotos_postural (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  aluno_id uuid not null references public.alunos(id) on delete cascade,
  versao_texto text not null,
  texto_sha256 text,
  user_agent text,
  aceito_em timestamptz not null default now(),
  revogado_em timestamptz,
  revogado_por uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

comment on table public.aluno_consentimento_fotos_postural is
  'Autorização do aluno para guardar as fotos da avaliação postural (Leitura Postural, 20261470010000). Grava só por consentir_fotos_postural e revogar_fotos_postural; a linha retirada fica como prova.';
comment on column public.aluno_consentimento_fotos_postural.user_agent is
  'Navegador de quem autorizou, do cabeçalho da requisição. Sem IP, de propósito: ver 20261410010000.';

create unique index aluno_consentimento_fotos_postural_ativo
  on public.aluno_consentimento_fotos_postural (aluno_id) where revogado_em is null;
create index idx_consentimento_fotos_postural_org on public.aluno_consentimento_fotos_postural (organization_id);
create index idx_consentimento_fotos_postural_revogado_por on public.aluno_consentimento_fotos_postural (revogado_por);

alter table public.aluno_consentimento_fotos_postural enable row level security;

create policy leitura on public.aluno_consentimento_fotos_postural for select to authenticated
  using (
    aluno_id in (select a.id from public.alunos a where a.user_id = (select auth.uid()))
    or public.atende_saude(organization_id)
    or ((select public.equipe_metodo()) and public.aluno_no_metodo(aluno_id))
  );
create policy "duas etapas" on public.aluno_consentimento_fotos_postural as restrictive for all to authenticated
  using ((select public.sessao_cumpre_duas_etapas()))
  with check ((select public.sessao_cumpre_duas_etapas()));

-- Só as funções gravam: pela API, nem inclusão, nem alteração, nem exclusão.
revoke insert, update, delete on public.aluno_consentimento_fotos_postural from anon, authenticated;
grant select on public.aluno_consentimento_fotos_postural to authenticated;

-- Em perfil simulado, só a própria pessoa autoriza (20261323010000).
create trigger trg_autorizacao_da_propria_pessoa before insert or update on public.aluno_consentimento_fotos_postural
  for each row execute function public.recusar_autorizacao_em_sessao_simulada();

create or replace function public.aluno_autorizou_fotos_postural(_aluno_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.aluno_consentimento_fotos_postural c
     where c.aluno_id = _aluno_id
       and c.revogado_em is null
       and c.versao_texto = public.versao_consentimento_fotos_postural()
  );
$$;

revoke execute on function public.aluno_autorizou_fotos_postural(uuid) from public, anon;
grant execute on function public.aluno_autorizou_fotos_postural(uuid) to authenticated;

-- O aluno autoriza pela versão vigente. A data, a versão, o hash do texto e
-- o navegador saem do banco (a prova do consentimento, 20261410010000). O
-- menor depende do aceite do responsável para este propósito; como o fluxo
-- do responsável ainda não tem `fotos_postural`, o menor fica sem guardar
-- fotos até ele entrar (decisão do plano de 25/11/2026).
create or replace function public.consentir_fotos_postural(_aluno_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_aluno public.alunos;
  v_id uuid;
  v_versao text := public.versao_consentimento_fotos_postural();
begin
  select * into v_aluno from public.alunos where id = _aluno_id;
  if v_aluno.id is null or v_aluno.user_id is distinct from auth.uid() then
    raise exception 'Só o próprio aluno autoriza guardar as fotos da avaliação postural.' using errcode = '42501';
  end if;
  if not public.sessao_cumpre_duas_etapas() then
    raise exception 'Confirme a verificação em duas etapas para autorizar.' using errcode = 'P0001';
  end if;
  perform public.exigir_liberacao_consentimento(_aluno_id, 'fotos_postural');

  select id into v_id from public.aluno_consentimento_fotos_postural
   where aluno_id = _aluno_id and revogado_em is null and versao_texto = v_versao;
  if v_id is not null then
    return v_id;
  end if;

  -- A autorização de um texto antigo é encerrada, não reescrita: ela prova o
  -- que foi aceito naquela data.
  update public.aluno_consentimento_fotos_postural
     set revogado_em = now(), revogado_por = auth.uid()
   where aluno_id = _aluno_id and revogado_em is null;

  insert into public.aluno_consentimento_fotos_postural
    (organization_id, aluno_id, versao_texto, texto_sha256, user_agent, aceito_em)
  values
    (v_aluno.organization_id, _aluno_id, v_versao, public.hash_texto_consentimento('fotos_postural', v_versao),
     public.navegador_da_requisicao(), now())
  returning id into v_id;
  return v_id;
end;
$$;

revoke execute on function public.consentir_fotos_postural(uuid) from public, anon;
grant execute on function public.consentir_fotos_postural(uuid) to authenticated;

-- O aluno retira: as leituras perdem as fotos (as medidas ficam), e a função
-- devolve os caminhos de todas as leituras dele para o app apagar os
-- arquivos (a tela também oferece apagar o que sobrou, listando a pasta). Sem a autorização, a
-- equipe já não lê nenhuma foto (pode_ver_foto_postural), mesmo que um
-- arquivo fique para trás por falha de rede; a saída do aluno apaga a pasta.
create or replace function public.revogar_fotos_postural(_aluno_id uuid)
returns setof text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_aluno public.alunos;
begin
  select * into v_aluno from public.alunos where id = _aluno_id;
  if v_aluno.id is null or v_aluno.user_id is distinct from auth.uid() then
    raise exception 'Só o próprio aluno retira esta autorização.' using errcode = '42501';
  end if;
  if not public.sessao_cumpre_duas_etapas() then
    raise exception 'Confirme a verificação em duas etapas para retirar a autorização.' using errcode = 'P0001';
  end if;

  update public.aluno_consentimento_fotos_postural
     set revogado_em = now(), revogado_por = auth.uid()
   where aluno_id = _aluno_id and revogado_em is null;

  update public.leituras_posturais
     set fotos_guardadas = false
   where aluno_id = _aluno_id and fotos_guardadas;

  -- Os caminhos de todas as leituras do aluno, e não só das marcadas: se a
  -- remoção do app falhou numa retirada anterior, a marca já saiu e o arquivo
  -- ficou. Pedir a remoção de um caminho que não existe não custa nada.
  return query
    select l.organization_id::text || '/' || l.aluno_id::text || '/' || l.id::text || '/' || v.vista || '.jpg'
      from public.leituras_posturais l
     cross join unnest(array['frente', 'costas', 'perfil_direito', 'perfil_esquerdo']) as v(vista)
     where l.aluno_id = _aluno_id;
end;
$$;

revoke execute on function public.revogar_fotos_postural(uuid) from public, anon;
grant execute on function public.revogar_fotos_postural(uuid) to authenticated;

-- ── 3. As leituras ──────────────────────────────────────────────────────────
create table public.leituras_posturais (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  aluno_id uuid not null references public.alunos(id) on delete cascade,
  avaliacao_id uuid references public.avaliacoes_fisicas(id) on delete set null,
  feita_por uuid not null,
  feita_em timestamptz not null default now(),
  versao_regra text not null,
  medidas jsonb not null,
  achados jsonb not null default '[]'::jsonb,
  descartados jsonb not null default '[]'::jsonb,
  pontos jsonb not null,
  silhueta jsonb,
  observacao text,
  fotos_guardadas boolean not null default false,
  constraint leituras_posturais_versao check (versao_regra ~ '^[0-9A-Za-z.\-]{1,20}$'),
  constraint leituras_posturais_medidas check (jsonb_typeof(medidas) = 'object'),
  constraint leituras_posturais_achados check (jsonb_typeof(achados) = 'array'),
  constraint leituras_posturais_descartados check (jsonb_typeof(descartados) = 'array'),
  constraint leituras_posturais_pontos check (jsonb_typeof(pontos) = 'object'),
  constraint leituras_posturais_silhueta check (silhueta is null or jsonb_typeof(silhueta) = 'object'),
  constraint leituras_posturais_observacao check (observacao is null or char_length(observacao) <= 2000),
  -- Os 33 pontos de 4 vistas, as medidas e a silhueta cabem folgados aqui; a
  -- imagem não cabe, de propósito.
  constraint leituras_posturais_tamanho check (pg_column_size(pontos) + pg_column_size(medidas) + coalesce(pg_column_size(silhueta), 0) < 200000)
);

comment on table public.leituras_posturais is
  'Leitura Postural (20261470010000): os pontos do corpo por vista, as medidas, os achados mantidos e os descartados (para calibrar a regra). Sem a imagem. Não se edita: corrige-se com uma leitura nova; sai só pela saída do aluno.';
comment on column public.leituras_posturais.pontos is
  'Os 33 pontos normalizados de cada vista, com o tamanho da imagem: redesenham a leitura e recalculam quando a regra mudar.';
comment on column public.leituras_posturais.silhueta is
  'Fase 1b: larguras e profundidades da silhueta em px e cm, só números, para a calibração das circunferências.';
comment on column public.leituras_posturais.fotos_guardadas is
  'As fotos estão no bucket avaliacao-postural, com o rosto pixelado. Só com a autorização do aluno; retirar desmarca.';

create index idx_leituras_posturais_aluno on public.leituras_posturais (aluno_id, feita_em desc);
create index idx_leituras_posturais_org on public.leituras_posturais (organization_id);
create index idx_leituras_posturais_avaliacao on public.leituras_posturais (avaliacao_id);

alter table public.leituras_posturais enable row level security;

-- A mesma regra de avaliacoes_fisicas: o aluno, a dele; quem atende a saúde
-- na academia (gestor, professor, nutricionista; a recepção não); o mentor,
-- quando o aluno é do Método.
create policy leitura on public.leituras_posturais for select to authenticated
  using (
    aluno_id in (select a.id from public.alunos a where a.user_id = (select auth.uid()))
    or public.atende_saude(organization_id)
    or ((select public.equipe_metodo()) and public.aluno_no_metodo(aluno_id))
  );
-- Quem fez é carimbado pelo gatilho (que roda antes desta conferência), e
-- a academia tem de ser a do aluno.
create policy "inclusão" on public.leituras_posturais for insert to authenticated
  with check (
    feita_por = (select auth.uid())
    and organization_id = (select a.organization_id from public.alunos a where a.id = leituras_posturais.aluno_id)
    and (public.atende_saude(organization_id) or ((select public.equipe_metodo()) and public.aluno_no_metodo(aluno_id)))
  );
create policy "duas etapas" on public.leituras_posturais as restrictive for all to authenticated
  using ((select public.sessao_cumpre_duas_etapas()))
  with check ((select public.sessao_cumpre_duas_etapas()));

-- Sem alteração e sem exclusão pela API: o pedido é recusado (42501), e não
-- respondido com 200 e zero linhas.
revoke update, delete on public.leituras_posturais from anon, authenticated;
grant select, insert on public.leituras_posturais to authenticated;

-- O banco carimba quem e quando; o menor sem a liberação de saúde é
-- recusado; as fotos só com a autorização; a avaliação física, só do mesmo
-- aluno.
create or replace function public.carimbar_leitura_postural()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- security definer: current_user aqui é o dono da função. Pela API há
  -- sempre auth.uid(); a service role não tem, e manda quem fez.
  new.feita_em := now();
  new.feita_por := coalesce(auth.uid(), new.feita_por);
  perform public.exigir_liberacao_consentimento(new.aluno_id, 'saude');
  if new.fotos_guardadas and not public.aluno_autorizou_fotos_postural(new.aluno_id) then
    raise exception 'O aluno não autorizou guardar as fotos da avaliação postural. A leitura pode ser salva sem as fotos.'
      using errcode = 'P0001';
  end if;
  if new.avaliacao_id is not null and not exists (
    select 1 from public.avaliacoes_fisicas af where af.id = new.avaliacao_id and af.aluno_id = new.aluno_id
  ) then
    raise exception 'A avaliação física é de outro aluno.' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger trg_carimbar_leitura_postural before insert on public.leituras_posturais
  for each row execute function public.carimbar_leitura_postural();

-- A tela confere a liberação antes de abrir a câmera (revisão de 26/11): o
-- menor sem a liberação de saúde, ou sem data de nascimento, ouvia a recusa
-- só ao salvar, depois das quatro fotos. Devolve a mensagem da trava, ou
-- nulo quando a leitura pode ser feita. Só quem lança a leitura pergunta.
create or replace function public.liberacao_leitura_postural(_aluno_id uuid)
returns text
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_org uuid;
begin
  select organization_id into v_org from public.alunos where id = _aluno_id;
  if v_org is null
     or not public.sessao_cumpre_duas_etapas()
     or not (public.atende_saude(v_org) or (public.equipe_metodo() and public.aluno_no_metodo(_aluno_id))) then
    raise exception 'Sem acesso à avaliação deste aluno.' using errcode = '42501';
  end if;
  begin
    perform public.exigir_liberacao_consentimento(_aluno_id, 'saude');
  exception when sqlstate 'P0001' then
    return sqlerrm;
  end;
  return null;
end;
$$;

revoke execute on function public.liberacao_leitura_postural(uuid) from public, anon;
grant execute on function public.liberacao_leitura_postural(uuid) to authenticated;

-- ── 4. As fotos: o bucket privado ───────────────────────────────────────────
-- `<academia>/<aluno>/<leitura>/<vista>.jpg`, a imagem reduzida e com o rosto
-- pixelado no aparelho. Até 2 MB, só JPEG.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avaliacao-postural', 'avaliacao-postural', false, 2097152, array['image/jpeg'])
on conflict (id) do update
   set public = false,
       file_size_limit = excluded.file_size_limit,
       allowed_mime_types = excluded.allowed_mime_types;

-- A leitura a que o caminho aponta, ou nada (caminho fora do formato).
create or replace function public.leitura_do_caminho_postural(_caminho text)
returns public.leituras_posturais
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_uuid constant text := '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
  v_l public.leituras_posturais;
begin
  if coalesce(_caminho, '') !~ ('^' || v_uuid || '/' || v_uuid || '/' || v_uuid || '/(frente|costas|perfil_direito|perfil_esquerdo)\.jpg$') then
    return null;
  end if;
  select * into v_l from public.leituras_posturais l
   where l.id = split_part(_caminho, '/', 3)::uuid
     and l.aluno_id = split_part(_caminho, '/', 2)::uuid
     and l.organization_id = split_part(_caminho, '/', 1)::uuid;
  return v_l;
end;
$$;

-- Ler: o aluno, as próprias (inclusive para apagar depois de retirar a
-- autorização); a equipe que lê a leitura, só com as fotos guardadas e a
-- autorização vigente.
create or replace function public.pode_ver_foto_postural(_caminho text)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_l public.leituras_posturais := public.leitura_do_caminho_postural(_caminho);
begin
  if v_l.id is null then
    return false;
  end if;
  if exists (select 1 from public.alunos a where a.id = v_l.aluno_id and a.user_id = auth.uid()) then
    return true;
  end if;
  return v_l.fotos_guardadas
     and public.aluno_autorizou_fotos_postural(v_l.aluno_id)
     and public.sessao_cumpre_duas_etapas()
     and (public.atende_saude(v_l.organization_id) or (public.equipe_metodo() and public.aluno_no_metodo(v_l.aluno_id)));
end;
$$;

-- Enviar: quem fez a leitura, na primeira hora, com as fotos marcadas e a
-- autorização vigente. Depois disso, ninguém troca a foto de uma leitura.
create or replace function public.pode_gravar_foto_postural(_caminho text)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_l public.leituras_posturais := public.leitura_do_caminho_postural(_caminho);
begin
  return v_l.id is not null
     and v_l.feita_por = auth.uid()
     and v_l.feita_em > now() - interval '1 hour'
     and v_l.fotos_guardadas
     and public.aluno_autorizou_fotos_postural(v_l.aluno_id)
     and public.sessao_cumpre_duas_etapas();
end;
$$;

-- Apagar: o aluno, as próprias (a retirada da autorização); quem atende a
-- saúde na academia.
create or replace function public.pode_apagar_foto_postural(_caminho text)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_l public.leituras_posturais := public.leitura_do_caminho_postural(_caminho);
begin
  if v_l.id is null then
    return false;
  end if;
  return exists (select 1 from public.alunos a where a.id = v_l.aluno_id and a.user_id = auth.uid())
      or (public.atende_saude(v_l.organization_id) and public.sessao_cumpre_duas_etapas());
end;
$$;

-- A regra roda como o usuário logado: sem isto ela daria erro em vez de negar.
revoke execute on function public.leitura_do_caminho_postural(text) from public, anon, authenticated;
revoke execute on function public.pode_ver_foto_postural(text) from public, anon;
revoke execute on function public.pode_gravar_foto_postural(text) from public, anon;
revoke execute on function public.pode_apagar_foto_postural(text) from public, anon;
grant execute on function public.pode_ver_foto_postural(text) to authenticated;
grant execute on function public.pode_gravar_foto_postural(text) to authenticated;
grant execute on function public.pode_apagar_foto_postural(text) to authenticated;

-- As regras de storage.objects são uma por operação: o bucket entra nas que
-- existem, com o texto vigente de cada uma (20261430010000). A alteração não
-- muda: ninguém sobrescreve a foto de uma leitura.
alter policy "objetos: leitura" on storage.objects using (
  (bucket_id = any (array['avatars', 'email-assets', 'exercicio-videos', 'exercicio-imagens', 'feed-images']))
  or ((bucket_id = any (array['atestados', 'chat-videos', 'termos-biometria'])) and public.pode_acessar_atestado(name))
  or (bucket_id = 'equipe-arkefit-documentos' and public.pode_ver_documento_equipe_arkefit(name))
  or (bucket_id = 'avaliacao-postural' and public.pode_ver_foto_postural(name))
);

alter policy "objetos: inclusão" on storage.objects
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

alter policy "objetos: exclusão" on storage.objects using (
  (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text)
  or (bucket_id = 'feed-images' and (storage.foldername(name))[1] = auth.uid()::text)
  or (bucket_id = any (array['exercicio-videos','exercicio-imagens'])
      and public.pode_gravar_midia_exercicio((storage.foldername(name))[1]))
  or (bucket_id = any (array['atestados','chat-videos']) and public.pode_acessar_atestado(name))
  or (bucket_id = 'equipe-arkefit-documentos' and public.pode_apagar_documento_equipe_arkefit(name))
  or (bucket_id = 'avaliacao-postural' and public.pode_apagar_foto_postural(name))
);

-- ── 5. A saída do aluno ─────────────────────────────────────────────────────
-- A mesma função de 20261469010000, com a Leitura Postural junto da
-- avaliação física: a autorização das fotos é retirada (a linha fica como
-- prova, como a da digital) e a leitura sai. Os arquivos, a edge function
-- apaga do bucket (arquivosDoAluno.ts).
create or replace function public.anonimizar_dados_do_aluno(_aluno_id uuid, _ator uuid)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  a public.alunos%rowtype;
  v_org_nome text;
  v_cpf text;
  v_outros boolean;
  v_avatar text;
  v_imagens text[];
begin
  select * into a from public.alunos where id = _aluno_id for update;
  if a.id is null then
    raise exception 'Aluno não encontrado.' using errcode = 'P0002';
  end if;
  if a.anonimizado_em is not null then
    raise exception 'Este aluno já foi anonimizado.' using errcode = 'P0001';
  end if;

  select o.nome into v_org_nome from public.organizations o where o.id = a.organization_id;
  select p.cpf, p.avatar_url into v_cpf, v_avatar from public.profiles p where p.user_id = a.user_id;
  v_outros := public.pessoa_tem_outro_vinculo(_aluno_id);

  -- 1. A marca primeiro: o gatilho tira a digital e o rosto dos equipamentos
  --    e limpa o número da catraca. Depois, o que identifica na ficha.
  update public.alunos
     set anonimizado_em = now(),
         objetivo = null,
         observacoes = null,
         data_nascimento = null,
         altura_cm = null,
         peso_kg = null,
         situacao_academia_motivo = null
   where id = _aluno_id;

  -- 2. Autorizações: revogadas. A revogação da IA apaga o que a IA gerou; o
  --    termo da digital fica como prova.
  update public.aluno_consentimento_ia
     set revogado_em = now(), revogado_por = _ator
   where aluno_id = _aluno_id and revogado_em is null;
  update public.aluno_consentimento_biometrico
     set revogado_em = now(), revogado_por = _ator
   where aluno_id = _aluno_id and revogado_em is null;
  -- As fotos da avaliação postural (20261470010000): a autorização fica como prova.
  update public.aluno_consentimento_fotos_postural
     set revogado_em = now(), revogado_por = _ator
   where aluno_id = _aluno_id and revogado_em is null;

  -- 3. Saúde e acompanhamento: o conteúdo sai. Da anamnese fica só a prova
  --    do consentimento (quando e qual versão).
  update public.anamnese_acolhimento
     set rotina_diaria = null, objetivo_principal = null, experiencias_exercicio = null,
         dores_lesoes = null, medicamentos = null, tempo_disponivel = null, estilo_treino = null,
         alimentos_gosta = null, alimentos_nao_gosta = null, alimentacao_rotina = null,
         expectativas = null, qualidade_sono = null, nivel_estresse = null,
         frequencia_semanal_desejada = null
   where aluno_id = _aluno_id;
  delete from public.aluno_parq where aluno_id = _aluno_id;
  -- A Leitura Postural (20261470010000), antes da avaliação a que ela aponta.
  delete from public.leituras_posturais where aluno_id = _aluno_id;
  delete from public.avaliacoes_fisicas where aluno_id = _aluno_id;
  delete from public.aluno_objetivos where aluno_id = _aluno_id;
  delete from public.aluno_observacoes where aluno_id = _aluno_id;
  delete from public.aluno_valores where aluno_id = _aluno_id;
  delete from public.aluno_rotina_semanal where aluno_id = _aluno_id;
  delete from public.aluno_fase_historico where aluno_id = _aluno_id;
  -- A progressão suspensa por dor (20261452010000).
  delete from public.aluno_progressao_bloqueada where aluno_id = _aluno_id;
  delete from public.checkins where aluno_id = _aluno_id;
  delete from public.compromisso_semanal where aluno_id = _aluno_id;
  delete from public.metricas_customizadas where aluno_id = _aluno_id;
  delete from public.sentinela_anamnese where aluno_id = _aluno_id;
  -- A sugestão ao mentor perde o texto e fica: ela mede o trabalho do mentor,
  -- que é outra pessoa (a mesma regra da revogação, migration 20261231).
  update public.sentinela_sugestoes
     set sugestao = '[removido a pedido do aluno]'
   where aluno_id = _aluno_id and sugestao <> '[removido a pedido do aluno]';
  -- A nota da pesquisa de satisfação fica no NPS, sem o comentário (20261450010000).
  update public.pesquisa_satisfacao
     set comentario = null
   where aluno_id = _aluno_id and comentario is not null;
  delete from public.fotos_rosto_pendentes where aluno_id = _aluno_id;
  delete from public.registro_treino where aluno_id = _aluno_id;
  delete from public.registro_habito where aluno_id = _aluno_id;
  delete from public.treino_calendario where aluno_id = _aluno_id;
  delete from public.treinos where aluno_id = _aluno_id;
  delete from public.dieta_adesao where aluno_id = _aluno_id;
  delete from public.dietas where aluno_id = _aluno_id;
  delete from public.agendamentos where aluno_id = _aluno_id;
  delete from public.desafio_progresso where aluno_id = _aluno_id;
  delete from public.desafio_participantes where aluno_id = _aluno_id;
  delete from public.competicao_participantes where aluno_id = _aluno_id;

  -- A Ronda Diária (20261469010000): o item do dia sai; o contato fica como
  -- registro do trabalho da equipe, sem o texto, como a sugestão ao mentor.
  delete from public.ronda_itens where aluno_id = _aluno_id;
  update public.ronda_contatos
     set comentario = '[removido a pedido do aluno]',
         objecao = case when objecao is not null then '[removido a pedido do aluno]' end
   where aluno_id = _aluno_id and comentario <> '[removido a pedido do aluno]';

  -- 4. As conversas, dos dois lados.
  delete from public.mensagens_treino where aluno_id = _aluno_id;
  delete from public.mensagens_dieta where aluno_id = _aluno_id;
  delete from public.mensagens_mentor where aluno_id = _aluno_id;

  -- 5. O que identifica em registro que fica.
  update public.aluno_assinaturas_contrato
     set nome_digitado = 'Aluno anonimizado', user_agent = null
   where aluno_id = _aluno_id;
  update public.acessos_catraca_logs
     set cpf_consultado = null
   where aluno_id = _aluno_id and cpf_consultado is not null;
  if v_cpf is not null and length(regexp_replace(v_cpf, '\D', '', 'g')) = 11 then
    update public.importacoes_alunos_linhas
       set dados = jsonb_build_object('anonimizado', true), mensagem = null
     where organization_id = a.organization_id
       and (user_id_criado = a.user_id
            or regexp_replace(coalesce(dados ->> 'cpf', ''), '\D', '', 'g') = regexp_replace(v_cpf, '\D', '', 'g'));
  else
    update public.importacoes_alunos_linhas
       set dados = jsonb_build_object('anonimizado', true), mensagem = null
     where organization_id = a.organization_id and user_id_criado = a.user_id;
  end if;

  -- 6. O feed desta academia. As fotos ficam num bucket público: a edge
  --    function apaga os arquivos pela lista devolvida.
  select coalesce(array_agg(fp.image_url) filter (where fp.image_url is not null), '{}')
    into v_imagens
    from public.feed_posts fp
   where fp.user_id = a.user_id and fp.organization_id = a.organization_id;
  delete from public.feed_comments where user_id = a.user_id and organization_id = a.organization_id;
  delete from public.feed_likes where user_id = a.user_id and organization_id = a.organization_id;
  delete from public.feed_posts where user_id = a.user_id and organization_id = a.organization_id;

  -- 7. O vínculo desta academia. Com o vínculo inativo, a equipe daqui deixa
  --    de enxergar o perfil da pessoa (regra de leitura de `profiles`).
  update public.organization_members
     set status = 'inactive'
   where user_id = a.user_id and organization_id = a.organization_id and role = 'aluno';

  -- 8. O perfil é da pessoa. Só é anonimizado quando ela não tem vínculo vivo
  --    em outro lugar; senão, a outra academia perderia o cadastro dela.
  if not v_outros then
    update public.profiles
       set full_name = 'Pessoa anonimizada', cpf = null, phone = null, avatar_url = null,
           cep = null, logradouro = null, endereco_numero = null, complemento = null,
           bairro = null, cidade = null, uf = null, status = 'inactive'
     where user_id = a.user_id;
  end if;

  perform public.registrar_auditoria(
    _ator, 'aluno.anonimizado', 'aluno', _aluno_id, v_org_nome,
    jsonb_build_object('outros_vinculos', v_outros));

  return jsonb_build_object(
    'user_id', a.user_id,
    'organization_id', a.organization_id,
    'outros_vinculos', v_outros,
    'avatar_url', case when v_outros then null else v_avatar end,
    'imagens_feed', to_jsonb(v_imagens));
end;
$$;

revoke execute on function public.anonimizar_dados_do_aluno(uuid, uuid) from public, anon, authenticated;
grant execute on function public.anonimizar_dados_do_aluno(uuid, uuid) to service_role;

-- ── Higiene: função de gatilho não é alcançável pela API ────────────────────
-- O bloco idempotente de 20261215010000, de novo, porque esta rodada criou
-- uma função de gatilho.
do $$
declare f record;
begin
  for f in
    select p.oid::regprocedure as assinatura
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.prorettype = 'trigger'::regtype
  loop
    execute format('revoke execute on function %s from public, anon, authenticated', f.assinatura);
  end loop;
end $$;
