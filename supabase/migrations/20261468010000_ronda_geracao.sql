set lock_timeout = '5s';

-- Ronda Diária (25/11/2026): a foto do dia. Roda de madrugada para todas as
-- academias em operação (ativo, trial e inadimplente, que ainda trabalha na
-- tolerância); idempotente (on conflict com o predicado do índice).
-- As tarefas de retenção continuam sendo abertas pelas rotinas de sempre:
-- aqui só se lê. Tarefa de saúde nunca vira item.

create or replace function public.gerar_ronda_do_dia(_data date default current_date)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  criados integer := 0;
  n integer;
begin
  -- Interessados (Ronda geral)
  insert into public.ronda_itens (organization_id, data, fase, lead_id, motivo)
  select l.organization_id, _data,
         case when l.origem ilike 'indica%' then 'indicacao' else 'lead_novo' end,
         l.id,
         case when l.origem ilike 'indica%' then 'Indicação ainda sem contato' else 'Interessado ainda sem contato' end
    from public.leads l
    join public.organizations o on o.id = l.organization_id and o.status in ('ativo', 'trial', 'inadimplente')
   where l.etapa = 'novo'
     and not exists (select 1 from public.ronda_contatos c where c.lead_id = l.id)
  on conflict (organization_id, data, fase, lead_id) where lead_id is not null do nothing;
  get diagnostics n = row_count; criados := criados + n;

  insert into public.ronda_itens (organization_id, data, fase, lead_id, motivo)
  select l.organization_id, _data, 'experimental_amanha', l.id, 'Confirmar a aula experimental de amanhã'
    from public.leads l
    join public.organizations o on o.id = l.organization_id and o.status in ('ativo', 'trial', 'inadimplente')
   where (l.aula_experimental_em at time zone 'America/Sao_Paulo')::date = _data + 1
     and l.etapa not in ('matriculado', 'perdido')
  on conflict (organization_id, data, fase, lead_id) where lead_id is not null do nothing;
  get diagnostics n = row_count; criados := criados + n;

  insert into public.ronda_itens (organization_id, data, fase, lead_id, motivo)
  select l.organization_id, _data, 'visitou_nao_fechou', l.id, 'Fez a aula experimental ontem e ainda não fechou'
    from public.leads l
    join public.organizations o on o.id = l.organization_id and o.status in ('ativo', 'trial', 'inadimplente')
   where (l.aula_experimental_em at time zone 'America/Sao_Paulo')::date = _data - 1
     and l.etapa not in ('matriculado', 'perdido')
  on conflict (organization_id, data, fase, lead_id) where lead_id is not null do nothing;
  get diagnostics n = row_count; criados := criados + n;

  -- Tarefas de retenção abertas da academia (nunca do mentor, nunca de saúde)
  insert into public.ronda_itens (organization_id, data, fase, aluno_id, tarefa_id, responsavel_id, motivo)
  select t.organization_id, _data,
         case when t.tipo = 'cobranca' then 'mensalidade_atrasada'
              when t.tipo = 'inercia' then 'faltoso'
              else 'risco' end,
         t.aluno_id, t.id,
         case when t.tipo = 'cobranca' then null else a.professor_referencia_id end,
         case when t.tipo = 'cobranca' then 'Mensalidade em aberto'
              when t.tipo = 'inercia' then 'Parou de treinar'
              else 'Engajamento baixo' end
    from public.tarefas t
    join public.alunos a on a.id = t.aluno_id
    join public.organizations o on o.id = t.organization_id and o.status in ('ativo', 'trial', 'inadimplente')
   where t.status in ('aberta', 'em_andamento', 'aguardando')
     and t.dono = 'academia'
     and (t.tipo = 'cobranca' or t.tipo = 'inercia' or t.tipo = 'engajamento_baixo')
     and not public.tarefa_de_saude(t.tipo::text)
     and t.aluno_id is not null
  on conflict (organization_id, data, fase, aluno_id) where aluno_id is not null do nothing;
  get diagnostics n = row_count; criados := criados + n;

  -- Renovação: plano trimestral, semestral ou anual cujo próximo ciclo cai em
  -- até 10 dias. Conta sempre a partir do início (31/01 + 3 meses = 30/04).
  insert into public.ronda_itens (organization_id, data, fase, aluno_id, motivo)
  select m.organization_id, _data, 'renovacao', m.aluno_id, 'O plano renova em ' || to_char(ciclo.proximo, 'DD/MM')
    from public.aluno_matriculas_academia m
    join public.planos_academia p on p.id = m.plano_id and p.periodicidade in ('trimestral', 'semestral', 'anual')
    join public.organizations o on o.id = m.organization_id and o.status in ('ativo', 'trial', 'inadimplente')
    cross join lateral (
      select (m.data_inicio + make_interval(months => k * case p.periodicidade when 'trimestral' then 3 when 'semestral' then 6 else 12 end))::date as proximo
        from generate_series(1, 600) k
       where (m.data_inicio + make_interval(months => k * case p.periodicidade when 'trimestral' then 3 when 'semestral' then 6 else 12 end))::date > _data
       order by k
       limit 1
    ) ciclo
   where m.status = 'ativa'
     and ciclo.proximo <= _data + 10
  on conflict (organization_id, data, fase, aluno_id) where aluno_id is not null do nothing;
  get diagnostics n = row_count; criados := criados + n;

  -- Ex-alunos: matrícula cancelada há 30, 90 ou 180 dias, sem outra ativa
  insert into public.ronda_itens (organization_id, data, fase, aluno_id, motivo)
  select distinct on (m.organization_id, m.aluno_id) m.organization_id, _data, 'ex_aluno', m.aluno_id,
         'Saiu há ' || (_data - (m.cancelada_em at time zone 'America/Sao_Paulo')::date) || ' dias'
    from public.aluno_matriculas_academia m
    join public.alunos a on a.id = m.aluno_id and a.anonimizado_em is null
    join public.organizations o on o.id = m.organization_id and o.status in ('ativo', 'trial', 'inadimplente')
   where m.status = 'cancelada'
     and (_data - (m.cancelada_em at time zone 'America/Sao_Paulo')::date) in (30, 90, 180)
     and not exists (select 1 from public.aluno_matriculas_academia x where x.aluno_id = m.aluno_id and x.status = 'ativa')
  on conflict (organization_id, data, fase, aluno_id) where aluno_id is not null do nothing;
  get diagnostics n = row_count; criados := criados + n;

  -- Pós-venda: 7, 30, 60 e 90 dias da matrícula (fora do Método: é do mentor)
  insert into public.ronda_itens (organization_id, data, fase, aluno_id, responsavel_id, motivo)
  select m.organization_id, _data, 'pos_venda', m.aluno_id, a.professor_referencia_id,
         'Pós-venda de ' || (_data - m.data_inicio) || ' dias'
    from public.aluno_matriculas_academia m
    join public.alunos a on a.id = m.aluno_id
    join public.organizations o on o.id = m.organization_id and o.status in ('ativo', 'trial', 'inadimplente')
   where m.status = 'ativa'
     and (_data - m.data_inicio) in (7, 30, 60, 90)
     and not public.aluno_no_metodo(a.id)
  on conflict (organization_id, data, fase, aluno_id) where aluno_id is not null do nothing;
  get diagnostics n = row_count; criados := criados + n;

  -- Aniversário (29/02 comemora em 28/02 nos anos não bissextos)
  insert into public.ronda_itens (organization_id, data, fase, aluno_id, responsavel_id, motivo)
  select a.organization_id, _data, 'aniversario', a.id, a.professor_referencia_id, 'Aniversário hoje'
    from public.alunos a
    join public.organizations o on o.id = a.organization_id and o.status in ('ativo', 'trial', 'inadimplente')
   where a.data_nascimento is not null
     and a.anonimizado_em is null
     and exists (select 1 from public.aluno_matriculas_academia m where m.aluno_id = a.id and m.status = 'ativa')
     and (to_char(a.data_nascimento, 'MM-DD') = to_char(_data, 'MM-DD')
          or (to_char(a.data_nascimento, 'MM-DD') = '02-29' and to_char(_data, 'MM-DD') = '02-28'
              and not (extract(year from _data)::int % 4 = 0 and (extract(year from _data)::int % 100 <> 0 or extract(year from _data)::int % 400 = 0))))
  on conflict (organization_id, data, fase, aluno_id) where aluno_id is not null do nothing;
  get diagnostics n = row_count; criados := criados + n;

  -- Retornos agendados para hoje: vão para o professor que agendou; o que a
  -- recepção ou a gestão agendou fica na Ronda geral
  insert into public.ronda_itens (organization_id, data, fase, aluno_id, responsavel_id, motivo)
  select distinct on (c.organization_id, c.aluno_id) c.organization_id, _data, 'retorno', c.aluno_id, case when exists (select 1 from public.organization_members om where om.user_id = c.criado_por and om.organization_id = c.organization_id and om.role = 'professor' and om.status = 'active') then c.criado_por end,
         'Retorno combinado: ' || left(c.comentario, 120)
    from public.ronda_contatos c
    join public.organizations o on o.id = c.organization_id and o.status in ('ativo', 'trial', 'inadimplente')
   where c.resultado = 'agendado'
     and (c.agendado_para at time zone 'America/Sao_Paulo')::date = _data
     and c.aluno_id is not null
   order by c.organization_id, c.aluno_id, c.agendado_para
  on conflict (organization_id, data, fase, aluno_id) where aluno_id is not null do nothing;
  get diagnostics n = row_count; criados := criados + n;

  insert into public.ronda_itens (organization_id, data, fase, lead_id, responsavel_id, motivo)
  select distinct on (c.organization_id, c.lead_id) c.organization_id, _data, 'retorno', c.lead_id, case when exists (select 1 from public.organization_members om where om.user_id = c.criado_por and om.organization_id = c.organization_id and om.role = 'professor' and om.status = 'active') then c.criado_por end,
         'Retorno combinado: ' || left(c.comentario, 120)
    from public.ronda_contatos c
    join public.organizations o on o.id = c.organization_id and o.status in ('ativo', 'trial', 'inadimplente')
    join public.leads l on l.id = c.lead_id and l.etapa not in ('matriculado', 'perdido')
   where c.resultado = 'agendado'
     and (c.agendado_para at time zone 'America/Sao_Paulo')::date = _data
     and c.lead_id is not null
   order by c.organization_id, c.lead_id, c.agendado_para
  on conflict (organization_id, data, fase, lead_id) where lead_id is not null do nothing;
  get diagnostics n = row_count; criados := criados + n;

  -- Itens de mais de 12 meses saem (os contatos ficam)
  delete from public.ronda_itens where data < _data - interval '12 months';

  return criados;
end;
$$;

revoke all on function public.gerar_ronda_do_dia(date) from public, anon, authenticated;

-- O lead novo entra na Ronda de hoje na hora
create or replace function public.trg_ronda_lead_novo()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.etapa = 'novo' then
    insert into public.ronda_itens (organization_id, data, fase, lead_id, motivo)
    values (new.organization_id, current_date,
            case when new.origem ilike 'indica%' then 'indicacao' else 'lead_novo' end,
            new.id,
            case when new.origem ilike 'indica%' then 'Indicação ainda sem contato' else 'Interessado ainda sem contato' end)
    on conflict (organization_id, data, fase, lead_id) where lead_id is not null do nothing;
  end if;
  return new;
end;
$$;

revoke all on function public.trg_ronda_lead_novo() from public, anon, authenticated;

create trigger trg_ronda_lead_novo
  after insert on public.leads
  for each row execute function public.trg_ronda_lead_novo();

-- A rotina: 08:15 GMT = 05:15 de Brasília, depois das rotinas que abrem
-- tarefas (a inércia às 06:10 GMT e o engajamento baixo às 08:00 GMT da segunda).
create or replace function public.rodar_ronda_diaria()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Sem bloco de exceção: se a geração falha, o cron marca a falha e o alerta
  -- de rotinas vê (o avaliar_rotinas só cruza execucoes_agendadas para rotina
  -- que chama edge function).
  perform public.gerar_ronda_do_dia(current_date);
  perform public.registrar_execucao_agendada('arke-ronda-diaria', true);
end;
$$;

revoke all on function public.rodar_ronda_diaria() from public, anon, authenticated;

select cron.schedule('arke-ronda-diaria', '15 8 * * *', $cmd$select public.rodar_ronda_diaria()$cmd$);
