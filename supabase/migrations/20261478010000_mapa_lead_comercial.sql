set lock_timeout = '5s';

-- Mapa ARKE para a venda do Método à pessoa física (30/11/2026).
--
-- O link público da organização do Método direto (`metodo_direto`, hoje
-- `/#/mapa/arkefit-metodo-online?origem=...`) não cria lead no Funil de
-- academia: cria o lead na frente `pessoa_fisica` do Pipeline da Visão Master
-- (`leads_comerciais`), com a origem `mapa` e o `?origem=` no detalhe. O Mapa
-- fica ligado ao lead comercial por `mapas.lead_comercial_id`.
--
-- Quem lê: a área Comercial da ArkeFit (`acesso_arkefit('comercial')`), a
-- ficha e as respostas. A equipe da organização do Método direto não lê o
-- Mapa do lead comercial pelo caminho da academia (is_org_staff,
-- atende_saude): o lead é do Pipeline, não do Funil dela.
--
-- O lead novo entra na Ronda da ArkeFit (`lead_novo`) pela rotina que já
-- existe: ela pega todo lead `novo` sem contato que não é indicação.

-- ── 1. O canal "mapa" no Pipeline ─────────────────────────────────────────
alter table public.leads_comerciais drop constraint leads_comerciais_origem_check;
alter table public.leads_comerciais
  add constraint leads_comerciais_origem_check
    check (origem in ('site', 'whatsapp', 'telefone', 'indicacao', 'prospeccao', 'mapa'));

comment on column public.leads_comerciais.origem is
  'O canal. site e mapa entram só pelo servidor (o formulário da página de vendas e o link do Mapa ARKE do Método direto).';

-- ── 2. O alvo novo do Mapa ────────────────────────────────────────────────
alter table public.mapas
  add column lead_comercial_id uuid references public.leads_comerciais(id) on delete cascade;

comment on column public.mapas.lead_comercial_id is
  'O lead da frente pessoa_fisica do Pipeline da ArkeFit que respondeu pelo link do Método direto (20261478010000).';

alter table public.mapas drop constraint mapas_de_alguem;
alter table public.mapas
  add constraint mapas_de_alguem check (aluno_id is not null or lead_id is not null or lead_comercial_id is not null);

create index idx_mapas_lead_comercial on public.mapas (lead_comercial_id) where lead_comercial_id is not null;

-- ── 3. Quem lê (uma regra por operação: troca a leitura inteira) ───────────
drop policy leitura on public.mapas;
create policy leitura on public.mapas for select to authenticated
  using (
    aluno_id in (select a.id from public.alunos a where a.user_id = (select auth.uid()))
    or (lead_comercial_id is null and (select public.is_org_staff((select auth.uid()), organization_id)))
    or (aluno_id is not null and (select public.equipe_metodo()) and public.aluno_no_metodo(aluno_id))
    or (lead_comercial_id is not null and (select public.acesso_arkefit('comercial')))
  );

drop policy leitura on public.mapa_respostas;
create policy leitura on public.mapa_respostas for select to authenticated
  using (
    mapa_id in (select m.id from public.mapas m join public.alunos a on a.id = m.aluno_id where a.user_id = (select auth.uid()))
    -- Aluno do Método: as respostas são do mentor, como a anamnese; a academia não lê.
    -- Lead comercial: é do Pipeline da ArkeFit, não da academia.
    or (public.atende_saude(organization_id)
        and not exists (select 1 from public.mapas m where m.id = mapa_id
                          and ((m.aluno_id is not null and public.aluno_no_metodo(m.aluno_id)) or m.lead_comercial_id is not null)))
    or ((select public.equipe_metodo())
        and mapa_id in (select m.id from public.mapas m where m.aluno_id is not null and public.aluno_no_metodo(m.aluno_id)))
    or ((select public.acesso_arkefit('comercial'))
        and mapa_id in (select m.id from public.mapas m where m.lead_comercial_id is not null))
  );

-- ── 4. A gravação ─────────────────────────────────────────────────────────
-- O miolo ganha o alvo novo, com padrão nulo: as chamadas de 12 argumentos
-- (o app, o balcão) seguem iguais. A antiga sai para não haver duas.
drop function public.gravar_mapa(uuid, uuid, uuid, text, text, jsonb, text, smallint, smallint, smallint, text, uuid);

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
  _respondido_por uuid,
  _lead_comercial_id uuid default null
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

  insert into public.mapas (organization_id, aluno_id, lead_id, lead_comercial_id, versao_conteudo, tamanho, origem, respondido_por,
                            caminho, primeira_conquista, faixa_idade, primeiro_check,
                            aceite_versao, aceite_sha256, aceite_user_agent, aceite_em)
  values (_organization_id, _aluno_id, _lead_id, _lead_comercial_id, '1', _tamanho, _origem, _respondido_por,
          nullif(left(btrim(coalesce(_caminho, '')), 60), ''), _primeira_conquista, _faixa_idade, coalesce(_primeiro_check, 30),
          v_versao, public.hash_texto_consentimento('mapa', v_versao), left(_user_agent, 300), now())
  returning id into v_id;

  insert into public.mapa_respostas (mapa_id, organization_id, respostas)
  values (v_id, _organization_id, _respostas);

  return v_id;
end;
$$;

revoke execute on function public.gravar_mapa(uuid, uuid, uuid, text, text, jsonb, text, smallint, smallint, smallint, text, uuid, uuid) from public, anon, authenticated;

-- O link público: a organização do Método direto vira lead comercial da
-- frente pessoa_fisica; as outras seguem no Funil delas, como antes.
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
  v_direto boolean;
  v_lead uuid;
  v_mapa uuid;
  v_nome text := left(regexp_replace(btrim(coalesce(_nome, '')), '\s+', ' ', 'g'), 120);
  v_tel text := left(regexp_replace(coalesce(_telefone, ''), '\D', '', 'g'), 13);
  v_origem text := nullif(left(regexp_replace(btrim(coalesce(_origem, '')), '\s+', ' ', 'g'), 60), '');
begin
  select o.id, o.metodo_direto into v_org, v_direto
    from public.organizations o where o.slug = _slug and o.status in ('ativo', 'trial');
  if v_org is null then
    raise exception 'Academia não encontrada.' using errcode = 'P0002';
  end if;
  if char_length(v_nome) < 2 or char_length(v_tel) < 10 then
    raise exception 'Informe o nome e o telefone com DDD.' using errcode = 'P0001';
  end if;
  if _faixa_idade is null or _faixa_idade = 0 then
    raise exception 'Responda na academia, com o seu responsável.' using errcode = 'P0001';
  end if;

  if v_direto then
    insert into public.leads_comerciais (frente, nome, telefone, origem, origem_detalhe, status, responsavel_id)
    values ('pessoa_fisica', v_nome, v_tel, 'mapa', v_origem, 'novo', null)
    returning id into v_lead;
    v_mapa := public.gravar_mapa(v_org, null, null, 'essencial', 'link', _respostas, _caminho,
                                 _primeira_conquista, _faixa_idade, _primeiro_check, _user_agent, null, v_lead);
    return jsonb_build_object('lead_comercial_id', v_lead, 'mapa_id', v_mapa);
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
