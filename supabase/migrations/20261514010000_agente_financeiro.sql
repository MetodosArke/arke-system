-- O agente financeiro, etapa 1: observa e avisa (16/12/2026).
--
--   1. a troca do preço de um plano B2B vai à auditoria (não ia);
--   2. o interruptor, que nasce desligado;
--   3. a memória do que já foi avisado;
--   4. o que pede ação no dinheiro da ArkeFit, definido uma vez só em
--      `situacao_financeira_itens()`, com o texto de cada item: a tela (por
--      `situacao_financeira()`) e o e-mail do agente leem dela;
--   5. o resumo da semana, a rodada e a rotina.
--
-- O agente só lê o dinheiro e só fala com os sócios.
-- Desenho: docs/superpowers/specs/2026-12-16-agente-financeiro-design.md.
set lock_timeout = '5s';

-- ---------------------------------------------------------------------------
-- 1. O preço do plano na auditoria
-- ---------------------------------------------------------------------------
create or replace function public.auditar_preco_do_plano()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'UPDATE' and new.valor_mensal is not distinct from old.valor_mensal
     and new.limite_alunos is not distinct from old.limite_alunos and new.plano = old.plano then
    return null;
  end if;
  perform public.registrar_auditoria(auth.uid(), 'preco_plano.alterado', 'planos_b2b_precos', null, null,
    jsonb_build_object(
      'plano', case when tg_op = 'DELETE' then old.plano else new.plano end,
      'valor_mensal', jsonb_build_object('de', case when tg_op <> 'INSERT' then old.valor_mensal end,
                                         'para', case when tg_op <> 'DELETE' then new.valor_mensal end),
      'limite_alunos', jsonb_build_object('de', case when tg_op <> 'INSERT' then old.limite_alunos end,
                                          'para', case when tg_op <> 'DELETE' then new.limite_alunos end)));
  return null;
end;
$$;
revoke execute on function public.auditar_preco_do_plano() from public, anon, authenticated;

drop trigger if exists trg_auditar_preco_do_plano on public.planos_b2b_precos;
create trigger trg_auditar_preco_do_plano
  after insert or update or delete on public.planos_b2b_precos
  for each row execute function public.auditar_preco_do_plano();

-- ---------------------------------------------------------------------------
-- 2. O interruptor
-- ---------------------------------------------------------------------------
create or replace function public.faixa_plataforma_config(_chave text)
returns table (minimo numeric, maximo numeric, inteiro boolean)
language sql
immutable
set search_path = public
as $$
  select f.minimo, f.maximo, f.inteiro
    from (values
      -- Interruptores: 0 desligado, 1 ligado.
      ('agente_comercial_ativo', 0::numeric, 1::numeric, true),
      ('agente_comercial_ia', 0, 1, true),
      ('agente_comercial_outras_origens', 0, 1, true),
      ('agente_financeiro_ativo', 0, 1, true),
      ('agente_implantacao_ativo', 0, 1, true),
      ('assistente_ativo', 0, 1, true),
      ('assistente_ia', 0, 1, true),
      ('asaas_subcontas_baas', 0, 1, true),
      ('exigir_registro_metodo', 0, 1, true),
      ('vigia_ativo', 0, 1, true),
      -- A estimativa da composição corporal aparece para a pessoa (depois da calibração).
      ('estimativa_corporal_visivel', 0, 1, true),
      -- Janela e prazo do aviso de catraca fora do ar (horas de Brasília, minutos).
      ('alerta_catraca_hora_inicio', 0, 23, true),
      ('alerta_catraca_hora_fim', 1, 24, true),
      ('alerta_catraca_minutos', 2, 240, true),
      -- Disco do banco contratado, em MB.
      ('limite_banco_mb', 100, 10000000, true),
      -- Dinheiro: taxa de implantação em reais.
      ('taxa_implantacao_referencia', 0, 100000, false),
      -- O dia do mês em que a rotina cria o repasse das parceiras (Módulo Parceiro).
      ('dia_repasse_parceira', 1, 28, true)
    ) as f(chave, minimo, maximo, inteiro)
   where f.chave = _chave;
$$;

insert into public.plataforma_config (chave, valor, descricao) values
  ('agente_financeiro_ativo', 0, 'Liga (1) ou desliga (0) o agente financeiro, que confere o dinheiro da ArkeFit todo dia e avisa os sócios por e-mail.')
on conflict (chave) do nothing;

create or replace function public.definir_agente_financeiro(_ativo boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not coalesce(public.has_role(auth.uid(), 'superadmin'), false) then
    raise exception 'Só um sócio da ArkeFit liga o agente financeiro.' using errcode = '42501';
  end if;
  -- A auditoria sai do gatilho de plataforma_config.
  update public.plataforma_config
     set valor = case when _ativo then 1 else 0 end, updated_at = now(), updated_by = auth.uid()
   where chave = 'agente_financeiro_ativo';
  if not found then
    raise exception 'O interruptor do agente financeiro não existe.' using errcode = 'P0002';
  end if;
end;
$$;
revoke execute on function public.definir_agente_financeiro(boolean) from public, anon;
grant execute on function public.definir_agente_financeiro(boolean) to authenticated;

-- ---------------------------------------------------------------------------
-- 3. A memória do agente
-- ---------------------------------------------------------------------------
create table public.agente_financeiro_itens (
  chave text primary key,
  visto_desde timestamptz not null default now(),
  avisado_em timestamptz,
  -- O dia do lembrete que já saiu: se o prazo mudar, o novo prazo lembra de novo.
  lembrado_para date
);
create table public.agente_financeiro_envios (
  id uuid primary key default gen_random_uuid(),
  enviado_em timestamptz not null default now(),
  novidades integer not null default 0,
  lembretes integer not null default 0,
  resumo boolean not null default false
);
comment on table public.agente_financeiro_itens is
  'O que o agente financeiro já viu e avisou. O item que se resolve sai daqui, e avisa de novo se voltar. Só o servidor.';
comment on table public.agente_financeiro_envios is
  'Cada e-mail do agente financeiro aos sócios: quando saiu e quanto levou. Sem conteúdo nem destinatário. Só o servidor.';
alter table public.agente_financeiro_itens enable row level security;
alter table public.agente_financeiro_envios enable row level security;
revoke all on public.agente_financeiro_itens, public.agente_financeiro_envios from anon, authenticated;
grant all on public.agente_financeiro_itens, public.agente_financeiro_envios to service_role;

-- ---------------------------------------------------------------------------
-- 4. O que pede ação: a definição única
-- ---------------------------------------------------------------------------
-- `quem` pode ser o nome de uma parceira pessoa física: só a tela mostra.
-- `lembrar_em`: o dia em que o item, já avisado, merece um segundo aviso.
create or replace function public.situacao_financeira_itens()
returns table (chave text, tipo text, titulo text, categoria text, grave boolean, quem text, organization_id uuid,
               houve text, risco text, passo text, valor numeric, desde date, prazo date, lembrar_em date,
               avisar boolean, pendencia jsonb)
language sql
stable
security definer
set search_path = public
as $$
  with clientes as (
    -- As mesmas academias da lista do Financeiro (src/lib/financeiroArkefit.ts).
    select o.id, o.nome, coalesce(o.valor_mensal_b2b, p.valor_mensal) as mensalidade
      from public.organizations o
      left join public.planos_b2b_precos p on p.plano = o.plano_b2b
     where not o.ficticia and not coalesce(o.parceira, false) and not coalesce(o.metodo_direto, false)
       and o.status not in ('cancelado', 'trial')
  ),
  -- A última leitura do extrato de cada conta (a da ArkeFit é a sem organização).
  ultimas as (
    select distinct on (c.organization_id) c.organization_id, c.situacao, c.executada_em
      from public.razao_conciliacoes c
     where c.executada_em > now() - interval '3 days'
     order by c.organization_id, c.executada_em desc
  ),
  avisos as (
    select count(*)::int as quantos, min(e.created_at)::date as primeiro, max(e.created_at)::date as ultimo
      from public.asaas_webhook_events e
     where e.erro is not null and e.created_at > now() - interval '7 days'
  )
  -- Dívida é só a cobrança emitida e vencida sem confirmação, e o bloqueio
  -- começa no 8º dia, como em organizacao_inadimplente_b2b().
  select 'b2b:' || c.id, 'mensalidade', 'Mensalidade atrasada', 'Inadimplência', true, cl.nome, cl.id,
         'A mensalidade venceu em ' || to_char(v.dia, 'DD/MM') || ' e o Asaas não confirmou o pagamento.',
         case when current_date - v.dia > 7 then 'O painel da equipe já está bloqueado; o atendimento no balcão continua.'
              when current_date - v.dia = 7 then 'Hoje é o último dia antes do bloqueio do painel da equipe.'
              else 'O painel da equipe bloqueia em ' || to_char(v.dia + 8, 'DD/MM') || '; o atendimento no balcão continua.' end,
         'Falar com a academia e mandar o link da fatura.',
         c.valor, v.dia + 1, v.dia + 7, v.dia + 7, true, null::jsonb
    from public.cobrancas_b2b c
    join clientes cl on cl.id = c.organization_id
    cross join lateral (select coalesce(c.vencimento, c.created_at::date) as dia) v
   where c.status in ('pendente', 'atrasado') and v.dia < current_date
  union all
  select 'avisos:' || a.ultimo, 'aviso_asaas',
         case when a.quantos = 1 then '1 aviso de pagamento falhou' else a.quantos || ' avisos de pagamento falharam' end,
         'Aviso do Asaas', true, null, null,
         'O Asaas avisou de uma cobrança, e o sistema não conseguiu registrar.',
         'Um pagamento confirmado pode não ter entrado.',
         'Abrir Webhooks e rotinas e ver o erro do aviso.',
         null, a.primeiro, null, null, true, null
    from avisos a where a.quantos > 0
  union all
  select 'pendencia:' || p.id, 'pendencia',
         case p.tipo when 'diferenca' then 'Diferença na conciliação' when 'sem_origem' then 'Movimento sem origem'
                     when 'falha_lancamento' then 'Falha de lançamento' when 'disputa' then 'Chargeback' else p.tipo end,
         'Conciliação', p.prazo < current_date, coalesce(o.nome, 'ArkeFit'), p.organization_id,
         rtrim(p.motivo, '. ') || '.',
         case p.tipo when 'disputa' then 'Sem resposta no prazo, o valor volta para quem contestou.'
                     when 'falha_lancamento' then 'Os saldos ficam errados até o lançamento entrar.'
                     else 'O mês pode fechar com o saldo errado.' end,
         case p.tipo when 'disputa' then 'Responder à contestação no painel do Asaas, com os comprovantes.'
                     when 'sem_origem' then 'Achar o movimento no extrato do Asaas e registrar o que ele é em Resolver.'
                     when 'falha_lancamento' then 'Pedir a correção a quem cuida do sistema e registrar em Resolver.'
                     else 'Comparar com a fatura no Asaas e registrar o desfecho em Resolver.' end
           || coalesce(' Ação assumida: ' || rtrim(p.acao, '. ') || '.', ''),
         p.centavos / 100.0, p.criada_em::date, p.prazo, p.prazo + 1, true, to_jsonb(p)
    from public.razao_pendencias p
    left join public.organizations o on o.id = p.organization_id
   where p.fechada_em is null
  union all
  -- O segurado foi decisão de um sócio: fica na tela, sem aviso.
  select 'repasse:' || r.id || ':' || r.status, 'repasse',
         case r.status when 'falhou' then 'Repasse que falhou' when 'segurado' then 'Repasse segurado' else 'Repasse para autorizar' end,
         'Repasse', r.status = 'falhou', o.nome, r.organization_id,
         case r.status when 'falhou' then 'A transferência à parceira não saiu ou voltou'
                       when 'segurado' then 'Um sócio segurou este repasse'
                       else 'A rotina somou as comissões da parceira' end || ' (' || to_char(r.periodo, 'MM/YYYY') || ').',
         'A parceira não recebe até a autorização.',
         case r.status when 'falhou' then 'Conferir a chave PIX com a parceira e autorizar de novo.'
                       else 'Conferir o detalhe e autorizar em Repasses das parceiras.' end,
         r.valor, r.created_at::date, null, null, r.status <> 'segurado', null
    from public.repasses_parceira r
    join public.organizations o on o.id = r.organization_id
   where r.status in ('aguardando_aprovacao', 'segurado', 'falhou')
  union all
  select 'conciliacao:parada', 'conciliacao', 'A conciliação não rodou', 'Conciliação', true, 'ArkeFit', null,
         'O extrato do Asaas não é conferido com o sistema há mais de 26 horas.',
         'Uma diferença pode passar sem ninguém ver.',
         'Abrir Webhooks e rotinas e ver a reconciliação com o Asaas.',
         null, null, null, null, true, null
   where not exists (select 1 from public.razao_conciliacoes c
                      where c.organization_id is null and c.executada_em > now() - interval '26 hours')
  union all
  select 'conciliacao:erro:' || coalesce(u.organization_id::text, 'arkefit'), 'conciliacao', 'A conciliação deu erro', 'Conciliação', true,
         coalesce(o.nome, 'ArkeFit'), u.organization_id,
         'A leitura do extrato desta conta no Asaas falhou.',
         'Uma diferença pode passar sem ninguém ver.',
         case when u.organization_id is null then 'Abrir Webhooks e rotinas e ver a reconciliação com o Asaas.'
              else 'Conferir se a chave do Asaas da academia ainda vale.' end,
         null, u.executada_em::date, null, null, true, null
    from ultimas u
    left join public.organizations o on o.id = u.organization_id
   where u.situacao = 'erro'
  union all
  select 'sem_cobranca:' || cl.id, 'sem_cobranca', 'Mensalidade sem cobrança', 'Cobrança', false, cl.nome, cl.id,
         'A academia tem mensalidade definida, e nenhuma cobrança foi emitida.',
         'A ArkeFit atende sem receber.',
         'Criar a assinatura na ficha da academia, ou deixar a mensalidade em zero se ela não paga.',
         cl.mensalidade, null, null, null, true, null
    from clientes cl
   where cl.mensalidade > 0
     and not exists (select 1 from public.cobrancas_b2b c
                      where c.organization_id = cl.id and c.status in ('pendente', 'atrasado', 'confirmado'))
$$;
revoke execute on function public.situacao_financeira_itens() from public, anon, authenticated;
grant execute on function public.situacao_financeira_itens() to service_role;

-- A tela: a área Financeiro, com as duas etapas. O repasse, só o Sócio.
create or replace function public.situacao_financeira()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_socio boolean;
begin
  if not coalesce(public.acesso_arkefit('financeiro'), false) then
    raise exception 'Acesso restrito à equipe da ArkeFit.' using errcode = '42501';
  end if;
  v_socio := coalesce(public.has_role(auth.uid(), 'superadmin'), false);
  return jsonb_build_object(
    'itens', coalesce((
      select jsonb_agg(to_jsonb(i) - 'lembrar_em' - 'avisar' order by i.grave desc, i.prazo nulls last, i.desde, i.chave)
        from public.situacao_financeira_itens() i
       where v_socio or i.tipo <> 'repasse'), '[]'::jsonb),
    'conciliacao', (
      select jsonb_build_object('executada_em', c.executada_em, 'situacao', c.situacao)
        from public.razao_conciliacoes c where c.organization_id is null order by c.executada_em desc limit 1),
    'agente', jsonb_build_object(
      'ativo', coalesce((select c.valor = 1 from public.plataforma_config c where c.chave = 'agente_financeiro_ativo'), false),
      'conferiu_em', (select e.ultima_ok from public.execucoes_agendadas e where e.nome = 'agente-financeiro'),
      'avisou_em', (select max(e.enviado_em) from public.agente_financeiro_envios e)));
end;
$$;
revoke execute on function public.situacao_financeira() from public, anon;
grant execute on function public.situacao_financeira() to authenticated;

-- ---------------------------------------------------------------------------
-- 5. O resumo da semana (os 7 dias completos até ontem)
-- ---------------------------------------------------------------------------
create or replace function public.agente_financeiro_resumo()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  with janela as (select current_date - 7 as de, current_date - 1 as ate),
  metodo as (
    select coalesce(sum(coalesce(p.valor_repasse_arke, 0) - coalesce(p.taxa_gateway, 0)), 0) as v
      from public.pagamentos p, janela j
     where p.status = 'confirmado' and p.data_pagamento between j.de and j.ate and not public.organizacao_ficticia(p.organization_id)
  ),
  b2b as (
    select coalesce(sum(c.valor - coalesce(c.taxa_gateway, 0)), 0) as v
      from public.cobrancas_b2b c, janela j
     where c.status = 'confirmado' and c.data_pagamento between j.de and j.ate and not public.organizacao_ficticia(c.organization_id)
  ),
  a_vencer as (
    select count(*) as n, coalesce(sum(c.valor), 0) as v
      from public.cobrancas_b2b c join public.organizations o on o.id = c.organization_id
     where c.status = 'pendente' and c.vencimento between current_date and current_date + 6
       and not o.ficticia and o.status not in ('cancelado', 'trial')
  ),
  itens as materialized (select * from public.situacao_financeira_itens())
  select jsonb_build_object(
    'de', j.de, 'ate', j.ate,
    'metodo', metodo.v, 'mensalidades', b2b.v,
    'a_vencer', jsonb_build_object('quantos', a_vencer.n, 'valor', a_vencer.v),
    'em_atraso', (select jsonb_build_object('quantos', count(*), 'valor', coalesce(sum(i.valor), 0)) from itens i where i.tipo = 'mensalidade'),
    'repasses', (select jsonb_build_object('quantos', count(*), 'valor', coalesce(sum(i.valor), 0)) from itens i where i.tipo = 'repasse'),
    'pendencias_abertas', (select count(*) from itens i where i.tipo = 'pendencia'),
    'pendencias_resolvidas', (select count(*) from public.razao_pendencias p where p.fechada_em::date between j.de and j.ate),
    'mudancas', coalesce((
      select jsonb_agg(jsonb_build_object('acao', a.acao, 'academia', a.organizacao_nome, 'detalhes', a.detalhes, 'por', a.ator_email)
                       order by a.created_at)
        from public.auditoria_acoes_sensiveis a
       where a.created_at::date between j.de and j.ate
         and (a.acao in ('preco_plano.alterado', 'organizacao.mensalidade_b2b_definida', 'mensalidade_b2b.valor_alterado',
                         'organizacao.taxa_implantacao', 'repasse_metodo.definido', 'repasse_metodo.excecao_definida',
                         'repasse_metodo.referencia_aplicada')
              or (a.acao = 'organizacao.alterada' and a.detalhes ? 'plano_b2b')
              or (a.acao = 'configuracao.alterada'
                  and a.detalhes ->> 'chave' in ('taxa_implantacao_referencia', 'dia_repasse_parceira', 'asaas_subcontas_baas', 'agente_financeiro_ativo')))
         and not exists (select 1 from public.organizations o
                          where o.ficticia and (o.id = a.entidade_id or o.nome = a.organizacao_nome))), '[]'::jsonb))
    from janela j, metodo, b2b, a_vencer
$$;
revoke execute on function public.agente_financeiro_resumo() from public, anon, authenticated;
grant execute on function public.agente_financeiro_resumo() to service_role;

-- ---------------------------------------------------------------------------
-- 6. A rodada do agente
-- ---------------------------------------------------------------------------
-- Prepara o e-mail do dia: o que é novo, o que merece lembrete e, na segunda,
-- o resumo. Não marca nada como avisado: isso é só depois do envio, e por isso
-- a falha do e-mail não perde aviso.
create or replace function public.agente_financeiro_preparar()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_resumo boolean;
  v_saida jsonb;
begin
  if not coalesce((select c.valor = 1 from public.plataforma_config c where c.chave = 'agente_financeiro_ativo'), false) then
    return jsonb_build_object('ativo', false);
  end if;

  -- O que se resolveu sai da memória e avisa de novo se voltar.
  delete from public.agente_financeiro_itens m
   where not exists (select 1 from public.situacao_financeira_itens() i where i.chave = m.chave);
  insert into public.agente_financeiro_itens (chave)
  select i.chave from public.situacao_financeira_itens() i where i.avisar
  on conflict (chave) do nothing;

  -- Sai na segunda. Se o envio da segunda falhou, sai no dia seguinte; quem
  -- liga o agente no meio da semana espera a próxima segunda.
  v_resumo := not exists (select 1 from public.agente_financeiro_envios e
                           where e.resumo and e.enviado_em >= date_trunc('week', now()))
              and (extract(isodow from current_date) = 1 or exists (select 1 from public.agente_financeiro_envios e where e.resumo));

  select jsonb_build_object(
    'ativo', true,
    'novidades', coalesce(jsonb_agg(x.item order by x.ordem) filter (where x.motivo = 'novo'), '[]'::jsonb),
    'lembretes', coalesce(jsonb_agg(x.item order by x.ordem) filter (where x.motivo = 'lembrete'), '[]'::jsonb),
    'continuam', count(*) filter (where x.motivo is null))
    into v_saida
    from (
      select row_number() over (order by i.grave desc, i.prazo nulls last, i.chave) as ordem,
             case when not i.avisar then null
                  when m.avisado_em is null then 'novo'
                  when i.lembrar_em <= current_date and m.lembrado_para is distinct from i.lembrar_em then 'lembrete' end as motivo,
             jsonb_build_object('chave', i.chave, 'titulo', i.titulo, 'houve', i.houve, 'risco', i.risco, 'passo', i.passo, 'valor', i.valor,
                                'quem', case when i.tipo <> 'repasse' then i.quem end) as item
        from public.situacao_financeira_itens() i
        left join public.agente_financeiro_itens m on m.chave = i.chave
    ) x;
  return v_saida || jsonb_build_object('resumo', case when v_resumo then public.agente_financeiro_resumo() end);
end;
$$;
revoke execute on function public.agente_financeiro_preparar() from public, anon, authenticated;
grant execute on function public.agente_financeiro_preparar() to service_role;

-- Depois do envio: marca o que saiu no e-mail.
create or replace function public.agente_financeiro_registrar_envio(_novas text[], _lembretes text[], _resumo boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.agente_financeiro_itens m
     set avisado_em = coalesce(m.avisado_em, now()),
         -- O item que já nasce no prazo do lembrete não volta no dia seguinte.
         lembrado_para = case when i.lembrar_em <= current_date then i.lembrar_em else m.lembrado_para end
    from public.situacao_financeira_itens() i
   where i.chave = m.chave and m.chave = any (_novas || _lembretes);
  insert into public.agente_financeiro_envios (novidades, lembretes, resumo)
  values (cardinality(_novas), cardinality(_lembretes), _resumo);
end;
$$;
revoke execute on function public.agente_financeiro_registrar_envio(text[], text[], boolean) from public, anon, authenticated;
grant execute on function public.agente_financeiro_registrar_envio(text[], text[], boolean) to service_role;

-- Às 9h30 de Brasília: depois da conciliação (1h30) e dos repasses (9h).
select cron.schedule(
  'arke-agente-financeiro',
  '30 12 * * *',
  $cron$
    select net.http_post(
      url := 'https://lzyxqjibkfblrrjboylp.supabase.co/functions/v1/agente-financeiro',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'x-alerta-token', (select decrypted_secret from vault.decrypted_secrets where name = 'alerta_rotinas_token')
      ),
      body := '{}'::jsonb,
      timeout_milliseconds := 60000
    );
  $cron$
);
