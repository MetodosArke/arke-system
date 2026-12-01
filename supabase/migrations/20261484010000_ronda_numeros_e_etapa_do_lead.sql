set lock_timeout = '5s';

-- A Ronda e o Funil com números (01/12/2026). O que já funciona no CRM da
-- Visão Master (kanban, temperatura e números) chega às academias.
--
-- 1. `leads.etapa_desde`: desde quando o interessado está na etapa. Serve à
--    temperatura (dias parado na etapa), aos dias na etapa do cartão do Funil
--    e ao tempo até a matrícula. O gatilho carimba: na inclusão, agora; na
--    alteração, agora se a etapa mudou, senão o valor de antes (ninguém o
--    escreve pela API). Os atuais recebem o `updated_at` (a última mudança
--    conhecida), sem disparar o gatilho do `updated_at`, que mudaria a ordem
--    do Funil.
-- 2. `numeros_ronda_academia(_organization_id, _inicio, _fim)`: os números da
--    Ronda (aba Resultados) e do topo do Funil, `security invoker`, com o RLS
--    de quem pede (o professor vê só os itens dele e os gerais, como na tela).
--    A renovação (renovaram sobre os que venciam) fica de fora: a matrícula
--    não tem fim de ciclo nem um "renovou" que dê para contar com segurança.

-- ── 1. A etapa do lead ──────────────────────────────────────────────────────
alter table public.leads add column etapa_desde timestamptz;

alter table public.leads disable trigger trg_leads_updated_at;
update public.leads set etapa_desde = coalesce(updated_at, created_at);
alter table public.leads enable trigger trg_leads_updated_at;

alter table public.leads
  alter column etapa_desde set default now(),
  alter column etapa_desde set not null;

comment on column public.leads.etapa_desde is
  'Desde quando o lead está na etapa (gatilho trg_leads_etapa_desde). Os anteriores a 01/12/2026 vieram do updated_at.';

create or replace function public.trg_leads_etapa_desde()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    new.etapa_desde := now();
  elsif new.etapa is distinct from old.etapa then
    new.etapa_desde := now();
  else
    new.etapa_desde := old.etapa_desde;
  end if;
  return new;
end;
$$;

revoke all on function public.trg_leads_etapa_desde() from public, anon, authenticated;

create trigger trg_leads_etapa_desde
  before insert or update on public.leads
  for each row execute function public.trg_leads_etapa_desde();

-- ── 2. Os números ───────────────────────────────────────────────────────────
-- Os dias contam em datas de Brasília. O funil é por safra: os leads que
-- entraram no período, quantos chegaram à aula experimental (ou além) e
-- quantos estão matriculados. As matrículas por pessoa e o tempo até a
-- matrícula contam quem virou aluno no período (`etapa_desde`).
create or replace function public.numeros_ronda_academia(_organization_id uuid, _inicio date, _fim date)
returns jsonb
language sql
stable
security invoker
set search_path = public
as $$
  with
  l as (
    select l.*, (l.created_at at time zone 'America/Sao_Paulo')::date as dia_criado,
           (l.etapa_desde at time zone 'America/Sao_Paulo')::date as dia_etapa
      from public.leads l
     where l.organization_id = _organization_id
  ),
  novos as (select * from l where dia_criado between _inicio and _fim),
  matr as (select * from l where etapa = 'matriculado' and dia_etapa between _inicio and _fim),
  c as (
    select c.*, (c.created_at at time zone 'America/Sao_Paulo')::date as dia
      from public.ronda_contatos c
     where c.organization_id = _organization_id
       and c.created_at >= (_inicio::timestamp at time zone 'America/Sao_Paulo')
       and c.created_at < ((_fim + 1)::timestamp at time zone 'America/Sao_Paulo')
  ),
  i as (select * from public.ronda_itens where organization_id = _organization_id and data between _inicio and _fim),
  pessoas as (
    select user_id, sum(contatos) as contatos, sum(feitos) as feitos, sum(proprios) as proprios,
           sum(proprios_feitos) as proprios_feitos, sum(matriculas) as matriculas
      from (
        select criado_por as user_id, count(*) as contatos, 0 as feitos, 0 as proprios, 0 as proprios_feitos, 0 as matriculas
          from c group by criado_por
        union all
        select feito_por, 0, count(*), 0, 0, 0 from i where feito_por is not null group by feito_por
        union all
        select responsavel_id, 0, 0, count(*), count(*) filter (where feito_em is not null), 0
          from i where responsavel_id is not null group by responsavel_id
        union all
        select responsavel_id, 0, 0, 0, 0, count(*) from matr where responsavel_id is not null group by responsavel_id
      ) u
     where user_id is not null
     group by user_id
  )
  select jsonb_build_object(
    'funil', jsonb_build_object(
      'novos', (select count(*) from novos),
      'experimental', (select count(*) from novos
                        where aula_experimental_em is not null or etapa in ('experimental', 'negociacao', 'matriculado')),
      'matriculados', (select count(*) from novos where etapa = 'matriculado')
    ),
    'matriculas', (select count(*) from matr),
    'dias_ate_matricula', (select round((avg(extract(epoch from (etapa_desde - created_at)) / 86400.0))::numeric, 1) from matr),
    'objetivo', jsonb_build_object(
      'total', (select count(*) from i),
      'feitos', (select count(*) from i where feito_em is not null)
    ),
    'contatos_por_dia', (
      select coalesce(jsonb_agg(jsonb_build_object('dia', dia, 'total', n) order by dia), '[]'::jsonb)
        from (select dia, count(*) as n from c group by dia) x
    ),
    'por_pessoa', (
      select coalesce(jsonb_agg(jsonb_build_object('user_id', user_id, 'contatos', contatos, 'feitos', feitos,
                                                   'proprios', proprios, 'proprios_feitos', proprios_feitos,
                                                   'matriculas', matriculas) order by contatos desc, feitos desc), '[]'::jsonb)
        from pessoas
    ),
    'motivos_perda', (
      select coalesce(jsonb_agg(jsonb_build_object('motivo', motivo, 'total', n) order by n desc, motivo), '[]'::jsonb)
        from (
          select min(coalesce(nullif(btrim(motivo_perda), ''), 'Sem motivo')) as motivo, count(*) as n
            from l
           where etapa = 'perdido' and dia_etapa between _inicio and _fim
           group by lower(coalesce(nullif(btrim(motivo_perda), ''), 'Sem motivo'))
           order by n desc, motivo
           limit 8
        ) x
    ),
    'objecoes', (
      select coalesce(jsonb_agg(jsonb_build_object('objecao', objecao, 'total', n) order by n desc, objecao), '[]'::jsonb)
        from (
          select min(btrim(objecao)) as objecao, count(*) as n
            from c
           where resultado = 'objecao'
           group by lower(btrim(objecao))
           order by n desc, objecao
           limit 8
        ) x
    ),
    'origens', (
      select coalesce(jsonb_agg(jsonb_build_object('origem', origem, 'total', n, 'matriculados', m) order by n desc, origem), '[]'::jsonb)
        from (
          select min(coalesce(nullif(btrim(origem), ''), 'Sem origem')) as origem, count(*) as n,
                 count(*) filter (where etapa = 'matriculado') as m
            from novos
           group by lower(coalesce(nullif(btrim(origem), ''), 'Sem origem'))
           order by n desc, origem
           limit 8
        ) x
    )
  )
$$;

revoke all on function public.numeros_ronda_academia(uuid, date, date) from public, anon;
grant execute on function public.numeros_ronda_academia(uuid, date, date) to authenticated;
