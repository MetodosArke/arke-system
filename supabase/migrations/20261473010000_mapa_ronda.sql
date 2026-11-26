set lock_timeout = '5s';

-- Mapa ARKE na Ronda (especificação de 25/11/2026): o Check de Rota.
--
-- 1. A fase nova `check_rota` (grupo Fidelização), com o texto padrão.
-- 2. Quem vê: `pode_ver_item_ronda` passa a receber a fase. No Check de Rota,
--    o professor vê só o dele (o de referência), a gestão vê todos (sem
--    professor, fica na Ronda geral só para ela) e a recepção não vê: a
--    conversa é sobre as prioridades, que saem de respostas de saúde.
-- 3. `registrar_contato_ronda` confere com a fase e manda o Check de Rota
--    para a ficha da conversa.
-- 4. A geração: o item no marco (21 ou 30, 60, 90 dias do último Mapa), fora
--    do Método; o pós-venda deixa de nascer para quem tem Mapa.
-- 5. `registrar_check_rota`: as notas, a média, o desfecho (ajuste do plano,
--    segue, indicação) e a conversa marcada.

-- ── 1. A fase ───────────────────────────────────────────────────────────────
alter table public.ronda_itens drop constraint ronda_itens_fase_check;
alter table public.ronda_itens add constraint ronda_itens_fase_check
  check (fase in ('lead_novo', 'experimental_amanha', 'visitou_nao_fechou', 'indicacao',
                  'renovacao', 'mensalidade_atrasada', 'ex_aluno',
                  'faltoso', 'risco', 'pos_venda', 'aniversario', 'retorno', 'check_rota'));

alter table public.ronda_scripts drop constraint ronda_scripts_fase_check;
alter table public.ronda_scripts add constraint ronda_scripts_fase_check
  check (fase in ('lead_novo', 'experimental_amanha', 'visitou_nao_fechou', 'indicacao',
                  'renovacao', 'mensalidade_atrasada', 'ex_aluno',
                  'faltoso', 'risco', 'pos_venda', 'aniversario', 'retorno', 'check_rota'));

insert into public.ronda_scripts (organization_id, fase, texto) values
  (null, 'check_rota', 'Oi, {primeiro_nome}! Aqui é da {academia}. Já faz um tempo desde o seu Mapa ARKE: posso te ouvir uns minutos sobre como está sendo seguir o seu plano?')
on conflict (fase) where organization_id is null do nothing;

-- ── 2. Quem vê ──────────────────────────────────────────────────────────────
create or replace function public.pode_ver_item_ronda(_organization_id uuid, _responsavel_id uuid, _fase text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.organization_members m
    where m.user_id = auth.uid() and m.organization_id = _organization_id and m.status = 'active'
      and case when _fase = 'check_rota'
               then m.role = 'gestor' or (m.role = 'professor' and _responsavel_id = auth.uid())
               else m.role in ('gestor', 'recepcao')
                    or (m.role = 'professor' and (_responsavel_id is null or _responsavel_id = auth.uid()))
          end
  )
$$;

revoke all on function public.pode_ver_item_ronda(uuid, uuid, text) from public, anon;
grant execute on function public.pode_ver_item_ronda(uuid, uuid, text) to authenticated;

alter policy "leitura" on public.ronda_itens
  using (public.pode_ver_item_ronda(organization_id, responsavel_id, fase));

-- ── 3. O contato da Ronda ───────────────────────────────────────────────────
-- A mesma função de 20261469010000, com a fase na conferência e o Check de
-- Rota recusado aqui (ele grava pela ficha da conversa, sem ronda_contatos,
-- que a recepção lê).
create or replace function public.registrar_contato_ronda(
  _item_id uuid,
  _canal text,
  _resultado text,
  _comentario text,
  _objecao text default null,
  _agendado_para timestamptz default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  item public.ronda_itens;
  novo uuid;
begin
  select * into item from public.ronda_itens where id = _item_id for update;
  if not found or not public.pode_ver_item_ronda(item.organization_id, item.responsavel_id, item.fase) then
    raise exception 'Item da Ronda não encontrado.' using errcode = 'P0001';
  end if;
  if item.fase = 'check_rota' then
    raise exception 'O Check de Rota se registra pela ficha da conversa.' using errcode = 'P0001';
  end if;
  -- security definer passa por cima da regra restritiva das duas etapas:
  -- confere aqui, como a loja e o visitante avulso.
  if not public.sessao_cumpre_duas_etapas() then
    raise exception 'Confirme a verificação em duas etapas para registrar o contato.' using errcode = 'P0001';
  end if;
  if item.data <> current_date then
    raise exception 'A Ronda de dias anteriores é só para consulta.' using errcode = 'P0001';
  end if;
  if length(btrim(coalesce(_comentario, ''))) = 0 then
    raise exception 'Escreva o comentário do contato.' using errcode = 'P0001';
  end if;
  if _resultado = 'objecao' and length(btrim(coalesce(_objecao, ''))) = 0 then
    raise exception 'Escreva a objeção.' using errcode = 'P0001';
  end if;
  if _resultado = 'agendado' and (_agendado_para is null or _agendado_para <= now()) then
    raise exception 'Escolha uma data futura para o retorno.' using errcode = 'P0001';
  end if;

  insert into public.ronda_contatos (organization_id, aluno_id, lead_id, item_id, canal, resultado, objecao, agendado_para, comentario, criado_por)
  values (item.organization_id, item.aluno_id, item.lead_id, item.id, _canal, _resultado,
          nullif(btrim(coalesce(_objecao, '')), ''), case when _resultado = 'agendado' then _agendado_para end,
          btrim(_comentario), auth.uid())
  returning id into novo;

  update public.ronda_itens
     set feito_em = coalesce(feito_em, now()), feito_por = coalesce(feito_por, auth.uid()), contato_id = coalesce(contato_id, novo)
   where id = item.id;

  -- Retorno para hoje mesmo: a rotina de hoje já rodou, então o item nasce agora.
  if _resultado = 'agendado' and (_agendado_para at time zone 'America/Sao_Paulo')::date = current_date then
    if item.aluno_id is not null then
      insert into public.ronda_itens (organization_id, data, fase, aluno_id, responsavel_id, motivo)
      values (item.organization_id, current_date, 'retorno', item.aluno_id,
              case when public.has_org_role(auth.uid(), item.organization_id, 'professor') then auth.uid() end,
              'Retorno combinado: ' || left(btrim(_comentario), 120))
      on conflict (organization_id, data, fase, aluno_id) where aluno_id is not null do nothing;
    else
      insert into public.ronda_itens (organization_id, data, fase, lead_id, responsavel_id, motivo)
      values (item.organization_id, current_date, 'retorno', item.lead_id,
              case when public.has_org_role(auth.uid(), item.organization_id, 'professor') then auth.uid() end,
              'Retorno combinado: ' || left(btrim(_comentario), 120))
      on conflict (organization_id, data, fase, lead_id) where lead_id is not null do nothing;
    end if;
  end if;

  if item.tarefa_id is not null then
    update public.tarefas
       set status = 'concluida', desfecho_acao = btrim(_comentario), responsavel_id = coalesce(responsavel_id, auth.uid())
     where id = item.tarefa_id and status in ('aberta', 'em_andamento', 'aguardando');
  end if;

  return novo;
end;
$$;

revoke all on function public.registrar_contato_ronda(uuid, text, text, text, text, timestamptz) from public, anon;
grant execute on function public.registrar_contato_ronda(uuid, text, text, text, text, timestamptz) to authenticated;


-- ── 4. A geração ────────────────────────────────────────────────────────────
-- A mesma função de 20261468010000, com o Check de Rota e o pós-venda que
-- não nasce para quem tem Mapa.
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


-- ── 5. A conversa do Check de Rota ──────────────────────────────────────────
-- Grava as notas (até 4, de 0 a 10: a Primeira Conquista e as 3
-- prioridades), a média e o desfecho, e marca o item. A média decide:
-- 0 a 6, a tarefa `ajuste_plano` para o professor de referência (e, com a
-- data, a conversa marcada vira o retorno da Ronda para quem marcou); 7 a 8,
-- segue; 9 a 10, a ficha mostra o convite à indicação (o lead nasce pela
-- tela, com indicado_por_aluno_id). A mesma conta de desfechoDaMedia()
-- (src/lib/mapa/checkRota.ts).
create or replace function public.registrar_check_rota(
  _item_id uuid,
  _notas jsonb,
  _comentario text default null,
  _canal text default null,
  _conversa_em timestamptz default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  item public.ronda_itens;
  v_mapa public.mapas;
  v_aluno public.alunos;
  v_id uuid := gen_random_uuid();
  v_dias integer;
  v_marco smallint;
  v_media numeric(3, 1);
  v_desfecho text;
  v_tarefa uuid;
begin
  select * into item from public.ronda_itens where id = _item_id for update;
  if not found or item.fase <> 'check_rota' or not public.pode_ver_item_ronda(item.organization_id, item.responsavel_id, item.fase) then
    raise exception 'Item da Ronda não encontrado.' using errcode = 'P0001';
  end if;
  if not public.sessao_cumpre_duas_etapas() then
    raise exception 'Confirme a verificação em duas etapas para registrar a conversa.' using errcode = 'P0001';
  end if;
  if item.data <> current_date then
    raise exception 'A Ronda de dias anteriores é só para consulta.' using errcode = 'P0001';
  end if;
  if item.feito_em is not null then
    raise exception 'Esta conversa já foi registrada.' using errcode = 'P0001';
  end if;
  if _notas is null or jsonb_typeof(_notas) <> 'object'
     or (select count(*) from jsonb_object_keys(_notas)) not between 1 and 4
     or exists (select 1 from jsonb_each(_notas) e
                 where e.key !~ '^[a-z_]{1,20}$' or jsonb_typeof(e.value) <> 'number' or (e.value #>> '{}') !~ '^([0-9]|10)$') then
    raise exception 'Dê de 1 a 4 notas, de 0 a 10.' using errcode = 'P0001';
  end if;
  if _canal is not null and _canal not in ('ligacao', 'whatsapp', 'email', 'pessoal') then
    raise exception 'Canal inválido.' using errcode = 'P0001';
  end if;

  select * into v_aluno from public.alunos where id = item.aluno_id;
  select * into v_mapa from public.mapas
   where aluno_id = item.aluno_id order by respondido_em desc limit 1;
  if v_mapa.id is null then
    raise exception 'O aluno não tem Mapa.' using errcode = 'P0001';
  end if;

  v_dias := current_date - (v_mapa.respondido_em at time zone 'America/Sao_Paulo')::date;
  select m into v_marco from unnest(array[21, 30, 60, 90]::smallint[]) m order by abs(m - v_dias), m limit 1;
  select round(avg((e.value #>> '{}')::numeric), 1) into v_media from jsonb_each(_notas) e;
  v_desfecho := case when v_media < 7 then 'ajuste' when v_media < 9 then 'segue' else 'indicacao' end;

  if _conversa_em is not null and (v_desfecho <> 'ajuste' or _conversa_em <= now()) then
    raise exception 'A conversa de ajuste é marcada só com nota baixa, para uma data futura.' using errcode = 'P0001';
  end if;

  if v_desfecho = 'ajuste' then
    -- O motivo é neutro: as notas ficam em mapa_check_rota, que a recepção não lê.
    insert into public.tarefas (organization_id, aluno_id, motivo, prioridade, sla_prazo, origem_evento, tipo, dono, responsavel_id, data_agendada)
    values (
      item.organization_id, item.aluno_id,
      'Check de Rota de ' || v_marco || ' dias: ajustar o plano com o aluno',
      'alta',
      (select d from generate_series(now() + interval '1 day', now() + interval '7 days', interval '1 day') d
        where extract(isodow from d) < 6 order by d offset 1 limit 1),
      'check_rota:' || v_id::text,
      'ajuste_plano', 'academia', v_aluno.professor_referencia_id,
      (_conversa_em at time zone 'America/Sao_Paulo')::date
    )
    returning id into v_tarefa;

    -- A conversa marcada é o retorno da Ronda: vira item no dia, para quem marcou.
    if _conversa_em is not null then
      insert into public.ronda_contatos (organization_id, aluno_id, item_id, canal, resultado, agendado_para, comentario, criado_por)
      values (item.organization_id, item.aluno_id, item.id, coalesce(_canal, 'pessoal'), 'agendado', _conversa_em,
              'Conversa de ajuste do plano (Check de Rota de ' || v_marco || ' dias)', auth.uid());
    end if;
  end if;

  insert into public.mapa_check_rota (id, organization_id, mapa_id, marco, item_id, notas, media, desfecho, comentario, canal, tarefa_id, criado_por)
  values (v_id, item.organization_id, v_mapa.id, v_marco, item.id, _notas, v_media, v_desfecho,
          nullif(left(btrim(coalesce(_comentario, '')), 2000), ''), _canal, v_tarefa, auth.uid());

  update public.ronda_itens
     set feito_em = now(), feito_por = auth.uid()
   where id = item.id;

  return jsonb_build_object('id', v_id, 'marco', v_marco, 'media', v_media, 'desfecho', v_desfecho, 'tarefa_id', v_tarefa);
end;
$$;

revoke all on function public.registrar_check_rota(uuid, jsonb, text, text, timestamptz) from public, anon;
grant execute on function public.registrar_check_rota(uuid, jsonb, text, text, timestamptz) to authenticated;
