set lock_timeout = '5s';

-- Motor de pagamentos, degrau 3: backoffice financeiro
-- (spec docs/superpowers/specs/2026-12-14-backoffice-financeiro-design.md).
--
--   1. contas novas: transferencias, despesas_provedor, ajustes_conciliacao;
--   2. movimentos do extrato que não são cobrança (transferência, tarifa) lançados;
--   3. razao_pendencias, com ciclo completo, abertas pela conciliação e pelo chargeback;
--   4. as RPCs da área Financeiro: assumir, fechar e ajustar;
--   5. a leitura: saldos por conta e o balancete do mês.

-- ── 1. Plano de contas ──────────────────────────────────────────────────────
create or replace function public.razao_conta(p_org uuid, p_tipo text) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_id uuid;
  v_natureza text;
  v_recurso text := case when p_org is null then 'proprio' else 'cliente' end;
  v_provedor text;
begin
  v_natureza := case
    when p_tipo in ('a_receber', 'saldo_provedor', 'caixa_fora_provedor', 'repasse_a_receber', 'transferencias') then 'ativo'
    when p_tipo in ('taxas_provedor', 'despesas_provedor', 'ajustes_conciliacao') then 'despesa'
    when p_tipo like 'receita\_%' then 'receita'
    else null end;
  if v_natureza is null then
    raise exception 'tipo de conta do razão desconhecido: %', p_tipo using errcode = 'P0001';
  end if;
  v_provedor := case when p_tipo in ('saldo_provedor', 'taxas_provedor', 'despesas_provedor') then 'asaas' end;

  select id into v_id from public.razao_contas
   where organization_id is not distinct from p_org and tipo = p_tipo and provedor is not distinct from v_provedor;
  if v_id is null then
    insert into public.razao_contas (organization_id, tipo, natureza, recurso, provedor)
    values (p_org, p_tipo, v_natureza, v_recurso, v_provedor)
    on conflict (organization_id, tipo, provedor) do nothing
    returning id into v_id;
    if v_id is null then
      select id into v_id from public.razao_contas
       where organization_id is not distinct from p_org and tipo = p_tipo and provedor is not distinct from v_provedor;
    end if;
  end if;
  return v_id;
end $$;

alter table public.razao_lancamentos drop constraint razao_lancamentos_origem_tabela_check;
alter table public.razao_lancamentos add constraint razao_lancamentos_origem_tabela_check
  check (origem_tabela in ('mensalidades', 'cobrancas_avulsas', 'pagamentos', 'cobrancas_b2b', 'extrato', 'razao_pendencias'));
alter table public.razao_lancamentos drop constraint razao_lancamentos_evento_check;
alter table public.razao_lancamentos add constraint razao_lancamentos_evento_check
  check (evento in ('emitida', 'confirmada', 'estornada', 'cancelada', 'taxa_ajuste', 'ajuste_conciliacao', 'transferencia', 'tarifa'));

-- ── 2. Movimento do extrato que não é cobrança ──────────────────────────────
-- A categoria vem da regra pura (categoriaDoMovimento, asaas-reconciliar/razao.ts).
-- O id do movimento no Asaas é texto; vira uuid estável por md5, e o unique do
-- razão garante que repetir a conciliação não lança duas vezes.
create or replace function public.razao_lancar_movimento(
  p_org uuid, p_movimento text, p_categoria text, p_centavos bigint, p_dia date
) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_transacao uuid := gen_random_uuid();
  v_origem uuid := md5('asaas:' || p_movimento)::uuid;
  v_evento text := case p_categoria when 'transferencia' then 'transferencia' when 'tarifa' then 'tarifa' end;
  v_contra text := case p_categoria when 'transferencia' then 'transferencias' when 'tarifa' then 'despesas_provedor' end;
begin
  if v_evento is null or p_centavos = 0 or coalesce(p_movimento, '') = '' then
    raise exception 'movimento do extrato inválido' using errcode = '22023';
  end if;
  if exists (select 1 from public.razao_lancamentos where origem_tabela = 'extrato' and origem_id = v_origem) then
    return;
  end if;
  -- O movimento sai (negativo) do saldo no provedor e entra na contrapartida.
  insert into public.razao_lancamentos (transacao_id, conta_id, valor_centavos, competencia, liquidado_em, origem_tabela, origem_id, evento, provedor_ref)
  values
    (v_transacao, public.razao_conta(p_org, 'saldo_provedor'), p_centavos, p_dia, p_dia::timestamptz, 'extrato', v_origem, v_evento, p_movimento),
    (v_transacao, public.razao_conta(p_org, v_contra), -p_centavos, p_dia, p_dia::timestamptz, 'extrato', v_origem, v_evento, p_movimento);
end $$;
revoke execute on function public.razao_lancar_movimento(uuid, text, text, bigint, date) from public, anon, authenticated;

-- ── 3. Pendências ───────────────────────────────────────────────────────────
create table public.razao_pendencias (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid,  -- sem chave estrangeira, como em razao_contas
  conciliacao_id uuid references public.razao_conciliacoes(id) on delete set null,
  tipo text not null check (tipo in ('diferenca', 'sem_origem', 'falha_lancamento', 'disputa')),
  referencia text not null,
  centavos bigint not null default 0,
  motivo text not null,
  responsavel uuid references auth.users(id) on delete set null,
  prazo date not null,
  acao text,
  desfecho text check (desfecho in ('ajustado', 'explicado', 'resolvido_no_provedor')),
  desfecho_texto text,
  fechada_em timestamptz,
  proxima_checagem date,
  criada_em timestamptz not null default now(),
  check ((desfecho is null) = (fechada_em is null))
);
comment on table public.razao_pendencias is
  'Pendências do backoffice financeiro (degrau 3): cada diferença da conciliação, falha de lançamento ou chargeback, com motivo, responsável, prazo, ação e desfecho. organization_id nulo = conta da ArkeFit (exceção declarada, como razao_contas). Só a área Financeiro lê; escreve-se por RPC.';
create unique index razao_pendencias_uma_aberta on public.razao_pendencias (tipo, referencia)
  where fechada_em is null;
create index razao_pendencias_abertas on public.razao_pendencias (prazo) where fechada_em is null;

alter table public.razao_pendencias enable row level security;
revoke all on public.razao_pendencias from anon, authenticated;
grant select on public.razao_pendencias to authenticated;
create policy "leitura" on public.razao_pendencias for select to authenticated
  using ((select public.acesso_arkefit('financeiro')));
create policy "duas etapas" on public.razao_pendencias as restrictive for select to authenticated
  using ((select public.sessao_cumpre_duas_etapas()));

-- Próximo dia útil (sem feriado: ponytail, a tabela de feriados entra se o prazo apertar).
create or replace function public.razao_proximo_dia_util(p_dia date) returns date
language sql immutable set search_path = public as $$
  select case extract(isodow from p_dia + 1)
    when 6 then p_dia + 3
    when 7 then p_dia + 2
    else p_dia + 1 end
$$;

create or replace function public.razao_abrir_pendencia(
  p_org uuid, p_conciliacao uuid, p_tipo text, p_referencia text, p_centavos bigint, p_motivo text, p_prazo date
) returns void
language sql security definer set search_path = public as $$
  insert into public.razao_pendencias (organization_id, conciliacao_id, tipo, referencia, centavos, motivo, prazo)
  values (p_org, p_conciliacao, p_tipo, p_referencia, coalesce(p_centavos, 0), p_motivo, p_prazo)
  on conflict (tipo, referencia) where fechada_em is null do nothing
$$;
revoke execute on function public.razao_abrir_pendencia(uuid, uuid, text, text, bigint, text, date) from public, anon, authenticated;

-- A conciliação grava as diferenças; esta função abre uma pendência por diferença
-- (a repetida não duplica) e uma por lançamento que falhou e ainda não tem pendência.
-- A que volta a aparecer depois de fechada abre de novo: o índice só vale para as abertas.
create or replace function public.razao_abrir_pendencias(p_conciliacao uuid) returns integer
language plpgsql security definer set search_path = public as $$
declare
  c record;
  d jsonb;
  v_antes integer;
  v_prazo date := public.razao_proximo_dia_util(current_date);
begin
  select * into c from public.razao_conciliacoes where id = p_conciliacao;
  if not found then return 0; end if;
  select count(*) into v_antes from public.razao_pendencias where fechada_em is null;

  for d in select * from jsonb_array_elements(c.diferencas) loop
    if d->>'motivo' in ('falta_no_razao', 'valor_diverge') then
      perform public.razao_abrir_pendencia(c.organization_id, c.id, 'diferenca', d->>'paymentId',
        (d->>'provedor')::bigint - (d->>'razao')::bigint,
        case d->>'motivo' when 'falta_no_razao' then 'Cobrança no extrato do Asaas sem lançamento no razão'
                          else 'Valor da cobrança no razão diferente do extrato do Asaas' end,
        v_prazo);
    elsif d->>'motivo' = 'sem_origem' then
      perform public.razao_abrir_pendencia(c.organization_id, c.id, 'sem_origem',
        coalesce(d->>'movimento', d->>'tipo', 'sem-id') || '@' || c.dia,
        (d->>'provedor')::bigint, 'Movimento no extrato do Asaas sem cobrança nem categoria conhecida (' || coalesce(d->>'tipo', '?') || ')',
        v_prazo);
    end if;
  end loop;

  insert into public.razao_pendencias (organization_id, tipo, referencia, motivo, prazo)
  select o.organization_id, 'falha_lancamento', f.id::text,
         'O lançamento ' || f.evento || ' de ' || f.origem_tabela || ' falhou (sqlstate ' || f.sqlstate || ')', v_prazo
    from public.razao_falhas f
    left join lateral (
      select organization_id from public.mensalidades where f.origem_tabela = 'mensalidades' and id = f.origem_id
      union all select organization_id from public.cobrancas_avulsas where f.origem_tabela = 'cobrancas_avulsas' and id = f.origem_id
      union all select organization_id from public.pagamentos where f.origem_tabela = 'pagamentos' and id = f.origem_id
      union all select organization_id from public.cobrancas_b2b where f.origem_tabela = 'cobrancas_b2b' and id = f.origem_id
      limit 1
    ) o on true
   where not exists (select 1 from public.razao_pendencias p where p.tipo = 'falha_lancamento' and p.referencia = f.id::text)
  on conflict (tipo, referencia) where fechada_em is null do nothing;

  return (select count(*) from public.razao_pendencias where fechada_em is null) - v_antes;
end $$;
revoke execute on function public.razao_abrir_pendencias(uuid) from public, anon, authenticated;

-- Chargeback: o webhook abre (contestação) ou fecha (o Asaas devolveu a favor).
-- Não mexe no razão: o dinheiro anda pelo evento estornada, quando o Asaas confirmar.
create or replace function public.razao_disputa(p_payment_id text, p_ganha boolean) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_org uuid;
  v_conta text;
  v_centavos bigint;
begin
  select organization_id, conta, public.razao_centavos(valor) into v_org, v_conta, v_centavos from (
    select m.organization_id, coalesce(a.conta_asaas, 'arkefit') as conta, m.valor from public.mensalidades m
      left join public.aluno_matriculas_academia a on a.id = m.matricula_id where m.asaas_payment_id = p_payment_id
    union all select organization_id, conta_asaas, valor from public.cobrancas_avulsas where asaas_payment_id = p_payment_id
    union all select organization_id, 'arkefit', valor from public.pagamentos where asaas_payment_id = p_payment_id
    union all select organization_id, 'arkefit', valor from public.cobrancas_b2b where asaas_payment_id = p_payment_id
    limit 1
  ) x;
  if p_ganha then
    update public.razao_pendencias
       set desfecho = 'resolvido_no_provedor', desfecho_texto = 'O Asaas encerrou a contestação a favor (aguardando a reversão).',
           fechada_em = now()
     where tipo = 'disputa' and referencia = p_payment_id and fechada_em is null;
  else
    -- Conta da academia: a contestação é dela; a pendência fica com o organization_id dela.
    perform public.razao_abrir_pendencia(case when v_conta = 'arkefit' then null else v_org end, null, 'disputa', p_payment_id,
      coalesce(v_centavos, 0), 'Contestação no cartão (chargeback): responder no Asaas dentro do prazo', current_date + 7);
  end if;
end $$;
revoke execute on function public.razao_disputa(text, boolean) from public, anon, authenticated;

-- ── 4. A área Financeiro age ────────────────────────────────────────────────
create or replace function public.razao_pendencia_assumir(_pendencia uuid, _acao text, _prazo date)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.acesso_arkefit('financeiro') then
    raise exception 'Só a área Financeiro da ArkeFit cuida das pendências do razão.' using errcode = '42501';
  end if;
  if coalesce(btrim(_acao), '') = '' or _prazo is null or _prazo < current_date then
    raise exception 'Informe a ação e um prazo a partir de hoje.' using errcode = '22023';
  end if;
  update public.razao_pendencias set responsavel = auth.uid(), acao = btrim(_acao), prazo = _prazo
   where id = _pendencia and fechada_em is null;
  if not found then
    raise exception 'Pendência não encontrada ou já fechada.' using errcode = 'P0002';
  end if;
  perform public.registrar_auditoria(auth.uid(), 'razao.pendencia_assumida', 'razao_pendencias', _pendencia, null,
    jsonb_build_object('prazo', _prazo));
end $$;
revoke execute on function public.razao_pendencia_assumir(uuid, text, date) from public, anon;
grant execute on function public.razao_pendencia_assumir(uuid, text, date) to authenticated;

-- Ajustar = lançar ajuste_conciliacao (saldo no provedor contra a conta escolhida: taxa, tarifa,
-- transferência ou, sem classificação, ajustes_conciliacao)
-- e fechar como "ajustado", na mesma transação. Explicado e resolvido no provedor só fecham.
create or replace function public.razao_pendencia_fechar(
  _pendencia uuid, _desfecho text, _texto text, _ajuste_centavos bigint default null, _proxima_checagem date default null,
  _conta text default 'ajustes_conciliacao'
) returns void language plpgsql security definer set search_path = public as $$
declare
  p record;
  v_transacao uuid := gen_random_uuid();
begin
  if not public.acesso_arkefit('financeiro') then
    raise exception 'Só a área Financeiro da ArkeFit cuida das pendências do razão.' using errcode = '42501';
  end if;
  if _desfecho not in ('ajustado', 'explicado', 'resolvido_no_provedor') or coalesce(btrim(_texto), '') = '' then
    raise exception 'Informe o desfecho e o motivo.' using errcode = '22023';
  end if;
  if (_desfecho = 'ajustado') <> (coalesce(_ajuste_centavos, 0) <> 0) then
    raise exception 'O desfecho "ajustado" pede o valor do ajuste, e só ele.' using errcode = '22023';
  end if;
  if _conta is null or _conta not in ('ajustes_conciliacao', 'taxas_provedor', 'despesas_provedor', 'transferencias') then
    raise exception 'Escolha a conta do ajuste.' using errcode = '22023';
  end if;
  select * into p from public.razao_pendencias where id = _pendencia and fechada_em is null for update;
  if not found then
    raise exception 'Pendência não encontrada ou já fechada.' using errcode = 'P0002';
  end if;

  if _desfecho = 'ajustado' then
    insert into public.razao_lancamentos (transacao_id, conta_id, valor_centavos, competencia, liquidado_em, origem_tabela, origem_id, evento)
    values
      (v_transacao, public.razao_conta(p.organization_id, 'saldo_provedor'), _ajuste_centavos, current_date, now(), 'razao_pendencias', p.id, 'ajuste_conciliacao'),
      (v_transacao, public.razao_conta(p.organization_id, _conta), -_ajuste_centavos, current_date, now(), 'razao_pendencias', p.id, 'ajuste_conciliacao');
  end if;

  update public.razao_pendencias
     set desfecho = _desfecho, desfecho_texto = btrim(_texto), fechada_em = now(),
         responsavel = coalesce(responsavel, auth.uid()), proxima_checagem = _proxima_checagem
   where id = _pendencia;
  perform public.registrar_auditoria(auth.uid(), 'razao.pendencia_fechada', 'razao_pendencias', _pendencia, null,
    jsonb_build_object('desfecho', _desfecho, 'ajuste_centavos', _ajuste_centavos, 'conta', case when _desfecho = 'ajustado' then _conta end));
end $$;
revoke execute on function public.razao_pendencia_fechar(uuid, text, text, bigint, date, text) from public, anon;
grant execute on function public.razao_pendencia_fechar(uuid, text, text, bigint, date, text) to authenticated;

-- ── 5. Leitura (segue o RLS de quem pede) ───────────────────────────────────
create view public.razao_saldos with (security_invoker = true) as
select k.id as conta_id, k.organization_id, case when k.organization_id is not null then coalesce(o.nome, 'Academia encerrada ' || left(k.organization_id::text, 8)) end as organizacao, k.tipo, k.natureza, k.recurso, k.provedor,
       coalesce(sum(l.valor_centavos), 0)::bigint as saldo_centavos
  from public.razao_contas k
  left join public.organizations o on o.id = k.organization_id
  left join public.razao_lancamentos l on l.conta_id = k.id
 where not coalesce(o.ficticia, false)  -- demonstração e testes fora do Financeiro; a academia vê o dela em razao_extrato_academia
 group by k.id, o.nome;
comment on view public.razao_saldos is 'Saldo de cada conta do razão (backoffice, degrau 3). security_invoker: a gestão vê as dela, o Financeiro vê tudo.';
grant select on public.razao_saldos to authenticated;

-- Balancete da competência (o mês de _mes): saldo inicial, débitos, créditos e saldo final por conta.
create or replace function public.razao_balancete(_mes date)
returns table (conta_id uuid, organization_id uuid, organizacao text, tipo text, natureza text, recurso text,
               saldo_inicial bigint, debitos bigint, creditos bigint, saldo_final bigint)
language sql stable security invoker set search_path = public as $$
  with ini as (select date_trunc('month', _mes)::date as d0, (date_trunc('month', _mes) + interval '1 month')::date as d1)
  select k.id, k.organization_id,
         case when k.organization_id is not null then coalesce(o.nome, 'Academia encerrada ' || left(k.organization_id::text, 8)) end,
         k.tipo, k.natureza, k.recurso,
         coalesce(sum(l.valor_centavos) filter (where l.competencia < ini.d0), 0)::bigint,
         coalesce(sum(l.valor_centavos) filter (where l.competencia >= ini.d0 and l.competencia < ini.d1 and l.valor_centavos > 0), 0)::bigint,
         coalesce(-sum(l.valor_centavos) filter (where l.competencia >= ini.d0 and l.competencia < ini.d1 and l.valor_centavos < 0), 0)::bigint,
         coalesce(sum(l.valor_centavos) filter (where l.competencia < ini.d1), 0)::bigint
    from public.razao_contas k
    cross join ini
    left join public.organizations o on o.id = k.organization_id
    left join public.razao_lancamentos l on l.conta_id = k.id
   where (select public.acesso_arkefit('financeiro'))
     and not coalesce(o.ficticia, false)
   group by k.id, o.nome, k.organization_id, k.tipo, k.natureza, k.recurso
   order by k.organization_id is not null, o.nome nulls last, k.organization_id, k.tipo
$$;
revoke execute on function public.razao_balancete(date) from public, anon;
grant execute on function public.razao_balancete(date) to authenticated;

-- ── 6. Fechamento do mês ────────────────────────────────────────────────────
-- Fechar um mês fecha todos os anteriores e não se desfaz. O que chega depois (pagamento
-- atrasado no extrato, estorno, taxa) entra no primeiro mês aberto: o gatilho leva a
-- competência para lá, venha o lançamento de onde vier, e o balancete entregue não muda.
create table public.razao_fechamentos (
  mes date primary key check (mes = date_trunc('month', mes)::date),
  fechado_por uuid references auth.users(id) on delete set null,
  fechado_em timestamptz not null default now(),
  pendencias_abertas integer not null default 0
);
comment on table public.razao_fechamentos is
  'Meses fechados do razão, do livro inteiro (sem organization_id: exceção declarada, como plataforma_config). Só a área Financeiro lê; grava por razao_fechar_mes.';
alter table public.razao_fechamentos enable row level security;
revoke all on public.razao_fechamentos from anon, authenticated;
grant select on public.razao_fechamentos to authenticated;
create policy "leitura" on public.razao_fechamentos for select to authenticated
  using ((select public.acesso_arkefit('financeiro')));
create policy "duas etapas" on public.razao_fechamentos as restrictive for select to authenticated
  using ((select public.sessao_cumpre_duas_etapas()));

create or replace function public.razao_competencia_aberta() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.competencia := greatest(new.competencia, (select (max(mes) + interval '1 month')::date from public.razao_fechamentos));
  return new;
end $$;
revoke execute on function public.razao_competencia_aberta() from public, anon, authenticated;
create trigger trg_razao_competencia_aberta before insert on public.razao_lancamentos
  for each row execute function public.razao_competencia_aberta();

create or replace function public.razao_fechar_mes(_mes date, _ciente boolean default false)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_mes date := date_trunc('month', _mes)::date;
  v_abertas integer;
begin
  if not public.acesso_arkefit('financeiro') then
    raise exception 'Só a área Financeiro da ArkeFit fecha o mês.' using errcode = '42501';
  end if;
  if v_mes is null or v_mes >= date_trunc('month', current_date)::date then
    raise exception 'Só dá para fechar um mês que já terminou.' using errcode = '22023';
  end if;
  -- Segura os lançamentos enquanto fecha: quem estava no meio termina antes, quem chega depois já vê o mês fechado.
  lock table public.razao_lancamentos in share row exclusive mode;
  if exists (select 1 from public.razao_fechamentos where mes >= v_mes) then
    raise exception 'Este mês já está fechado.' using errcode = '22023';
  end if;
  select count(*) into v_abertas from public.razao_pendencias
   where fechada_em is null and criada_em < (v_mes + interval '1 month')::date + 1;
  if v_abertas > 0 and not coalesce(_ciente, false) then
    raise exception 'Há % pendência(s) aberta(s) deste mês ou de antes. Resolva ou confirme que quer fechar assim mesmo.', v_abertas using errcode = '22023';
  end if;
  insert into public.razao_fechamentos (mes, fechado_por, pendencias_abertas) values (v_mes, auth.uid(), v_abertas);
  perform public.registrar_auditoria(auth.uid(), 'razao.mes_fechado', 'razao_fechamentos', null, null,
    jsonb_build_object('mes', v_mes, 'pendencias_abertas', v_abertas));
end $$;
revoke execute on function public.razao_fechar_mes(date, boolean) from public, anon;
grant execute on function public.razao_fechar_mes(date, boolean) to authenticated;

-- ── 7. Apagar a academia fictícia leva o razão dela ─────────────────────────
-- Sem isto, a demonstração recriada deixaria contas sem academia no balancete do contador.
create or replace function public.razao_da_ficticia_sai() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if old.ficticia then
    delete from public.razao_pendencias where organization_id = old.id;
    delete from public.razao_conciliacoes where organization_id = old.id;
    delete from public.razao_lancamentos where conta_id in (select id from public.razao_contas where organization_id = old.id);
    delete from public.razao_contas where organization_id = old.id;
  end if;
  return old;
end $$;
revoke execute on function public.razao_da_ficticia_sai() from public, anon, authenticated;
create trigger trg_razao_da_ficticia_sai before delete on public.organizations
  for each row execute function public.razao_da_ficticia_sai();
