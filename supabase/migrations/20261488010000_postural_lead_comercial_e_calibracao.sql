set lock_timeout = '5s';

-- Módulo Parceiro (01/12/2026), seções 3 e 5 da especificação.
--
-- 1. A Leitura Postural do avaliado no dia de avaliações: a leitura passa a
--    poder ficar no lead comercial (`lead_comercial_id`), feita e lida pela
--    área Comercial da ArkeFit, sem foto, com o aceite pelo botão (o mesmo
--    `postural_lead`) e depois do Mapa de adulto do lead. A leitura mora na
--    organização do Método direto: a parceira não a lê (nem a equipe da
--    academia pelo `atende_saude`).
-- 2. A calibração do leitor: o profissional concorda ou não com cada achado
--    (`conferencias_posturais`), sem foto e sem pontos novos; a Visão Master
--    vê a concordância por achado e por versão da regra
--    (`calibracao_leitor_postural`).

-- ── 1. A leitura no lead comercial ──────────────────────────────────────────
alter table public.leituras_posturais
  add column lead_comercial_id uuid references public.leads_comerciais(id) on delete cascade;
comment on column public.leituras_posturais.lead_comercial_id is
  'O avaliado do dia de avaliações (lead da frente pessoa física do Pipeline, 20261488010000). Sem foto, nunca; apagar o lead apaga a leitura.';

alter table public.leituras_posturais drop constraint leituras_posturais_um_alvo;
alter table public.leituras_posturais
  add constraint leituras_posturais_um_alvo check (num_nonnulls(aluno_id, lead_id, lead_comercial_id) = 1);
alter table public.leituras_posturais drop constraint leituras_posturais_lead_sem_foto;
alter table public.leituras_posturais
  add constraint leituras_posturais_lead_sem_foto check (
    (lead_id is null and lead_comercial_id is null)
    or (not fotos_guardadas and avaliacao_id is null and aceite_versao is not null and aceite_em is not null)
  );

create index idx_leituras_posturais_lead_comercial on public.leituras_posturais (lead_comercial_id, feita_em desc)
  where lead_comercial_id is not null;

-- Uma regra por operação: as de 20261470010000 e 20261483010000 saem inteiras.
drop policy leitura on public.leituras_posturais;
create policy leitura on public.leituras_posturais for select to authenticated
  using (
    aluno_id in (select a.id from public.alunos a where a.user_id = (select auth.uid()))
    or (lead_comercial_id is null and public.atende_saude(organization_id))
    or ((select public.equipe_metodo()) and public.aluno_no_metodo(aluno_id))
    or (lead_comercial_id is not null and (select public.acesso_arkefit('comercial')))
  );

drop policy "inclusão" on public.leituras_posturais;
create policy "inclusão" on public.leituras_posturais for insert to authenticated
  with check (
    feita_por = (select auth.uid())
    and (
      (aluno_id is not null
        and organization_id = (select a.organization_id from public.alunos a where a.id = leituras_posturais.aluno_id)
        and (public.atende_saude(organization_id) or ((select public.equipe_metodo()) and public.aluno_no_metodo(aluno_id))))
      or (lead_id is not null
        and organization_id = (select l.organization_id from public.leads l where l.id = leituras_posturais.lead_id)
        and public.atende_saude(organization_id))
      or (lead_comercial_id is not null
        and exists (select 1 from public.organizations o where o.id = leituras_posturais.organization_id and o.metodo_direto)
        and (select public.acesso_arkefit('comercial')))
    )
  );

-- O gatilho de 20261483010000, com o lead comercial (o mesmo aceite e a mesma idade).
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

  if new.lead_id is not null or new.lead_comercial_id is not null then
    -- O visitante aceitou pelo botão: o banco carimba a prova.
    new.aceite_versao := public.versao_aceite_postural_lead();
    new.aceite_sha256 := public.hash_texto_consentimento('postural_lead', new.aceite_versao);
    new.aceite_user_agent := left(public.navegador_da_requisicao(), 300);
    new.aceite_em := now();
    if new.fotos_guardadas then
      raise exception 'Do visitante, nenhuma foto é guardada: só os pontos e as medidas.' using errcode = 'P0001';
    end if;
    -- A idade do lead só é conferida no Mapa (a pergunta 1, conferida no
    -- banco; o menor é recusado ali). Sem Mapa de adulto, sem leitura.
    if not exists (
      select 1 from public.mapas m
       where m.organization_id = new.organization_id and m.faixa_idade between 1 and 5
         and ((new.lead_id is not null and m.lead_id = new.lead_id)
              or (new.lead_comercial_id is not null and m.lead_comercial_id = new.lead_comercial_id))
    ) then
      raise exception 'A leitura postural do visitante vem depois do Mapa. Menor de 18 anos faz com o responsável, na matrícula.'
        using errcode = 'P0001';
    end if;
    return new;
  end if;

  -- O aluno: o consentimento é o de saúde, sem aceite na linha.
  new.aceite_versao := null;
  new.aceite_sha256 := null;
  new.aceite_user_agent := null;
  new.aceite_em := null;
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

revoke execute on function public.carimbar_leitura_postural() from public, anon, authenticated;

-- ── 2. A calibração do leitor ───────────────────────────────────────────────
-- Quem confere uma leitura: quem atende a saúde na academia dela, o mentor do
-- aluno do Método, ou a área Comercial no lead comercial. O aluno não (a
-- leitura dele ele lê, mas não confere).
create or replace function public.pode_conferir_leitura_postural(_leitura_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.leituras_posturais l
     where l.id = _leitura_id
       and (
         (l.lead_comercial_id is null and public.atende_saude(l.organization_id))
         or (l.aluno_id is not null and public.equipe_metodo() and public.aluno_no_metodo(l.aluno_id))
         or (l.lead_comercial_id is not null and public.acesso_arkefit('comercial'))
       )
  );
$$;
revoke execute on function public.pode_conferir_leitura_postural(uuid) from public, anon;
grant execute on function public.pode_conferir_leitura_postural(uuid) to authenticated;

create table public.conferencias_posturais (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  leitura_id uuid not null references public.leituras_posturais(id) on delete cascade,
  -- A chave do achado (ChaveMedida de src/lib/leituraPostural.ts) e a versão da regra da leitura.
  chave text not null constraint conferencias_posturais_chave check (chave ~ '^[a-z_]{2,60}$'),
  versao_regra text not null,
  veredito text not null constraint conferencias_posturais_veredito check (veredito in ('concordo', 'nao_concordo')),
  comentario text constraint conferencias_posturais_comentario check (char_length(comentario) <= 300),
  conferido_por uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint conferencias_posturais_uma_por_achado unique (leitura_id, chave)
);

comment on table public.conferencias_posturais is
  'O profissional concorda ou não com cada achado do leitor de postura (20261488010000), sem foto e sem pontos novos. É o que calibra as faixas (calibracao_leitor_postural).';

create index idx_conferencias_posturais_regra on public.conferencias_posturais (versao_regra, chave);

-- A organização e a versão vêm da leitura; o achado tem de estar nela.
create or replace function public.carimbar_conferencia_postural()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_leitura public.leituras_posturais%rowtype;
begin
  select * into v_leitura from public.leituras_posturais where id = new.leitura_id;
  if v_leitura.id is null then
    raise exception 'Leitura não encontrada.' using errcode = 'P0002';
  end if;
  if not exists (select 1 from jsonb_array_elements(v_leitura.achados) a where a ->> 'chave' = new.chave) then
    raise exception 'Este achado não está na leitura.' using errcode = 'P0001';
  end if;
  new.organization_id := v_leitura.organization_id;
  new.versao_regra := v_leitura.versao_regra;
  new.conferido_por := coalesce(auth.uid(), new.conferido_por);
  new.comentario := nullif(btrim(coalesce(new.comentario, '')), '');
  new.updated_at := now();
  if tg_op = 'UPDATE' then
    new.leitura_id := old.leitura_id;
    new.chave := old.chave;
    new.created_at := old.created_at;
  end if;
  return new;
end;
$$;
create trigger trg_carimbar_conferencia_postural before insert or update on public.conferencias_posturais
  for each row execute function public.carimbar_conferencia_postural();
revoke execute on function public.carimbar_conferencia_postural() from public, anon, authenticated;

alter table public.conferencias_posturais enable row level security;
create policy leitura on public.conferencias_posturais for select to authenticated
  using ((select public.pode_conferir_leitura_postural(leitura_id)));
create policy "inclusão" on public.conferencias_posturais for insert to authenticated
  with check (conferido_por = (select auth.uid()) and (select public.pode_conferir_leitura_postural(leitura_id)));
create policy "alteração" on public.conferencias_posturais for update to authenticated
  using (conferido_por = (select auth.uid()) and (select public.pode_conferir_leitura_postural(leitura_id)))
  with check (conferido_por = (select auth.uid()));
create policy "duas etapas" on public.conferencias_posturais as restrictive for all to authenticated
  using ((select public.sessao_cumpre_duas_etapas()))
  with check ((select public.sessao_cumpre_duas_etapas()));
-- Sem exclusão pela API: o voto muda, não some.
revoke delete on public.conferencias_posturais from anon, authenticated;
grant select, insert, update on public.conferencias_posturais to authenticated;
grant all on public.conferencias_posturais to service_role;

-- A concordância, por achado e por versão da regra: para o Jean ajustar as
-- faixas. Sem nome de ninguém: só contagens e os comentários.
create or replace function public.calibracao_leitor_postural()
returns table (
  chave text, versao_regra text, leituras integer, conferidas integer, concordo integer,
  concordancia numeric, comentarios text[]
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.acesso_arkefit('mentoria') then
    raise exception 'Só a equipe técnica da ArkeFit vê a calibração do leitor.' using errcode = '42501';
  end if;
  return query
    with achados as (
      select a ->> 'chave' as chave, l.versao_regra, count(*)::int as leituras
        from public.leituras_posturais l, jsonb_array_elements(l.achados) a
       group by 1, 2
    ),
    votos as (
      select c.chave, c.versao_regra, count(*)::int as conferidas,
             count(*) filter (where c.veredito = 'concordo')::int as concordo,
             (array_agg(c.comentario order by c.updated_at desc) filter (where c.comentario is not null))[1:20] as comentarios
        from public.conferencias_posturais c
       group by 1, 2
    )
    select a.chave, a.versao_regra, a.leituras, coalesce(v.conferidas, 0), coalesce(v.concordo, 0),
           case when coalesce(v.conferidas, 0) > 0 then round(100.0 * v.concordo / v.conferidas, 1) end,
           coalesce(v.comentarios, array[]::text[])
      from achados a
      left join votos v on v.chave = a.chave and v.versao_regra = a.versao_regra
     order by a.versao_regra desc, a.chave;
end;
$$;
revoke execute on function public.calibracao_leitor_postural() from public, anon;
grant execute on function public.calibracao_leitor_postural() to authenticated;
