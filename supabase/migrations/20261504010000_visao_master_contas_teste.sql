-- Visão Master sem as contas de teste (10/12/2026).
--
-- 1. A Academia Teste Will / Jean e a Will Almeida são contas de teste e
--    entram na marca de fictícia, junto da Ponto Alto e da Homologação:
--    continuam funcionando, só saem dos números da plataforma.
-- 2. O Funil de Conversão, os sinais do funil e a Adoção da Metodologia
--    passam a pular as fictícias, como o topo e a fila global já faziam.
-- 3. A Gestão de Tenants devolve a marca, para a tela esconder as fictícias
--    por padrão e mostrá-las num interruptor.
-- 4. A foto diária do MRR guarda só o total, sem dizer de qual academia veio.
--    Tudo o que ela guardou até hoje veio de teste (ver abaixo), e as fotos
--    já tiradas zeram. A matrícula de teste do Jean na Methodos Vitae
--    (R$ 129,90, nenhuma mensalidade paga) é encerrada pelo produto.
set lock_timeout = '5s';

update public.organizations set ficticia = true
 where id in ('835eb8e7-185d-470c-a530-fa7109f63e6e', 'a68a19c5-8291-4d7a-94fa-5d76cc57bf96');

-- Até 10/12/2026 nenhum dinheiro real entrou na plataforma (nenhum pagamento
-- confirmado, nenhuma assinatura ativa, nenhuma cobrança B2B; fora das
-- fictícias, só as 4 mensalidades canceladas do teste do Jean). Todo MRR
-- guardado até aqui veio de teste: das academias de teste da fase de
-- homologação (antes da marca de fictícia) e da matrícula de teste do Jean.
update public.metricas_mrr_snapshot
   set mrr_arke = 0, mrr_academia = 0, mrr_global = 0, arr_global = 0,
       assinaturas_ativas = 0, matriculas_ativas = 0
 where data <= date '2026-12-10'
   and not exists (select 1 from public.pagamentos where status = 'confirmado')
   and not exists (select 1 from public.aluno_assinaturas where status = 'ativa');

CREATE OR REPLACE FUNCTION public.get_superadmin_funil_conversao(_meses integer DEFAULT 12)
 RETURNS TABLE(safra date, total_entradas bigint, em_trial bigint, ativos bigint, inadimplentes bigint, suspensos bigint, cancelados bigint, taxa_conversao_pct numeric, taxa_churn_pct numeric)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_meses integer := least(greatest(coalesce(_meses, 12), 1), 36);
begin
  if not public.acesso_arkefit('comercial') then
    raise exception 'Acesso restrito à equipe da ArkeFit.' using errcode = '42501';
  end if;

  return query
  with meses as (
    select generate_series(
             date_trunc('month', current_date) - make_interval(months => v_meses - 1),
             date_trunc('month', current_date),
             interval '1 month'
           )::date as safra
  ),
  orgs as (
    select date_trunc('month', created_at)::date as safra, status
      from public.organizations
     where not ficticia
  )
  select
    m.safra,
    -- count(o.status) e não count(*): no LEFT JOIN sem match, count(*)
    -- contaria a linha nula e todo mês vazio viraria "1 entrada".
    count(o.status) as total_entradas,
    count(*) filter (where o.status = 'trial') as em_trial,
    count(*) filter (where o.status = 'ativo') as ativos,
    count(*) filter (where o.status = 'inadimplente') as inadimplentes,
    count(*) filter (where o.status = 'suspenso') as suspensos,
    count(*) filter (where o.status = 'cancelado') as cancelados,
    case when count(o.status) > 0
      then round(count(*) filter (where o.status = 'ativo')::numeric / count(o.status) * 100, 1)
      else 0 end as taxa_conversao_pct,
    case when count(o.status) > 0
      then round(count(*) filter (where o.status = 'cancelado')::numeric / count(o.status) * 100, 1)
      else 0 end as taxa_churn_pct
  from meses m
  left join orgs o on o.safra = m.safra
  group by m.safra
  order by m.safra;
end;
$function$;

CREATE OR REPLACE FUNCTION public.get_superadmin_funil_sinais()
 RETURNS TABLE(trials_total bigint, trials_sem_prazo bigint, trials_vencidos bigint, inadimplentes bigint, suspensos bigint, transicoes_30d bigint)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if not public.acesso_arkefit('comercial') then
    raise exception 'Acesso restrito à equipe da ArkeFit.' using errcode = '42501';
  end if;

  return query
  select
    (select count(*) from public.organizations where status = 'trial' and not ficticia),
    -- Trial sem data limite não vence, não cobra e não gera nenhuma
    -- pendência: fica parado até alguém lembrar dele na mão.
    (select count(*) from public.organizations
      where status = 'trial' and trial_vencimento is null and not ficticia),
    (select count(*) from public.organizations
      where status = 'trial' and trial_vencimento is not null
        and trial_vencimento < current_date and not ficticia),
    (select count(*) from public.organizations where status = 'inadimplente' and not ficticia),
    (select count(*) from public.organizations where status = 'suspenso' and not ficticia),
    (select count(*) from public.organizacao_status_historico h
      where h.status_anterior is not null
        and h.created_at >= now() - interval '30 days'
        and not public.organizacao_ficticia(h.organization_id));
end;
$function$;

create or replace function public.get_superadmin_adocao_metodologia()
returns table (
  organization_id uuid,
  nome text,
  status org_status,
  plano_b2b plano_b2b,
  alunos_total bigint,
  alunos_metodo_arke bigint,
  anamnese_concluida bigint,
  anamnese_pct numeric,
  com_treino_ativo bigint,
  treino_pct numeric,
  nutricao_contratada bigint,
  com_dieta_ativa bigint,
  nutricao_pct numeric,
  checkin_30d bigint,
  checkin_pct numeric,
  tarefas_concluidas_30d bigint,
  tarefas_com_desfecho_30d bigint,
  desfecho_pct numeric,
  tarefas_vencidas_abertas bigint,
  score_adocao numeric
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.has_role(auth.uid(), 'superadmin') then
    raise exception 'Acesso restrito ao Super Admin ArkeFit.';
  end if;

  return query
  with base as (
    select
      o.id,
      o.nome,
      o.status,
      o.plano_b2b,
      -- DISTINCT obrigatório: ver comentário do cabeçalho. Aluno
      -- anonimizado (LGPD) também não entra — senão a cobertura
      -- despencaria sozinha com o tempo.
      count(distinct a.id) filter (where a.anonimizado_em is null) as alunos_total,
      count(distinct a.id) filter (
        where a.anonimizado_em is null and a.metodo_arke_status = 'ativo'
      ) as alunos_metodo_arke,
      -- Nutrição só conta para quem de fato contratou: uma academia que
      -- vende só o Essencial não tem plano alimentar por definição, e
      -- puni-la por isso seria alarme falso.
      count(distinct a.id) filter (
        where a.anonimizado_em is null and a.provedor_nutricao <> 'nenhum'
      ) as nutricao_contratada,
      count(distinct an.aluno_id) filter (where an.concluida_em is not null) as anamnese_concluida,
      count(distinct t.aluno_id) as com_treino_ativo,
      count(distinct d.aluno_id) as com_dieta_ativa,
      count(distinct c.aluno_id) as checkin_30d
    from public.organizations o
    left join public.alunos a on a.organization_id = o.id
    left join public.anamnese_acolhimento an
      on an.aluno_id = a.id and a.anonimizado_em is null
    left join public.treinos t
      on t.aluno_id = a.id and t.status = 'ativo' and a.anonimizado_em is null
    left join public.dietas d
      on d.aluno_id = a.id and d.status = 'ativo' and a.anonimizado_em is null
       and a.provedor_nutricao <> 'nenhum'
    left join public.checkins c
      on c.aluno_id = a.id and c.data >= current_date - 30 and a.anonimizado_em is null
    where not o.ficticia
    group by o.id, o.nome, o.status, o.plano_b2b
  ),
  fila as (
    select
      tf.organization_id,
      count(*) filter (
        where tf.status = 'concluida' and tf.updated_at >= now() - interval '30 days'
      ) as concluidas_30d,
      -- Regra do ciclo completo: uma pendência só está encerrada quando
      -- existe desfecho registrado. Concluir sem desfecho é justamente o
      -- desvio de método que interessa enxergar.
      count(*) filter (
        where tf.status = 'concluida' and tf.updated_at >= now() - interval '30 days'
          and tf.desfecho_acao is not null and btrim(tf.desfecho_acao) <> ''
      ) as com_desfecho_30d,
      count(*) filter (
        where tf.status in ('aberta', 'em_andamento', 'aguardando') and tf.sla_prazo < now()
      ) as vencidas_abertas
    from public.tarefas tf
    group by tf.organization_id
  ),
  pct as (
    select
      b.*,
      coalesce(f.concluidas_30d, 0) as concluidas_30d,
      coalesce(f.com_desfecho_30d, 0) as com_desfecho_30d,
      coalesce(f.vencidas_abertas, 0) as vencidas_abertas,
      case when b.alunos_total > 0
        then round(b.anamnese_concluida::numeric / b.alunos_total * 100, 1) end as p_anamnese,
      case when b.alunos_total > 0
        then round(b.com_treino_ativo::numeric / b.alunos_total * 100, 1) end as p_treino,
      case when b.nutricao_contratada > 0
        then round(b.com_dieta_ativa::numeric / b.nutricao_contratada * 100, 1) end as p_nutricao,
      case when b.alunos_total > 0
        then round(b.checkin_30d::numeric / b.alunos_total * 100, 1) end as p_checkin
    from base b
    left join fila f on f.organization_id = b.id
  ),
  final as (
    select
      p.*,
      case when p.concluidas_30d > 0
        then round(p.com_desfecho_30d::numeric / p.concluidas_30d * 100, 1) end as p_desfecho,
      -- Média só dos pilares aplicáveis: um nulo (ex.: nutrição não
      -- contratada) é ignorado em vez de entrar como zero e derrubar o
      -- score de quem não vende aquele serviço. Sem alunos, o score é
      -- nulo — "ainda não começou" não é a mesma coisa que "não usa".
      case when p.alunos_total > 0 then round((
        (coalesce(p.p_anamnese, 0) + coalesce(p.p_treino, 0)
          + coalesce(p.p_checkin, 0) + coalesce(p.p_nutricao, 0))
        / nullif(
            (case when p.p_anamnese is not null then 1 else 0 end)
          + (case when p.p_treino is not null then 1 else 0 end)
          + (case when p.p_checkin is not null then 1 else 0 end)
          + (case when p.p_nutricao is not null then 1 else 0 end), 0)
      ), 1) end as score
    from pct p
  )
  select
    fn.id, fn.nome, fn.status, fn.plano_b2b,
    fn.alunos_total, fn.alunos_metodo_arke,
    fn.anamnese_concluida, fn.p_anamnese,
    fn.com_treino_ativo, fn.p_treino,
    fn.nutricao_contratada, fn.com_dieta_ativa, fn.p_nutricao,
    fn.checkin_30d, fn.p_checkin,
    fn.concluidas_30d, fn.com_desfecho_30d, fn.p_desfecho,
    fn.vencidas_abertas,
    fn.score
  from final fn
  -- Quem tem aluno vem primeiro, e dentro disso o pior score no topo: a
  -- lista existe para achar risco, não para premiar quem vai bem.
  -- Ordenar por nome da coluna, nunca por ordinal: a posição muda junto
  -- com a lista de colunas e o erro passa despercebido.
  order by
    case when fn.alunos_total > 0 then 0 else 1 end,
    fn.score asc nulls last,
    fn.nome asc;
end;
$$;

-- A Gestão de Tenants ganha a marca de fictícia (o tipo de retorno muda, então
-- a função é recriada com as mesmas permissões).
drop function if exists public.get_superadmin_tenants();
CREATE FUNCTION public.get_superadmin_tenants()
 RETURNS TABLE(organization_id uuid, nome text, slug text, status org_status, plano_b2b plano_b2b, tipo organization_tipo, created_at timestamp with time zone, alunos_total bigint, mrr_organizacao numeric, assinaturas_atrasadas bigint, ultima_atividade timestamp with time zone, cnpj_cpf text, telefone text, trial_vencimento date, gestor_email text, ficticia boolean)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_dinheiro boolean;
begin
  if not public.acesso_arkefit('carteira') then
    raise exception 'Acesso restrito à equipe da ArkeFit.' using errcode = '42501';
  end if;
  -- O MRR e as assinaturas atrasadas são do Financeiro (e do Sócio).
  v_dinheiro := public.acesso_arkefit('financeiro');

  return query
  select
    o.id as organization_id,
    o.nome,
    o.slug,
    o.status,
    o.plano_b2b,
    o.tipo,
    o.created_at,
    (select count(*) from public.alunos a where a.organization_id = o.id) as alunos_total,
    case when v_dinheiro then
      coalesce((select sum(s.valor_cobrado) from public.aluno_assinaturas s
                where s.organization_id = o.id and s.status = 'ativa'), 0)
      + coalesce((select sum(
          case p.periodicidade
            when 'mensal' then m.valor_cobrado
            when 'trimestral' then m.valor_cobrado / 3
            when 'semestral' then m.valor_cobrado / 6
            when 'anual' then m.valor_cobrado / 12
          end
        ) from public.aluno_matriculas_academia m
        join public.planos_academia p on p.id = m.plano_id
        where m.organization_id = o.id and m.status = 'ativa'), 0)
    end as mrr_organizacao,
    case when v_dinheiro then
      (select count(*) from public.aluno_assinaturas s
        where s.organization_id = o.id and s.status = 'atrasada')
      + (select count(*) from public.mensalidades me
        where me.organization_id = o.id and me.status = 'atrasado')
    end as assinaturas_atrasadas,
    greatest(
      (select max(c.created_at) from public.checkins c where c.organization_id = o.id),
      (select max(t.created_at) from public.treinos t where t.organization_id = o.id)
    ) as ultima_atividade,
    o.cnpj_cpf,
    o.telefone,
    o.trial_vencimento,
    (
      select u.email::text
      from public.organization_members m
      join auth.users u on u.id = m.user_id
      where m.organization_id = o.id and m.role = 'gestor' and m.status = 'active'
      order by m.created_at asc
      limit 1
    ) as gestor_email,
    o.ficticia
  from public.organizations o
  order by o.created_at desc;
end;
$function$;
revoke execute on function public.get_superadmin_tenants() from public, anon;
grant execute on function public.get_superadmin_tenants() to authenticated;
