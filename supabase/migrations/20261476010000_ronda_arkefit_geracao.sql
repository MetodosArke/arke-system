set lock_timeout = '5s';

-- A Ronda da ArkeFit (CRM da Visão Master, 27/11/2026): a foto do dia. Roda
-- de madrugada, logo depois da Ronda das academias; idempotente (on conflict
-- com o predicado do índice parcial). Só lê: o lead, a organização, os números
-- de org_churn_metrics, a cobrança B2B e a adesão do aluno do Método direto.
-- Nada de saúde nem de anamnese (rondaArkefitSemSaude.guarda).
--
-- Clientes: fora a organização fictícia (a demonstração) e a do Método direto,
-- que entra só na fase metodo_direto. A pós-implantação conta da criação da
-- organização (não há data de ativação gravada).

create or replace function public.gerar_ronda_arkefit(_data date default current_date)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  criados integer := 0;
  n integer;
  -- O instante da conta da temperatura: agora, ou o meio-dia do dia pedido.
  v_agora timestamptz := case when _data = current_date then now()
                              else (_data::timestamp + interval '12 hours') at time zone 'America/Sao_Paulo' end;
begin
  -- ── Vendas ───────────────────────────────────────────────────────────────
  -- Lead novo, sem contato (a indicação tem a fase dela)
  insert into public.ronda_arkefit_itens (data, fase, lead_id, nome, telefone, responsavel_id, motivo)
  select _data, 'lead_novo', l.id,
         coalesce(case when l.frente = 'academia' then l.academia else l.nome end, l.nome, l.academia),
         l.telefone, l.responsavel_id, 'Lead novo ainda sem contato'
    from public.leads_comerciais l
   where l.status = 'novo'
     and l.origem <> 'indicacao'
     and not exists (select 1 from public.contatos_comerciais c where c.lead_id = l.id)
  on conflict (data, fase, lead_id) where lead_id is not null do nothing;
  get diagnostics n = row_count; criados := criados + n;

  insert into public.ronda_arkefit_itens (data, fase, lead_id, nome, telefone, responsavel_id, motivo)
  select _data, 'apresentacao_amanha', l.id,
         coalesce(case when l.frente = 'academia' then l.academia else l.nome end, l.nome, l.academia),
         l.telefone, l.responsavel_id,
         'Confirmar a apresentação de amanhã, às ' || to_char(l.apresentacao_em at time zone 'America/Sao_Paulo', 'HH24:MI')
    from public.leads_comerciais l
   where (l.apresentacao_em at time zone 'America/Sao_Paulo')::date = _data + 1
     and l.status in ('novo', 'qualificacao', 'demonstracao', 'negociacao')
  on conflict (data, fase, lead_id) where lead_id is not null do nothing;
  get diagnostics n = row_count; criados := criados + n;

  insert into public.ronda_arkefit_itens (data, fase, lead_id, nome, telefone, responsavel_id, motivo)
  select _data, 'apresentou_nao_fechou', l.id,
         coalesce(case when l.frente = 'academia' then l.academia else l.nome end, l.nome, l.academia),
         l.telefone, l.responsavel_id, 'Apresentou ontem e ainda não fechou'
    from public.leads_comerciais l
   where (l.apresentacao_em at time zone 'America/Sao_Paulo')::date = _data - 1
     and l.status in ('novo', 'qualificacao', 'demonstracao', 'negociacao')
  on conflict (data, fase, lead_id) where lead_id is not null do nothing;
  get diagnostics n = row_count; criados := criados + n;

  -- Lead esfriando: aberto, frio, há 7 dias ou mais sem contato (ou criado há
  -- 7 dias sem nenhum), e ainda sem item desta fase depois do último contato:
  -- aparece uma vez por esfriamento, e não todo dia.
  insert into public.ronda_arkefit_itens (data, fase, lead_id, nome, telefone, responsavel_id, motivo)
  select _data, 'lead_esfriando', l.id,
         coalesce(case when l.frente = 'academia' then l.academia else l.nome end, l.nome, l.academia),
         l.telefone, l.responsavel_id,
         case when uc.ultimo is null then 'Esfriou: nenhum contato desde a entrada'
              else 'Esfriou: ' || (_data - (uc.ultimo at time zone 'America/Sao_Paulo')::date) || ' dias sem contato' end
    from public.leads_comerciais l
    cross join lateral (select max(c.created_at) as ultimo from public.contatos_comerciais c where c.lead_id = l.id) uc
   where l.status in ('novo', 'qualificacao', 'demonstracao', 'negociacao')
     and public.faixa_temperatura_lead(
           public.temperatura_lead_comercial(l.status, l.origem, uc.ultimo, l.apresentacao_em, l.status_desde, v_agora)) = 'fria'
     and _data - (coalesce(uc.ultimo, l.created_at) at time zone 'America/Sao_Paulo')::date >= 7
     and not exists (
       select 1 from public.ronda_arkefit_itens i
        where i.lead_id = l.id and i.fase = 'lead_esfriando' and i.data < _data
          and i.data >= (coalesce(uc.ultimo, l.created_at) at time zone 'America/Sao_Paulo')::date)
  on conflict (data, fase, lead_id) where lead_id is not null do nothing;
  get diagnostics n = row_count; criados := criados + n;

  insert into public.ronda_arkefit_itens (data, fase, lead_id, nome, telefone, responsavel_id, motivo)
  select _data, 'indicacao', l.id,
         coalesce(case when l.frente = 'academia' then l.academia else l.nome end, l.nome, l.academia),
         l.telefone, l.responsavel_id, 'Indicação ainda sem contato'
    from public.leads_comerciais l
   where l.origem = 'indicacao'
     and l.status in ('novo', 'qualificacao', 'demonstracao', 'negociacao')
     and not exists (select 1 from public.contatos_comerciais c where c.lead_id = l.id)
  on conflict (data, fase, lead_id) where lead_id is not null do nothing;
  get diagnostics n = row_count; criados := criados + n;

  -- ── Clientes (Ronda geral da área: sem responsável) ──────────────────────
  insert into public.ronda_arkefit_itens (data, fase, organization_id, nome, telefone, motivo)
  select _data, 'trial_vencendo', o.id, o.nome, o.telefone, 'A homologação vence em ' || to_char(o.trial_vencimento, 'DD/MM')
    from public.organizations o
   where o.status = 'trial'
     and o.trial_vencimento between _data and _data + 7
     and not coalesce(o.ficticia, false) and not o.metodo_direto
  on conflict (data, fase, organization_id) where organization_id is not null do nothing;
  get diagnostics n = row_count; criados := criados + n;

  insert into public.ronda_arkefit_itens (data, fase, organization_id, nome, telefone, motivo)
  select _data, 'pos_implantacao', o.id, o.nome, o.telefone,
         'Pós-implantação: ' || (_data - (o.created_at at time zone 'America/Sao_Paulo')::date) || ' dias'
    from public.organizations o
   where o.status = 'ativo'
     and (_data - (o.created_at at time zone 'America/Sao_Paulo')::date) in (7, 30)
     and not coalesce(o.ficticia, false) and not o.metodo_direto
  on conflict (data, fase, organization_id) where organization_id is not null do nothing;
  get diagnostics n = row_count; criados := criados + n;

  -- Academia em risco: constância de 7 dias abaixo de 30%, ou cancelamentos do
  -- mês em 5% dos alunos ou mais.
  insert into public.ronda_arkefit_itens (data, fase, organization_id, nome, telefone, motivo)
  select _data, 'academia_em_risco', o.id, o.nome, o.telefone,
         case when coalesce(m.constancia_pct_7d, 0) < 30
              then 'Constância de 7 dias em ' || round(coalesce(m.constancia_pct_7d, 0)) || '%'
              else 'Cancelamentos do mês: ' || round(m.cancelamentos_mes_atual * 100.0 / m.alunos_total) || '% dos alunos' end
    from public.org_churn_metrics m
    join public.organizations o on o.id = m.organization_id
   where o.status in ('ativo', 'inadimplente')
     and not coalesce(o.ficticia, false) and not o.metodo_direto
     and m.alunos_total > 0
     and (coalesce(m.constancia_pct_7d, 0) < 30 or m.cancelamentos_mes_atual * 100.0 / m.alunos_total >= 5)
  on conflict (data, fase, organization_id) where organization_id is not null do nothing;
  get diagnostics n = row_count; criados := criados + n;

  -- Mensalidade B2B: cobrança emitida, vencida e sem confirmação.
  insert into public.ronda_arkefit_itens (data, fase, organization_id, nome, telefone, motivo)
  select _data, 'mensalidade_b2b', o.id, o.nome, o.telefone, 'Mensalidade B2B vencida em ' || to_char(v.vencimento, 'DD/MM')
    from (
      select b.organization_id, min(b.vencimento) as vencimento
        from public.cobrancas_b2b b
       where b.status in ('pendente', 'atrasado') and b.vencimento < _data
       group by b.organization_id
    ) v
    join public.organizations o on o.id = v.organization_id
   where o.status <> 'cancelado'
     and not coalesce(o.ficticia, false) and not o.metodo_direto
  on conflict (data, fase, organization_id) where organization_id is not null do nothing;
  get diagnostics n = row_count; criados := criados + n;

  -- Método direto: 7, 30 e 90 dias da adesão. Só o nome, o telefone e o motivo.
  insert into public.ronda_arkefit_itens (data, fase, aluno_id, nome, telefone, motivo)
  select _data, 'metodo_direto', a.id, coalesce(p.full_name, 'Aluno do Método'), p.phone,
         'Adesão ao Método há ' || (_data - (a.metodo_arke_ativado_em at time zone 'America/Sao_Paulo')::date) || ' dias'
    from public.alunos a
    join public.organizations o on o.id = a.organization_id and o.metodo_direto
    left join public.profiles p on p.user_id = a.user_id
   where a.metodo_arke_status = 'ativo'
     and a.anonimizado_em is null
     and a.metodo_arke_ativado_em is not null
     and (_data - (a.metodo_arke_ativado_em at time zone 'America/Sao_Paulo')::date) in (7, 30, 90)
  on conflict (data, fase, aluno_id) where aluno_id is not null do nothing;
  get diagnostics n = row_count; criados := criados + n;

  -- ── Retornos agendados para hoje: vão para quem agendou ───────────────────
  insert into public.ronda_arkefit_itens (data, fase, lead_id, nome, telefone, responsavel_id, motivo)
  select distinct on (c.lead_id) _data, 'retorno', l.id,
         coalesce(case when l.frente = 'academia' then l.academia else l.nome end, l.nome, l.academia),
         l.telefone, c.criado_por, 'Retorno combinado: ' || left(c.comentario, 120)
    from public.contatos_comerciais c
    join public.leads_comerciais l on l.id = c.lead_id and l.status in ('novo', 'qualificacao', 'demonstracao', 'negociacao')
   where c.resultado = 'agendado'
     and (c.agendado_para at time zone 'America/Sao_Paulo')::date = _data
   order by c.lead_id, c.agendado_para
  on conflict (data, fase, lead_id) where lead_id is not null do nothing;
  get diagnostics n = row_count; criados := criados + n;

  insert into public.ronda_arkefit_itens (data, fase, organization_id, nome, telefone, responsavel_id, motivo)
  select distinct on (c.organization_id) _data, 'retorno', o.id, o.nome, o.telefone, c.criado_por,
         'Retorno combinado: ' || left(c.comentario, 120)
    from public.contatos_comerciais c
    join public.organizations o on o.id = c.organization_id
   where c.resultado = 'agendado'
     and (c.agendado_para at time zone 'America/Sao_Paulo')::date = _data
   order by c.organization_id, c.agendado_para
  on conflict (data, fase, organization_id) where organization_id is not null do nothing;
  get diagnostics n = row_count; criados := criados + n;

  insert into public.ronda_arkefit_itens (data, fase, aluno_id, nome, telefone, responsavel_id, motivo)
  select distinct on (c.aluno_id) _data, 'retorno', a.id, coalesce(p.full_name, 'Aluno do Método'), p.phone, c.criado_por,
         'Retorno combinado: ' || left(c.comentario, 120)
    from public.contatos_comerciais c
    join public.alunos a on a.id = c.aluno_id and a.anonimizado_em is null
    join public.organizations o on o.id = a.organization_id and o.metodo_direto
    left join public.profiles p on p.user_id = a.user_id
   where c.resultado = 'agendado'
     and (c.agendado_para at time zone 'America/Sao_Paulo')::date = _data
   order by c.aluno_id, c.agendado_para
  on conflict (data, fase, aluno_id) where aluno_id is not null do nothing;
  get diagnostics n = row_count; criados := criados + n;

  -- Itens de mais de 12 meses saem (os contatos ficam).
  delete from public.ronda_arkefit_itens where data < _data - interval '12 months';

  return criados;
end;
$$;

revoke all on function public.gerar_ronda_arkefit(date) from public, anon, authenticated;

-- A rotina: 08:20 GMT = 05:20 de Brasília, logo depois da Ronda das academias
-- (08:15 GMT).
create or replace function public.rodar_ronda_arkefit()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Sem bloco de exceção: se a geração falha, o cron marca a falha e o alerta
  -- de rotinas vê (a lição da revisão da Ronda das academias).
  perform public.gerar_ronda_arkefit(current_date);
  perform public.registrar_execucao_agendada('arke-ronda-arkefit', true);
end;
$$;

revoke all on function public.rodar_ronda_arkefit() from public, anon, authenticated;

select cron.schedule('arke-ronda-arkefit', '20 8 * * *', $cmd$select public.rodar_ronda_arkefit()$cmd$);
