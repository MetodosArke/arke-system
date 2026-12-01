set lock_timeout = '5s';

-- O repasse mensal da parceira sem conta no Asaas (Módulo Parceiro,
-- especificação de 01/12/2026, seção 4.1).
--
-- Todo mês, a partir do dia do repasse (`dia_repasse_parceira`, 10 por
-- padrão), a rotina soma, por parceira, as comissões de repasse confirmadas
-- antes do mês corrente e ainda não pagas, menos as estornadas que já tinham
-- sido pagas, mais o saldo devedor que sobrou, e cria o repasse em
-- `aguardando_aprovacao`. Zero não cria; negativo vira `saldo_devedor`, à
-- vista na tela, e entra no mês seguinte.
--
-- A rotina NUNCA transfere. O dinheiro sai só pela edge function
-- `parceira-repasse-transferir`, chamada pelo Sócio com as duas etapas, que
-- reserva o repasse aqui (`reservar_transferencia_repasse`, só a service
-- role), cria a transferência PIX no Asaas com a referência do repasse e
-- grava o id. O aviso do Asaas (`TRANSFER_DONE`, `TRANSFER_FAILED`) marca
-- pago ou falhou; falhou volta à conferência (`repasseParceira.guarda`).

-- ── 1. O repasse ────────────────────────────────────────────────────────────
create table public.repasses_parceira (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete restrict,
  -- O mês das mensalidades (primeiro dia).
  periodo date not null constraint repasses_parceira_periodo check (extract(day from periodo) = 1),
  valor numeric(10,2) not null,
  saldo_anterior numeric(10,2) not null default 0,
  status text not null constraint repasses_parceira_status check (
    status in ('aguardando_aprovacao', 'segurado', 'transferindo', 'pago', 'falhou', 'saldo_devedor')
  ),
  motivo_segurado text constraint repasses_parceira_motivo check (char_length(motivo_segurado) <= 300),
  -- O saldo devedor compensado num repasse seguinte.
  compensado_por uuid references public.repasses_parceira(id) on delete set null,
  tentativas integer not null default 0,
  autorizado_por uuid references auth.users(id) on delete set null,
  autorizado_em timestamptz,
  -- O destino no momento da autorização (a chave pode mudar depois).
  chave_pix_destino text,
  chave_pix_tipo_destino text,
  transferencia_referencia text unique,
  asaas_transfer_id text unique,
  falha_motivo text constraint repasses_parceira_falha check (char_length(falha_motivo) <= 300),
  pago_em timestamptz,
  created_at timestamptz not null default now(),
  constraint repasses_parceira_um_por_mes unique (organization_id, periodo),
  constraint repasses_parceira_valor_do_status check (
    (status = 'saldo_devedor' and valor < 0) or (status <> 'saldo_devedor' and valor > 0)
  )
);

comment on table public.repasses_parceira is
  'O repasse mensal por PIX da parceira sem conta no Asaas (20261487010000). Só sai pela edge function parceira-repasse-transferir, com a autorização do Sócio; a rotina só cria.';

create index idx_repasses_parceira_status on public.repasses_parceira (status, periodo desc);

-- Só o servidor: a parceira lê pelas funções dela; o Sócio, por repasses_para_conferencia().
alter table public.repasses_parceira enable row level security;
revoke all on public.repasses_parceira from anon, authenticated;
grant all on public.repasses_parceira to service_role;

alter table public.comissoes_parceira
  add column repasse_id uuid references public.repasses_parceira(id) on delete set null,
  add column estorno_repasse_id uuid references public.repasses_parceira(id) on delete set null;
comment on column public.comissoes_parceira.repasse_id is 'O repasse que pagou esta comissão (só forma repasse).';
comment on column public.comissoes_parceira.estorno_repasse_id is 'O repasse que descontou o estorno desta comissão, já paga antes.';

-- ── 2. O dia do repasse ─────────────────────────────────────────────────────
-- O texto de 20261390010000, com a faixa da chave nova (1 a 28: todo mês tem).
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
      ('agente_implantacao_ativo', 0, 1, true),
      ('assistente_ativo', 0, 1, true),
      ('assistente_ia', 0, 1, true),
      ('asaas_subcontas_baas', 0, 1, true),
      ('exigir_registro_metodo', 0, 1, true),
      ('vigia_ativo', 0, 1, true),
      -- Janela e prazo do aviso de catraca fora do ar (horas de Brasília, minutos).
      ('alerta_catraca_hora_inicio', 0, 23, true),
      ('alerta_catraca_hora_fim', 1, 24, true),
      ('alerta_catraca_minutos', 2, 240, true),
      -- Disco do banco contratado, em MB.
      ('limite_banco_mb', 100, 10000000, true),
      -- Dinheiro: taxa de implantação em reais; taxa do gateway em % e em reais.
      ('taxa_implantacao_referencia', 0, 100000, false),
      ('taxa_processamento_percentual', 0, 15, false),
      ('taxa_processamento_fixa', 0, 10, false),
      ('taxa_processamento_minima', 0, 20, false),
      -- O dia do mês em que a rotina cria o repasse das parceiras (Módulo Parceiro).
      ('dia_repasse_parceira', 1, 28, true)
    ) as f(chave, minimo, maximo, inteiro)
   where f.chave = _chave;
$$;

insert into public.plataforma_config (chave, valor, descricao)
values ('dia_repasse_parceira', 10, 'O dia do mês em que a rotina cria o repasse das parceiras por PIX (a transferência espera a autorização do Sócio).')
on conflict (chave) do nothing;

create or replace function public.dia_repasse_parceira()
returns integer
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((select valor::int from public.plataforma_config where chave = 'dia_repasse_parceira'), 10);
$$;
revoke execute on function public.dia_repasse_parceira() from public, anon;
grant execute on function public.dia_repasse_parceira() to authenticated, service_role;

-- ── 3. A rotina: só cria ────────────────────────────────────────────────────
create or replace function public.gerar_repasses_parceira(_hoje date default current_date)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_periodo date := (date_trunc('month', _hoje) - interval '1 month')::date;
  v_limite date := date_trunc('month', _hoje)::date;
  v_org record;
  v_pos numeric;
  v_neg numeric;
  v_saldo numeric;
  v_total numeric;
  v_id uuid;
  v_criados integer := 0;
begin
  if extract(day from _hoje) < public.dia_repasse_parceira() then
    return 0;
  end if;
  for v_org in select o.id from public.organizations o where o.parceira order by o.id loop
    if exists (select 1 from public.repasses_parceira r where r.organization_id = v_org.id and r.periodo = v_periodo) then
      continue;
    end if;
    select coalesce(sum(c.valor), 0) into v_pos from public.comissoes_parceira c
     where c.organization_id = v_org.id and c.forma = 'repasse' and c.status = 'confirmada'
       and c.repasse_id is null and c.data_pagamento < v_limite;
    select coalesce(sum(c.valor), 0) into v_neg from public.comissoes_parceira c
     where c.organization_id = v_org.id and c.forma = 'repasse' and c.status = 'estornada'
       and c.repasse_id is not null and c.estorno_repasse_id is null;
    select coalesce(sum(r.valor), 0) into v_saldo from public.repasses_parceira r
     where r.organization_id = v_org.id and r.status = 'saldo_devedor' and r.compensado_por is null;
    v_total := v_pos - v_neg + v_saldo;
    if v_total = 0 then
      continue;
    end if;

    insert into public.repasses_parceira (organization_id, periodo, valor, saldo_anterior, status)
    values (v_org.id, v_periodo, v_total, v_saldo, case when v_total > 0 then 'aguardando_aprovacao' else 'saldo_devedor' end)
    on conflict (organization_id, periodo) do nothing
    returning id into v_id;
    if v_id is null then
      continue;
    end if;
    update public.comissoes_parceira c set repasse_id = v_id
     where c.organization_id = v_org.id and c.forma = 'repasse' and c.status = 'confirmada'
       and c.repasse_id is null and c.data_pagamento < v_limite;
    update public.comissoes_parceira c set estorno_repasse_id = v_id
     where c.organization_id = v_org.id and c.forma = 'repasse' and c.status = 'estornada'
       and c.repasse_id is not null and c.repasse_id <> v_id and c.estorno_repasse_id is null;
    update public.repasses_parceira r set compensado_por = v_id
     where r.organization_id = v_org.id and r.status = 'saldo_devedor' and r.compensado_por is null and r.id <> v_id;
    v_criados := v_criados + 1;
  end loop;
  return v_criados;
end;
$$;
revoke execute on function public.gerar_repasses_parceira(date) from public, anon, authenticated;
grant execute on function public.gerar_repasses_parceira(date) to service_role;

-- Todo dia às 9h de Brasília (12h GMT); a função só cria a partir do dia do
-- repasse, uma vez por mês e parceira. Nunca transfere.
select cron.schedule('arke-repasses-parceira', '0 12 * * *', $cmd$select public.gerar_repasses_parceira()$cmd$);

-- ── 4. A conferência do Sócio ───────────────────────────────────────────────
-- O valor de um repasse, recontado das comissões ligadas a ele.
create or replace function public.valor_recontado_repasse(_repasse_id uuid)
returns numeric
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((select sum(c.valor) from public.comissoes_parceira c where c.repasse_id = _repasse_id), 0)
       - coalesce((select sum(c.valor) from public.comissoes_parceira c where c.estorno_repasse_id = _repasse_id), 0)
       + coalesce((select r.saldo_anterior from public.repasses_parceira r where r.id = _repasse_id), 0);
$$;
revoke execute on function public.valor_recontado_repasse(uuid) from public, anon, authenticated;
grant execute on function public.valor_recontado_repasse(uuid) to service_role;

create or replace function public.repasses_para_conferencia()
returns table (
  id uuid, organization_id uuid, parceira text, periodo date, valor numeric, saldo_anterior numeric,
  status text, motivo_segurado text, falha_motivo text, tentativas integer,
  chave_pix text, chave_pix_tipo text, autorizado_em timestamptz, pago_em timestamptz,
  itens jsonb
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.has_role(auth.uid(), 'superadmin') then
    raise exception 'Só o Sócio da ArkeFit confere os repasses das parceiras.' using errcode = '42501';
  end if;
  return query
    select r.id, r.organization_id, o.nome, r.periodo, r.valor, r.saldo_anterior, r.status, r.motivo_segurado, r.falha_motivo,
           r.tentativas,
           coalesce(r.chave_pix_destino, o.chave_pix_parceira), coalesce(r.chave_pix_tipo_destino, o.chave_pix_tipo_parceira),
           r.autorizado_em, r.pago_em,
           coalesce((
             select jsonb_agg(jsonb_build_object(
                      'indicado', coalesce((select l.nome from public.leads_comerciais l where l.aluno_id = c.aluno_id limit 1), 'Indicado'),
                      'mensalidade', c.valor_mensalidade, 'percentual', c.percentual,
                      'valor', case when c.estorno_repasse_id = r.id then -c.valor else c.valor end,
                      'data', c.data_pagamento, 'estorno', c.estorno_repasse_id = r.id)
                    order by c.data_pagamento)
               from public.comissoes_parceira c
              where c.repasse_id = r.id or c.estorno_repasse_id = r.id
           ), '[]'::jsonb)
      from public.repasses_parceira r
      join public.organizations o on o.id = r.organization_id
     where r.status <> 'pago' or r.pago_em > now() - interval '120 days'
     order by r.periodo desc, o.nome;
end;
$$;
revoke execute on function public.repasses_para_conferencia() from public, anon;
grant execute on function public.repasses_para_conferencia() to authenticated;

create or replace function public.segurar_repasse_parceira(_repasse_id uuid, _motivo text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_motivo text := nullif(left(btrim(coalesce(_motivo, '')), 300), '');
  v_rep public.repasses_parceira%rowtype;
begin
  if not public.has_role(auth.uid(), 'superadmin') then
    raise exception 'Só o Sócio da ArkeFit segura um repasse.' using errcode = '42501';
  end if;
  if v_motivo is null then
    raise exception 'Diga o motivo de segurar o repasse: a parceira vê.' using errcode = '22023';
  end if;
  update public.repasses_parceira set status = 'segurado', motivo_segurado = v_motivo
   where id = _repasse_id and status in ('aguardando_aprovacao', 'falhou', 'segurado')
  returning * into v_rep;
  if v_rep.id is null then
    raise exception 'Este repasse não está em conferência.' using errcode = 'P0001';
  end if;
  perform public.registrar_auditoria(auth.uid(), 'parceira.repasse_segurado', 'repasses_parceira', _repasse_id,
    (select o.nome from public.organizations o where o.id = v_rep.organization_id),
    jsonb_build_object('valor', v_rep.valor, 'periodo', v_rep.periodo, 'motivo', v_motivo));
end;
$$;
revoke execute on function public.segurar_repasse_parceira(uuid, text) from public, anon;
grant execute on function public.segurar_repasse_parceira(uuid, text) to authenticated;

-- ── 5. A transferência (só a service role, pela edge function do Sócio) ─────
-- Reserva o repasse para uma transferência: confere de novo o valor contra as
-- comissões e contra o que o Sócio viu na tela, trava o destino e passa a
-- `transferindo`. Uma reserva por vez: o segundo pedido acha `transferindo` e
-- é recusado. A referência leva a tentativa: depois de uma falha, a nova
-- transferência tem referência nova; nunca duas vivas para o mesmo repasse.
create or replace function public.reservar_transferencia_repasse(_repasse_id uuid, _valor_conferido numeric, _ator uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_rep public.repasses_parceira%rowtype;
  v_org public.organizations%rowtype;
  v_ref text;
begin
  if _ator is null or not exists (select 1 from public.user_roles ur where ur.user_id = _ator and ur.role = 'superadmin') then
    raise exception 'Só o Sócio da ArkeFit autoriza a transferência.' using errcode = '42501';
  end if;
  select * into v_rep from public.repasses_parceira where id = _repasse_id for update;
  if v_rep.id is null then
    raise exception 'Repasse não encontrado.' using errcode = 'P0002';
  end if;
  if v_rep.status not in ('aguardando_aprovacao', 'segurado', 'falhou') then
    raise exception 'Este repasse já está em transferência ou pago: nada foi feito.' using errcode = 'P0001';
  end if;
  if public.valor_recontado_repasse(v_rep.id) <> v_rep.valor then
    raise exception 'O valor do repasse não bate com as comissões. Nada foi transferido; fale com a equipe técnica.' using errcode = 'P0001';
  end if;
  if round(_valor_conferido, 2) is distinct from v_rep.valor then
    raise exception 'O valor conferido na tela não é o do repasse. Recarregue e confira de novo.' using errcode = 'P0001';
  end if;
  select * into v_org from public.organizations where id = v_rep.organization_id;
  if v_org.chave_pix_parceira is null then
    raise exception 'A parceira não tem chave PIX cadastrada.' using errcode = 'P0001';
  end if;

  v_ref := 'repasse:' || v_rep.id || ':' || (v_rep.tentativas + 1);
  update public.repasses_parceira
     set status = 'transferindo', tentativas = tentativas + 1, autorizado_por = _ator, autorizado_em = now(),
         chave_pix_destino = v_org.chave_pix_parceira, chave_pix_tipo_destino = v_org.chave_pix_tipo_parceira,
         transferencia_referencia = v_ref, asaas_transfer_id = null, falha_motivo = null
   where id = v_rep.id;

  perform public.registrar_auditoria(_ator, 'parceira.repasse_autorizado', 'repasses_parceira', v_rep.id, v_org.nome,
    jsonb_build_object('valor', v_rep.valor, 'periodo', v_rep.periodo, 'referencia', v_ref,
                       'destino_tipo', v_org.chave_pix_tipo_parceira, 'destino_final', right(v_org.chave_pix_parceira, 4)));

  return jsonb_build_object('referencia', v_ref, 'valor', v_rep.valor, 'periodo', v_rep.periodo,
                            'chave', v_org.chave_pix_parceira, 'tipo', v_org.chave_pix_tipo_parceira,
                            'status_parceira', v_org.status, 'parceira', v_org.nome);
end;
$$;
revoke execute on function public.reservar_transferencia_repasse(uuid, numeric, uuid) from public, anon, authenticated;
grant execute on function public.reservar_transferencia_repasse(uuid, numeric, uuid) to service_role;

-- O resultado do pedido ao Asaas: o id da transferência, ou a falha (que volta à conferência).
create or replace function public.registrar_transferencia_repasse(_repasse_id uuid, _referencia text, _transfer_id text, _falha text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if _transfer_id is not null then
    update public.repasses_parceira set asaas_transfer_id = _transfer_id
     where id = _repasse_id and transferencia_referencia = _referencia and status = 'transferindo';
  else
    update public.repasses_parceira set status = 'falhou', falha_motivo = left(coalesce(_falha, 'Falha no Asaas.'), 300)
     where id = _repasse_id and transferencia_referencia = _referencia and status = 'transferindo';
  end if;
  if not found then
    raise exception 'O repasse não estava reservado para esta transferência.' using errcode = 'P0001';
  end if;
end;
$$;
revoke execute on function public.registrar_transferencia_repasse(uuid, text, text, text) from public, anon, authenticated;
grant execute on function public.registrar_transferencia_repasse(uuid, text, text, text) to service_role;

-- O aviso do Asaas sobre a transferência (o webhook, com exigir).
create or replace function public.atualizar_repasse_por_transferencia(_transfer_id text, _evento text, _motivo text default null)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
begin
  if _evento = 'TRANSFER_DONE' then
    update public.repasses_parceira set status = 'pago', pago_em = now()
     where asaas_transfer_id = _transfer_id and status = 'transferindo' returning id into v_id;
    return case when v_id is null then 'repasse_sem_mudanca' else 'repasse_pago' end;
  elsif _evento in ('TRANSFER_FAILED', 'TRANSFER_CANCELLED', 'TRANSFER_BLOCKED') then
    update public.repasses_parceira set status = 'falhou', falha_motivo = left(coalesce(_motivo, _evento), 300)
     where asaas_transfer_id = _transfer_id and status = 'transferindo' returning id into v_id;
    return case when v_id is null then 'repasse_sem_mudanca' else 'repasse_falhou' end;
  end if;
  return 'transferencia_ignorada';
end;
$$;
revoke execute on function public.atualizar_repasse_por_transferencia(text, text, text) from public, anon, authenticated;
grant execute on function public.atualizar_repasse_por_transferencia(text, text, text) to service_role;

-- ── 6. Os ganhos que a parceira vê ──────────────────────────────────────────
create or replace function public.ganhos_da_parceira(_organization_id uuid)
returns table (
  id uuid, indicado text, data_pagamento date, valor_mensalidade numeric, percentual numeric, valor numeric,
  status text, forma text, situacao text, previsto_em date, pago_em date, motivo text
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_dia integer := public.dia_repasse_parceira();
begin
  if not public.gestao_da_parceira(_organization_id) then
    raise exception 'Só a gestão da academia parceira vê os ganhos dela.' using errcode = '42501';
  end if;
  return query
    select c.id,
           coalesce((select l.nome from public.leads_comerciais l where l.aluno_id = c.aluno_id and l.parceira_id = _organization_id limit 1), 'Indicado'),
           c.data_pagamento, c.valor_mensalidade, c.percentual, c.valor, c.status, c.forma,
           case
             when c.status = 'estornada' then 'estornada'
             when c.forma = 'split' then 'pago_no_split'
             when r.id is null then 'a_receber'
             when r.status = 'pago' then 'pago'
             when r.status = 'segurado' then 'segurado'
             else 'em_conferencia'
           end,
           case when c.forma = 'repasse' and r.id is null and c.status = 'confirmada'
                then (date_trunc('month', c.data_pagamento) + interval '1 month' + make_interval(days => v_dia - 1))::date end,
           (r.pago_em at time zone 'America/Sao_Paulo')::date,
           case when r.status = 'segurado' then r.motivo_segurado end
      from public.comissoes_parceira c
      left join public.repasses_parceira r on r.id = c.repasse_id
     where c.organization_id = _organization_id
    union all
    -- O saldo devedor (estorno de um mês já pago maior que o mês seguinte): à vista.
    select r.id, 'Saldo a compensar (estornos)', r.periodo, null::numeric, null::numeric, r.valor, 'saldo_devedor', 'repasse',
           case when r.compensado_por is null then 'saldo_devedor' else 'compensado' end, null::date, null::date, null::text
      from public.repasses_parceira r
     where r.organization_id = _organization_id and r.status = 'saldo_devedor'
    order by 3 desc;
end;
$$;
revoke execute on function public.ganhos_da_parceira(uuid) from public, anon;
grant execute on function public.ganhos_da_parceira(uuid) to authenticated;
