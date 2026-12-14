set lock_timeout = '5s';

-- Ronda: duas fases novas (14/12/2026), os achados 6 e 7 da revisão do fluxo
-- do aluno de 30/11/2026 (docs/registro/produto.md).
--   sem_plano:  o aluno cadastrado sem matrícula em plano (a mensalidade não
--               nasce sozinha) — para a recepção e a gestão;
--   sem_treino: o aluno Free sem treino ativo — para o professor de referência.
-- A função de geração é a de 20261473010000, com os dois blocos novos.

alter table public.ronda_itens drop constraint ronda_itens_fase_check;
alter table public.ronda_itens add constraint ronda_itens_fase_check
  check (fase in ('lead_novo', 'experimental_amanha', 'visitou_nao_fechou', 'indicacao',
                  'renovacao', 'mensalidade_atrasada', 'ex_aluno', 'sem_plano',
                  'faltoso', 'risco', 'pos_venda', 'aniversario', 'retorno', 'check_rota', 'sem_treino'));

alter table public.ronda_scripts drop constraint ronda_scripts_fase_check;
alter table public.ronda_scripts add constraint ronda_scripts_fase_check
  check (fase in ('lead_novo', 'experimental_amanha', 'visitou_nao_fechou', 'indicacao',
                  'renovacao', 'mensalidade_atrasada', 'ex_aluno', 'sem_plano',
                  'faltoso', 'risco', 'pos_venda', 'aniversario', 'retorno', 'check_rota', 'sem_treino'));

insert into public.ronda_scripts (organization_id, fase, texto) values
  (null, 'sem_plano', 'Oi, {primeiro_nome}! Aqui é da {academia}. Que bom ter você com a gente! Falta só escolher o seu plano: posso te ajudar com isso agora?'),
  (null, 'sem_treino', 'Oi, {primeiro_nome}! Aqui é da {academia}. Estou montando o seu treino: me conta o seu objetivo e os dias em que você consegue vir?')
on conflict (fase) where organization_id is null do nothing;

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
     -- Quem tem Mapa ARKE tem o Check de Rota no lugar do pós-venda (20261473010000).
     and not exists (select 1 from public.mapas mp where mp.aluno_id = a.id)
  on conflict (organization_id, data, fase, aluno_id) where aluno_id is not null do nothing;
  get diagnostics n = row_count; criados := criados + n;

  -- Check de Rota: 30 (ou 21), 60 e 90 dias do último Mapa, para o professor
  -- de referência (sem professor, a Ronda geral, que só a gestão vê nesta
  -- fase). Fora do Método: é do mentor. O motivo é neutro, sem as prioridades.
  insert into public.ronda_itens (organization_id, data, fase, aluno_id, responsavel_id, motivo)
  select mp.organization_id, _data, 'check_rota', mp.aluno_id, a.professor_referencia_id,
         'Check de Rota de ' || (_data - (mp.respondido_em at time zone 'America/Sao_Paulo')::date) || ' dias'
    from (select distinct on (m.aluno_id) m.organization_id, m.aluno_id, m.respondido_em, m.primeiro_check
            from public.mapas m
           where m.aluno_id is not null
           order by m.aluno_id, m.respondido_em desc) mp
    join public.alunos a on a.id = mp.aluno_id and a.anonimizado_em is null
    join public.organizations o on o.id = mp.organization_id and o.status in ('ativo', 'trial', 'inadimplente')
   where (_data - (mp.respondido_em at time zone 'America/Sao_Paulo')::date) in (mp.primeiro_check, 60, 90)
     and exists (select 1 from public.aluno_matriculas_academia mm where mm.aluno_id = a.id and mm.status = 'ativa')
     and not public.aluno_no_metodo(a.id)
  on conflict (organization_id, data, fase, aluno_id) where aluno_id is not null do nothing;
  get diagnostics n = row_count; criados := criados + n;

  -- Sem plano (14/12/2026, achado 6 da revisão do fluxo do aluno): quem
  -- entrou (pelo link da matrícula ou pela recepção) e nunca teve matrícula em
  -- plano da academia, no 1º, 3º e 7º dia do cadastro. Só na academia que tem
  -- plano ativo: a que cobra por fora do sistema não recebe o aviso.
  insert into public.ronda_itens (organization_id, data, fase, aluno_id, motivo)
  select a.organization_id, _data, 'sem_plano', a.id, 'Cadastrado há ' || (_data - (a.created_at at time zone 'America/Sao_Paulo')::date) || ' dias, sem plano nem mensalidade'
    from public.alunos a
    join public.organizations o on o.id = a.organization_id and o.status in ('ativo', 'trial', 'inadimplente')
   where a.anonimizado_em is null
     and (_data - (a.created_at at time zone 'America/Sao_Paulo')::date) in (1, 3, 7)
     and not exists (select 1 from public.aluno_matriculas_academia m where m.aluno_id = a.id)
     and exists (select 1 from public.planos_academia p where p.organization_id = a.organization_id and p.ativo)
  on conflict (organization_id, data, fase, aluno_id) where aluno_id is not null do nothing;
  get diagnostics n = row_count; criados := criados + n;

  -- Sem treino (14/12/2026, achado 7): o aluno Free sem nenhum treino ativo no
  -- 2º, 5º e 10º dia do cadastro, para o professor de referência (sem ele, a
  -- Ronda geral). Fora do Método: o treino é do mentor, que tem a fila dele.
  insert into public.ronda_itens (organization_id, data, fase, aluno_id, responsavel_id, motivo)
  select a.organization_id, _data, 'sem_treino', a.id, a.professor_referencia_id,
         'Cadastrado há ' || (_data - (a.created_at at time zone 'America/Sao_Paulo')::date) || ' dias, ainda sem treino'
    from public.alunos a
    join public.organizations o on o.id = a.organization_id and o.status in ('ativo', 'trial', 'inadimplente')
   where a.anonimizado_em is null
     and a.situacao_academia <> 'pausado'
     and (_data - (a.created_at at time zone 'America/Sao_Paulo')::date) in (2, 5, 10)
     and not public.aluno_no_metodo(a.id)
     and not exists (select 1 from public.treinos t where t.aluno_id = a.id and t.status = 'ativo')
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
