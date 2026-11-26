set lock_timeout = '5s';

-- Mapa ARKE (especificação de 25/11/2026,
-- docs/superpowers/specs/2026-11-25-mapa-arke-design.md; plano em
-- docs/superpowers/plans/2026-11-25-mapa-arke.md).
--
-- Os nomes da especificação foram ajustados para um só, o do produto:
-- `mapeamentos` → `mapas`, `mapeamento_respostas` → `mapa_respostas`.
--
-- 1. O aceite pelo botão "Começar": a versão e a linha do hash (`mapa`).
-- 2. `organizations.mapa_tamanho`; `leads.indicado_por_aluno_id` e `relacao`.
-- 3. `mapas` (a ficha que a academia inteira lê, sem resposta de saúde),
--    `mapa_respostas` e `mapa_check_rota` (só quem atende a saúde). Sem
--    escrita pela API: grava só por função.
-- 4. A gravação: `responder_mapa` (o aluno), `mapear_visitante` (a equipe, no
--    balcão), `gravar_mapa_publico` (a edge function do link) e
--    `ligar_mapa_ao_aluno` (o lead que se matriculou).
-- 5. A saída do aluno.

-- ── 1. O aceite ─────────────────────────────────────────────────────────────
-- O espelho de VERSAO_ACEITE_MAPA (src/lib/consentimentoMapa.ts).
create or replace function public.versao_aceite_mapa()
returns text
language sql
immutable
set search_path = public
as $$ select '2026-11-25'::text $$;

revoke execute on function public.versao_aceite_mapa() from public, anon;
grant execute on function public.versao_aceite_mapa() to authenticated, service_role;

-- A tabela de 20261470010000, com a linha nova: o SHA-256 da linha do aceite,
-- com {academia} (textoCanonicoMapa(); consentimentoMapa.test.ts confere).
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
         end;
$$;

revoke execute on function public.hash_texto_consentimento(text, text) from public, anon;
grant execute on function public.hash_texto_consentimento(text, text) to authenticated, service_role;

-- ── 2. A academia e o lead ──────────────────────────────────────────────────
alter table public.organizations
  add column mapa_tamanho text not null default 'padrao'
    constraint organizations_mapa_tamanho check (mapa_tamanho in ('essencial', 'padrao', 'completo'));
comment on column public.organizations.mapa_tamanho is
  'O tamanho do Mapa ARKE que o aluno faz pelo app (20261472010000). O aluno do Método faz o Completo; o link e o balcão, a Essencial.';

-- A indicação que nasce do Check de Rota com nota alta.
alter table public.leads
  add column indicado_por_aluno_id uuid references public.alunos(id) on delete set null,
  add column relacao text constraint leads_relacao check (relacao in ('familia', 'trabalho', 'amigo', 'outro'));
create index idx_leads_indicado_por on public.leads (indicado_por_aluno_id) where indicado_por_aluno_id is not null;

-- O aluno que indica é da mesma academia do lead.
create or replace function public.conferir_indicacao_lead()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.indicado_por_aluno_id is not null and not exists (
    select 1 from public.alunos a where a.id = new.indicado_por_aluno_id and a.organization_id = new.organization_id
  ) then
    raise exception 'O aluno que indicou é de outra academia.' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger trg_conferir_indicacao_lead before insert or update of indicado_por_aluno_id, organization_id on public.leads
  for each row execute function public.conferir_indicacao_lead();

-- ── 3. As tabelas ───────────────────────────────────────────────────────────
-- A ficha do Mapa: a academia inteira lê (a recepção vê "Mapa feito em
-- dd/mm" e o caminho). NÃO HÁ RESPOSTA DE SAÚDE AQUI (mapaSemSaude.guarda):
-- caminho, conquista, faixa de idade e o primeiro check saem de perguntas que
-- não são de saúde (4, 6, 1, 7 e 8).
create table public.mapas (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  aluno_id uuid references public.alunos(id) on delete cascade,
  lead_id uuid references public.leads(id) on delete cascade,
  versao_conteudo text not null constraint mapas_versao check (versao_conteudo ~ '^[0-9A-Za-z.\-]{1,10}$'),
  tamanho text not null constraint mapas_tamanho check (tamanho in ('essencial', 'padrao', 'completo')),
  origem text not null constraint mapas_origem check (origem in ('app', 'balcao', 'link')),
  respondido_em timestamptz not null default now(),
  respondido_por uuid references auth.users(id) on delete set null,
  caminho text constraint mapas_caminho check (char_length(caminho) <= 60),
  primeira_conquista smallint constraint mapas_conquista check (primeira_conquista between 0 and 7),
  faixa_idade smallint constraint mapas_faixa check (faixa_idade between 0 and 5),
  primeiro_check smallint not null default 30 constraint mapas_primeiro_check check (primeiro_check in (21, 30)),
  -- A prova do aceite pelo botão "Começar" (propósito `mapa`): carimbada pelo banco.
  aceite_versao text not null,
  aceite_sha256 text,
  aceite_user_agent text,
  aceite_em timestamptz not null default now(),
  -- O lead que vira aluno mantém o lead_id, para o histórico.
  constraint mapas_de_alguem check (aluno_id is not null or lead_id is not null)
);

comment on table public.mapas is
  'Mapa ARKE (20261472010000): quem respondeu, quando, a versão, o caminho e a Primeira Conquista, e a prova do aceite. Sem resposta de saúde: as respostas ficam em mapa_respostas. Não se edita: refaz-se.';
comment on column public.mapas.aceite_user_agent is 'Navegador de quem tocou em "Começar". Sem IP, de propósito: ver 20261410010000.';
comment on column public.mapas.primeiro_check is 'A primeira conversa do Check de Rota: 21 dias quando a pessoa parou várias vezes sem ver resultado (perguntas 7 e 8); senão 30.';

create index idx_mapas_aluno on public.mapas (aluno_id, respondido_em desc) where aluno_id is not null;
create index idx_mapas_lead on public.mapas (lead_id) where lead_id is not null;
create index idx_mapas_org on public.mapas (organization_id, respondido_em desc);
create index idx_mapas_respondido_por on public.mapas (respondido_por);

create table public.mapa_respostas (
  mapa_id uuid primary key references public.mapas(id) on delete cascade,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  respostas jsonb not null,
  constraint mapa_respostas_objeto check (jsonb_typeof(respostas) = 'object'),
  constraint mapa_respostas_tamanho check (pg_column_size(respostas) < 20000)
);

comment on table public.mapa_respostas is
  'As respostas do Mapa ARKE (número da pergunta → índices das opções; a 32 é texto). Têm saúde: lê quem atende a saúde e o próprio aluno; a recepção não.';

create index idx_mapa_respostas_org on public.mapa_respostas (organization_id);

create table public.mapa_check_rota (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  mapa_id uuid not null references public.mapas(id) on delete cascade,
  marco smallint not null constraint mapa_check_rota_marco check (marco in (21, 30, 60, 90)),
  item_id uuid references public.ronda_itens(id) on delete set null,
  notas jsonb not null constraint mapa_check_rota_notas check (jsonb_typeof(notas) = 'object'),
  media numeric(3, 1) not null constraint mapa_check_rota_media check (media between 0 and 10),
  desfecho text not null constraint mapa_check_rota_desfecho check (desfecho in ('ajuste', 'segue', 'indicacao')),
  comentario text constraint mapa_check_rota_comentario check (char_length(comentario) <= 2000),
  canal text constraint mapa_check_rota_canal check (canal in ('ligacao', 'whatsapp', 'email', 'pessoal')),
  tarefa_id uuid references public.tarefas(id) on delete set null,
  criado_por uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);

comment on table public.mapa_check_rota is
  'As conversas do Check de Rota (30, 60 e 90 dias; 21 em vez de 30 no ponto 6): as notas de 0 a 10, a média e o desfecho. Grava só por registrar_check_rota. Lê quem atende a saúde.';

create index idx_mapa_check_rota_mapa on public.mapa_check_rota (mapa_id, created_at desc);
create index idx_mapa_check_rota_org on public.mapa_check_rota (organization_id);
create index idx_mapa_check_rota_item on public.mapa_check_rota (item_id);
create index idx_mapa_check_rota_tarefa on public.mapa_check_rota (tarefa_id);
create index idx_mapa_check_rota_criado_por on public.mapa_check_rota (criado_por);

alter table public.mapas enable row level security;
alter table public.mapa_respostas enable row level security;
alter table public.mapa_check_rota enable row level security;

-- Só leitura pela API: grava a função (security definer) e a edge function.
revoke all on public.mapas, public.mapa_respostas, public.mapa_check_rota from anon, authenticated;
grant select on public.mapas, public.mapa_respostas, public.mapa_check_rota to authenticated;
grant all on public.mapas, public.mapa_respostas, public.mapa_check_rota to service_role;

-- A ficha: o aluno, a dele; a equipe da academia (inclusive a recepção); o
-- mentor, quando o aluno é do Método.
create policy leitura on public.mapas for select to authenticated
  using (
    aluno_id in (select a.id from public.alunos a where a.user_id = (select auth.uid()))
    or (select public.is_org_staff((select auth.uid()), organization_id))
    or (aluno_id is not null and (select public.equipe_metodo()) and public.aluno_no_metodo(aluno_id))
  );

-- As respostas: o aluno, as dele; quem atende a saúde (a mesma regra da
-- anamnese: gestor, professor, nutricionista; a recepção não); o mentor.
create policy leitura on public.mapa_respostas for select to authenticated
  using (
    mapa_id in (select m.id from public.mapas m join public.alunos a on a.id = m.aluno_id where a.user_id = (select auth.uid()))
    -- Aluno do Método: as respostas são do mentor, como a anamnese; a academia não lê.
    or (public.atende_saude(organization_id)
        and not exists (select 1 from public.mapas m where m.id = mapa_id and m.aluno_id is not null and public.aluno_no_metodo(m.aluno_id)))
    or ((select public.equipe_metodo())
        and mapa_id in (select m.id from public.mapas m where m.aluno_id is not null and public.aluno_no_metodo(m.aluno_id)))
  );

create policy leitura on public.mapa_check_rota for select to authenticated
  using (
    (public.atende_saude(organization_id)
        and not exists (select 1 from public.mapas m where m.id = mapa_id and m.aluno_id is not null and public.aluno_no_metodo(m.aluno_id)))
    or ((select public.equipe_metodo())
        and mapa_id in (select m.id from public.mapas m where m.aluno_id is not null and public.aluno_no_metodo(m.aluno_id)))
  );

create policy "duas etapas" on public.mapas as restrictive for all to authenticated
  using ((select public.sessao_cumpre_duas_etapas()))
  with check ((select public.sessao_cumpre_duas_etapas()));
create policy "duas etapas" on public.mapa_respostas as restrictive for all to authenticated
  using ((select public.sessao_cumpre_duas_etapas()))
  with check ((select public.sessao_cumpre_duas_etapas()));
create policy "duas etapas" on public.mapa_check_rota as restrictive for all to authenticated
  using ((select public.sessao_cumpre_duas_etapas()))
  with check ((select public.sessao_cumpre_duas_etapas()));

-- O lead apagado leva o mapa só dele; o mapa já ligado a um aluno fica (sem o lead).
create or replace function public.soltar_mapa_do_lead()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.mapas set lead_id = null where lead_id = old.id and aluno_id is not null;
  return old;
end;
$$;

create trigger trg_soltar_mapa_do_lead before delete on public.leads
  for each row execute function public.soltar_mapa_do_lead();

-- ── 4. A gravação ───────────────────────────────────────────────────────────
-- As perguntas de cada tamanho: o espelho de perguntasDoTamanho()
-- (src/lib/mapa/conteudo.ts; mapaSemSaude.guarda confere).
create or replace function public.perguntas_do_mapa(_tamanho text)
returns int[]
language sql
immutable
set search_path = public
as $$
  select case _tamanho
           when 'essencial' then array[1, 4, 9, 12, 15, 18, 23, 28, 33, 37]
           when 'padrao' then array[1, 4, 9, 10, 12, 13, 15, 16, 18, 19, 23, 24, 28, 33, 37]
           when 'completo' then array(select generate_series(1, 40))
         end;
$$;

revoke execute on function public.perguntas_do_mapa(text) from public, anon;
grant execute on function public.perguntas_do_mapa(text) to authenticated, service_role;

-- O miolo das três portas: confere as respostas, grava a ficha com a prova do
-- aceite e as respostas, na mesma transação. Não é chamada pela API.
create or replace function public.gravar_mapa(
  _organization_id uuid,
  _aluno_id uuid,
  _lead_id uuid,
  _tamanho text,
  _origem text,
  _respostas jsonb,
  _caminho text,
  _primeira_conquista smallint,
  _faixa_idade smallint,
  _primeiro_check smallint,
  _user_agent text,
  _respondido_por uuid
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
  v_versao text := public.versao_aceite_mapa();
  v_perguntas int[] := public.perguntas_do_mapa(_tamanho);
begin
  if v_perguntas is null then
    raise exception 'Tamanho do Mapa inválido.' using errcode = 'P0001';
  end if;
  if _respostas is null or jsonb_typeof(_respostas) <> 'object' or _respostas = '{}'::jsonb then
    raise exception 'Responda ao menos uma pergunta.' using errcode = 'P0001';
  end if;
  -- Só perguntas do tamanho; índices inteiros de 0 a 9 (no máximo 10 marcas); a 32 é texto curto.
  if exists (
    select 1 from jsonb_each(_respostas) e
     where e.key !~ '^[0-9]{1,2}$'
        or not (e.key::int = any (v_perguntas))
        or not (
          (jsonb_typeof(e.value) = 'array' and jsonb_array_length(e.value) <= 10
           and not exists (select 1 from jsonb_array_elements(e.value) o
                            where jsonb_typeof(o) <> 'number' or (o #>> '{}') !~ '^[0-9]$'))
          or (e.key = '32' and jsonb_typeof(e.value) = 'string' and char_length(e.value #>> '{}') <= 300)
        )
  ) then
    raise exception 'As respostas não estão no formato do Mapa.' using errcode = 'P0001';
  end if;

  insert into public.mapas (organization_id, aluno_id, lead_id, versao_conteudo, tamanho, origem, respondido_por,
                            caminho, primeira_conquista, faixa_idade, primeiro_check,
                            aceite_versao, aceite_sha256, aceite_user_agent, aceite_em)
  values (_organization_id, _aluno_id, _lead_id, '1', _tamanho, _origem, _respondido_por,
          nullif(left(btrim(coalesce(_caminho, '')), 60), ''), _primeira_conquista, _faixa_idade, coalesce(_primeiro_check, 30),
          v_versao, public.hash_texto_consentimento('mapa', v_versao), left(_user_agent, 300), now())
  returning id into v_id;

  insert into public.mapa_respostas (mapa_id, organization_id, respostas)
  values (v_id, _organization_id, _respostas);

  return v_id;
end;
$$;

revoke execute on function public.gravar_mapa(uuid, uuid, uuid, text, text, jsonb, text, smallint, smallint, smallint, text, uuid) from public, anon, authenticated;

-- O aluno responde pelo app. Só o próprio aluno (em perfil simulado, não: o
-- aceite é da pessoa), com as duas etapas; o menor, só com a liberação de
-- saúde (as respostas incluem saúde).
create or replace function public.responder_mapa(
  _aluno_id uuid,
  _tamanho text,
  _respostas jsonb,
  _caminho text,
  _primeira_conquista smallint,
  _faixa_idade smallint,
  _primeiro_check smallint
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_aluno public.alunos;
begin
  select * into v_aluno from public.alunos where id = _aluno_id;
  if v_aluno.id is null or v_aluno.user_id is distinct from auth.uid() or v_aluno.anonimizado_em is not null then
    raise exception 'Só o próprio aluno responde o Mapa.' using errcode = '42501';
  end if;
  if public.sessao_simulada() then
    raise exception 'Em perfil simulado, só a própria pessoa responde o Mapa.' using errcode = 'P0001';
  end if;
  if not public.sessao_cumpre_duas_etapas() then
    raise exception 'Confirme a verificação em duas etapas para responder.' using errcode = 'P0001';
  end if;
  perform public.exigir_liberacao_consentimento(_aluno_id, 'saude');
  return public.gravar_mapa(v_aluno.organization_id, _aluno_id, null, _tamanho, 'app', _respostas, _caminho,
                            _primeira_conquista, _faixa_idade, _primeiro_check, public.navegador_da_requisicao(), auth.uid());
end;
$$;

revoke execute on function public.responder_mapa(uuid, text, jsonb, text, smallint, smallint, smallint) from public, anon;
grant execute on function public.responder_mapa(uuid, text, jsonb, text, smallint, smallint, smallint) to authenticated;

-- A recepção (ou qualquer pessoa da equipe) mapeia o visitante no balcão: a
-- Essencial, no aparelho da academia, com o visitante tocando em "Começar".
-- Grava o lead (que entra na Ronda pelo gatilho do lead novo) e o Mapa.
create or replace function public.mapear_visitante(
  _organization_id uuid,
  _nome text,
  _telefone text,
  _respostas jsonb,
  _caminho text,
  _primeira_conquista smallint,
  _faixa_idade smallint,
  _primeiro_check smallint
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_lead uuid;
  v_mapa uuid;
  v_nome text := left(regexp_replace(btrim(coalesce(_nome, '')), '\s+', ' ', 'g'), 120);
  v_tel text := left(regexp_replace(coalesce(_telefone, ''), '\D', '', 'g'), 13);
begin
  if not public.is_org_staff(auth.uid(), _organization_id) then
    raise exception 'Sem acesso a esta academia.' using errcode = '42501';
  end if;
  if not public.sessao_cumpre_duas_etapas() then
    raise exception 'Confirme a verificação em duas etapas para mapear.' using errcode = 'P0001';
  end if;
  if char_length(v_nome) < 2 then
    raise exception 'Informe o nome do visitante.' using errcode = 'P0001';
  end if;
  -- A faixa vem da pergunta 1 respondida, conferida aqui (não só no aparelho).
  if _faixa_idade is null or _faixa_idade = 0
     or coalesce((_respostas -> '1' ->> 0)::int, -1) <> _faixa_idade then
    raise exception 'Menor de 18 anos responde com o responsável, na matrícula.' using errcode = 'P0001';
  end if;
  insert into public.leads (organization_id, nome, telefone, origem, etapa, criado_por)
  values (_organization_id, v_nome, nullif(v_tel, ''), 'Mapa no balcão', 'novo', auth.uid())
  returning id into v_lead;
  v_mapa := public.gravar_mapa(_organization_id, null, v_lead, 'essencial', 'balcao', _respostas, _caminho,
                               _primeira_conquista, _faixa_idade, _primeiro_check, public.navegador_da_requisicao(), auth.uid());
  return jsonb_build_object('lead_id', v_lead, 'mapa_id', v_mapa);
end;
$$;

revoke execute on function public.mapear_visitante(uuid, text, text, jsonb, text, smallint, smallint, smallint) from public, anon;
grant execute on function public.mapear_visitante(uuid, text, text, jsonb, text, smallint, smallint, smallint) to authenticated;

-- O link público: só a edge function mapa-publico (service role), que já
-- conferiu o captcha, o freio e o formato. A academia é a do slug, em
-- operação; o lead nasce em `novo`, com a origem.
create or replace function public.gravar_mapa_publico(
  _slug text,
  _nome text,
  _telefone text,
  _origem text,
  _respostas jsonb,
  _caminho text,
  _primeira_conquista smallint,
  _faixa_idade smallint,
  _primeiro_check smallint,
  _user_agent text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid;
  v_lead uuid;
  v_mapa uuid;
  v_nome text := left(regexp_replace(btrim(coalesce(_nome, '')), '\s+', ' ', 'g'), 120);
  v_tel text := left(regexp_replace(coalesce(_telefone, ''), '\D', '', 'g'), 13);
  v_origem text := nullif(left(regexp_replace(btrim(coalesce(_origem, '')), '\s+', ' ', 'g'), 60), '');
begin
  select o.id into v_org from public.organizations o where o.slug = _slug and o.status in ('ativo', 'trial');
  if v_org is null then
    raise exception 'Academia não encontrada.' using errcode = 'P0002';
  end if;
  if char_length(v_nome) < 2 or char_length(v_tel) < 10 then
    raise exception 'Informe o nome e o telefone com DDD.' using errcode = 'P0001';
  end if;
  if _faixa_idade is null or _faixa_idade = 0 then
    raise exception 'Responda na academia, com o seu responsável.' using errcode = 'P0001';
  end if;
  insert into public.leads (organization_id, nome, telefone, origem, etapa)
  values (v_org, v_nome, v_tel, 'Mapa pelo link' || coalesce(' · ' || v_origem, ''), 'novo')
  returning id into v_lead;
  v_mapa := public.gravar_mapa(v_org, null, v_lead, 'essencial', 'link', _respostas, _caminho,
                               _primeira_conquista, _faixa_idade, _primeiro_check, _user_agent, null);
  return jsonb_build_object('lead_id', v_lead, 'mapa_id', v_mapa);
end;
$$;

revoke execute on function public.gravar_mapa_publico(text, text, text, text, jsonb, text, smallint, smallint, smallint, text) from public, anon, authenticated;
grant execute on function public.gravar_mapa_publico(text, text, text, text, jsonb, text, smallint, smallint, smallint, text) to service_role;

-- O lead que se matriculou: a equipe liga o Mapa dele ao aluno (o lead_id
-- fica, para o histórico). Só o Mapa ainda sem aluno, na mesma academia.
create or replace function public.ligar_mapa_ao_aluno(_mapa_id uuid, _aluno_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_mapa public.mapas;
begin
  select * into v_mapa from public.mapas where id = _mapa_id for update;
  -- Ligar anexa respostas de saúde ao aluno: só quem atende a saúde (a recepção não).
  if v_mapa.id is null or not public.atende_saude(v_mapa.organization_id) then
    raise exception 'Mapa não encontrado.' using errcode = 'P0001';
  end if;
  if not public.sessao_cumpre_duas_etapas() then
    raise exception 'Confirme a verificação em duas etapas.' using errcode = 'P0001';
  end if;
  if v_mapa.aluno_id is not null then
    raise exception 'Este Mapa já é de um aluno.' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.alunos a where a.id = _aluno_id and a.organization_id = v_mapa.organization_id and a.anonimizado_em is null) then
    raise exception 'O aluno é de outra academia.' using errcode = 'P0001';
  end if;
  -- O menor sem o aceite do responsável (ou sem a data) não recebe respostas de saúde.
  perform public.exigir_liberacao_consentimento(_aluno_id, 'saude');
  update public.mapas set aluno_id = _aluno_id where id = _mapa_id;
end;
$$;

revoke execute on function public.ligar_mapa_ao_aluno(uuid, uuid) from public, anon;
grant execute on function public.ligar_mapa_ao_aluno(uuid, uuid) to authenticated;

-- ── 5. A saída do aluno ─────────────────────────────────────────────────────
-- A mesma função de 20261470010000, com o Mapa: as respostas e as conversas
-- do Check de Rota saem; a ficha fica (vira contagem), sem o lead, sem o
-- navegador da prova e sem o caminho; a indicação perde o vínculo com o aluno.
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
  -- O Mapa ARKE (20261472010000): as respostas e as conversas saem; a ficha
  -- fica sem o lead, sem o navegador e sem o caminho; a indicação perde o vínculo.
  delete from public.mapa_check_rota where mapa_id in (select m.id from public.mapas m where m.aluno_id = _aluno_id);
  delete from public.mapa_respostas where mapa_id in (select m.id from public.mapas m where m.aluno_id = _aluno_id);
  update public.mapas
     set lead_id = null, aceite_user_agent = null, caminho = null, primeira_conquista = null, faixa_idade = null
   where aluno_id = _aluno_id;
  update public.leads
     set indicado_por_aluno_id = null, relacao = null
   where indicado_por_aluno_id = _aluno_id;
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
