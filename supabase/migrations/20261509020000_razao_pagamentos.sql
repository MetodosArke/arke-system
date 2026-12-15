set lock_timeout = '5s';

-- Razão de pagamentos — degrau 1 do motor próprio da ArkeFit.
-- Spec: docs/superpowers/specs/2026-12-09-razao-pagamentos-design.md
-- Partidas dobradas em centavos, imutáveis, soma zero por transação. Espelha o que o
-- Asaas já movimenta (ArkeFit e academias); não custodia nada e não muda nenhuma cobrança.
-- A regra das pernas é o espelho de src/lib/razao.ts: mudou lá, muda aqui no mesmo PR.

-- organization_id sem chave estrangeira, de propósito: a academia encerrada sai do banco
-- (eliminar_organizacao) e o razão dela fica, porque é registro contábil e não tem dado pessoal.
-- Com a chave, a eliminação falharia.

-- ── 1. Tabelas ──────────────────────────────────────────────────────────────
create table public.razao_contas (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid,
  tipo text not null,
  natureza text not null check (natureza in ('ativo', 'passivo', 'receita', 'despesa', 'patrimonio')),
  recurso text not null check (recurso in ('cliente', 'proprio')),
  provedor text check (provedor in ('asaas')),
  codigo_cosif text,
  criado_em timestamptz not null default now(),
  unique nulls not distinct (organization_id, tipo, provedor)
);
comment on table public.razao_contas is
  'Plano de contas do razão. organization_id nulo = ArkeFit (exceção declarada, como plataforma_config). recurso separa dinheiro de cliente do próprio (Res. BCB 80); codigo_cosif fica nulo até a licença (Res. BCB 92/2021).';

create table public.razao_lancamentos (
  id uuid primary key default gen_random_uuid(),
  transacao_id uuid not null,
  conta_id uuid not null references public.razao_contas(id) on delete restrict,
  valor_centavos bigint not null check (valor_centavos <> 0),
  competencia date not null,
  liquidado_em timestamptz,
  origem_tabela text not null check (origem_tabela in ('mensalidades', 'cobrancas_avulsas', 'pagamentos', 'cobrancas_b2b')),
  origem_id uuid not null,
  evento text not null check (evento in ('emitida', 'confirmada', 'estornada', 'cancelada', 'taxa_ajuste', 'ajuste_conciliacao')),
  provedor_ref text,
  criado_em timestamptz not null default now(),
  unique (origem_tabela, origem_id, evento, conta_id)
);
comment on table public.razao_lancamentos is
  'Pernas do razão: positivo = débito, negativo = crédito. Imutável (correção por estorno); cada transacao_id soma zero. provedor_ref = o id da cobrança ou do movimento no provedor, guardado aqui porque a linha de origem pode sair do banco e o razão fica.';
create index idx_razao_lancamentos_conta on public.razao_lancamentos (conta_id, competencia);
create index idx_razao_lancamentos_transacao on public.razao_lancamentos (transacao_id);
create index idx_razao_lancamentos_origem on public.razao_lancamentos (origem_tabela, origem_id);

create table public.razao_falhas (
  id uuid primary key default gen_random_uuid(),
  origem_tabela text not null,
  origem_id uuid not null,
  evento text not null,
  sqlstate text not null,
  criado_em timestamptz not null default now()
);
comment on table public.razao_falhas is
  'Lançamento que falhou. A cobrança seguiu (o razão é espelho); a conciliação aponta o furo. Só o servidor lê e grava.';

create table public.razao_conciliacoes (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid,
  dia date not null,
  movimentos_provedor integer not null default 0,
  cobrancas_conferidas integer not null default 0,
  diferencas jsonb not null default '[]'::jsonb,
  situacao text not null check (situacao in ('ok', 'com_diferenca', 'erro')),
  executada_em timestamptz not null default now()
);
comment on table public.razao_conciliacoes is
  'Conciliação diária do razão com o extrato de cada conta Asaas (organization_id nulo = a da ArkeFit). Grava o asaas-reconciliar.';
create index idx_razao_conciliacoes_org_dia on public.razao_conciliacoes (organization_id, dia desc);
alter table public.razao_conciliacoes enable row level security;
revoke all on public.razao_conciliacoes from anon, authenticated;

alter table public.razao_contas enable row level security;
alter table public.razao_lancamentos enable row level security;
alter table public.razao_falhas enable row level security;
revoke all on public.razao_contas, public.razao_lancamentos, public.razao_falhas from anon, authenticated;

-- ── 2. Imutável e soma zero ─────────────────────────────────────────────────
create or replace function public.razao_imutavel() returns trigger
language plpgsql set search_path = public as $$
begin
  -- Só a academia fictícia (demonstração e testes) leva o razão junto quando é apagada.
  if tg_op = 'DELETE' then
    if exists (select 1 from public.razao_contas k join public.organizations o on o.id = k.organization_id
                where k.id = old.conta_id and o.ficticia) then
      return old;
    end if;
  end if;
  raise exception 'razão é imutável: corrija por estorno' using errcode = 'P0001';
end $$;
create trigger trg_razao_imutavel before update or delete on public.razao_lancamentos
  for each row execute function public.razao_imutavel();
create trigger trg_razao_imutavel_truncate before truncate on public.razao_lancamentos
  for each statement execute function public.razao_imutavel();

create or replace function public.razao_soma_zero() returns trigger
language plpgsql set search_path = public as $$
begin
  if (select coalesce(sum(valor_centavos), 0) from public.razao_lancamentos where transacao_id = new.transacao_id) <> 0 then
    raise exception 'transação % do razão não soma zero', new.transacao_id using errcode = 'P0001';
  end if;
  return null;
end $$;
create constraint trigger trg_razao_soma_zero after insert on public.razao_lancamentos
  deferrable initially deferred for each row execute function public.razao_soma_zero();

-- ── 3. Conversão e contas ───────────────────────────────────────────────────
create or replace function public.razao_centavos(v numeric) returns bigint
language sql immutable set search_path = public as $$ select round(coalesce(v, 0) * 100)::bigint $$;

-- A conta (dono, tipo) com natureza e recurso fixos por tipo; nasce sob demanda.
create or replace function public.razao_conta(p_org uuid, p_tipo text) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_id uuid;
  v_natureza text;
  v_recurso text := case when p_org is null then 'proprio' else 'cliente' end;
  v_provedor text;
begin
  v_natureza := case
    when p_tipo in ('a_receber', 'saldo_provedor', 'caixa_fora_provedor', 'repasse_a_receber') then 'ativo'
    when p_tipo = 'taxas_provedor' then 'despesa'
    when p_tipo like 'receita\_%' then 'receita'
    else null end;
  if v_natureza is null then
    raise exception 'tipo de conta do razão desconhecido: %', p_tipo using errcode = 'P0001';
  end if;
  v_provedor := case when p_tipo in ('saldo_provedor', 'taxas_provedor') then 'asaas' end;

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

-- ── 4. As pernas (espelho de pernas() em src/lib/razao.ts) ──────────────────
create or replace function public.razao_pernas(
  p_origem text, p_evento text, p_valor numeric, p_taxa numeric,
  p_liquido numeric, p_repasse numeric, p_conta text, p_fora boolean, p_confirmada_antes boolean
) returns table (dono text, tipo text, centavos bigint)
language plpgsql immutable set search_path = public as $$
declare
  v bigint := public.razao_centavos(p_valor);
  t bigint := public.razao_centavos(p_taxa);
  l bigint := public.razao_centavos(p_liquido);
  r bigint := public.razao_centavos(p_repasse);
  rec text := case p_origem when 'cobrancas_avulsas' then 'receita_avulsa' when 'cobrancas_b2b' then 'receita_b2b'
                            when 'pagamentos' then 'receita_metodo' else 'receita_mensalidade' end;
begin
  if p_evento = 'cancelada' then
    if p_confirmada_antes then
      return query select * from public.razao_pernas(p_origem, 'estornada', p_valor, p_taxa, p_liquido, p_repasse, p_conta, p_fora, true);
    else
      return query select x.dono, x.tipo, -x.centavos from public.razao_pernas(p_origem, 'emitida', p_valor, p_taxa, p_liquido, p_repasse, p_conta, p_fora, false) x;
    end if;
    return;
  end if;
  if p_evento = 'estornada' then
    return query
      select x.dono, x.tipo, -x.centavos from public.razao_pernas(p_origem, 'emitida', p_valor, p_taxa, p_liquido, p_repasse, p_conta, p_fora, false) x
      union all
      select x.dono, x.tipo, -x.centavos from public.razao_pernas(p_origem, 'confirmada', p_valor, p_taxa, p_liquido, p_repasse, p_conta, p_fora, false) x;
    return;
  end if;

  if p_origem = 'cobrancas_b2b' then
    if p_evento = 'emitida' then return; end if;
    if p_evento = 'taxa_ajuste' then
      return query values ('arkefit', 'taxas_provedor', t), ('arkefit', 'saldo_provedor', -t);
      return;
    end if;
    return query select * from (values ('arkefit', 'saldo_provedor', v - t), ('arkefit', 'taxas_provedor', t), ('arkefit', 'receita_b2b', -v)) p(a, b, c) where c <> 0;
    return;
  end if;

  if p_fora then
    if p_evento = 'taxa_ajuste' then return; end if;
    if p_evento = 'emitida' then
      return query values ('academia', 'a_receber', v), ('academia', rec, -v);
      return;
    end if;
    return query values ('academia', 'caixa_fora_provedor', v), ('academia', 'a_receber', -v);
    return;
  end if;

  if p_conta = 'arkefit' then
    if l + r <> v then
      raise exception 'split não fecha: %+%≠%', l, r, v using errcode = 'P0001';
    end if;
    if p_evento = 'emitida' then return; end if;
    if p_evento = 'taxa_ajuste' then
      return query values ('arkefit', 'taxas_provedor', t), ('arkefit', 'saldo_provedor', -t);
      return;
    end if;
    return query select * from (values
      ('arkefit', 'saldo_provedor', r - t),
      ('arkefit', 'taxas_provedor', t),
      ('arkefit', case when p_origem = 'pagamentos' then 'receita_metodo' else 'repasse_a_receber' end, -r),
      ('academia', 'saldo_provedor', l),
      ('academia', case p_origem when 'cobrancas_avulsas' then 'receita_avulsa' when 'pagamentos' then 'receita_repasse_metodo' else 'receita_mensalidade' end, -l)
    ) p(a, b, c) where c <> 0;
    return;
  end if;

  if p_evento = 'emitida' then
    return query values ('academia', 'a_receber', v), ('academia', rec, -v);
    return;
  end if;
  if p_evento = 'taxa_ajuste' then
    return query values ('academia', 'taxas_provedor', t), ('academia', 'saldo_provedor', -t);
    return;
  end if;
  return query select * from (values ('academia', 'saldo_provedor', v - t), ('academia', 'taxas_provedor', t), ('academia', 'a_receber', -v)) p(a, b, c) where c <> 0;
end $$;

-- ── 5. Lançar um evento de uma cobrança ─────────────────────────────────────
create or replace function public.razao_lancar(p_tabela text, p_id uuid, p_evento text) returns void
language plpgsql security definer set search_path = public as $$
declare
  c record;
  v_conta text;
  v_fora boolean;
  v_confirmada_antes boolean;
  v_transacao uuid := gen_random_uuid();
  v_competencia date;
  v_liquidado timestamptz;
  v_ficticia boolean;
  v_trial boolean;
  p record;
begin
  if p_tabela not in ('mensalidades', 'cobrancas_avulsas', 'pagamentos', 'cobrancas_b2b') then
    raise exception 'origem do razão desconhecida: %', p_tabela using errcode = 'P0001';
  end if;

  begin
    -- A mesma ação nunca lança duas vezes (webhook repetido, reprocessamento).
    if exists (select 1 from public.razao_lancamentos where origem_tabela = p_tabela and origem_id = p_id and evento = p_evento) then
      return;
    end if;
    -- Depois de desfeita (estorno ou cancelamento), a cobrança não lança mais nada.
    if exists (select 1 from public.razao_lancamentos where origem_tabela = p_tabela and origem_id = p_id and evento in ('estornada', 'cancelada')) then
      return;
    end if;

    if p_tabela = 'mensalidades' then
      select m.organization_id, m.valor, m.taxa_gateway as taxa, m.valor_liquido_academia as liquido, m.valor_repasse_arke as repasse,
             m.asaas_payment_id, m.vencimento, m.data_pagamento, coalesce(a.conta_asaas, 'arkefit') as conta
        into c
        from public.mensalidades m left join public.aluno_matriculas_academia a on a.id = m.matricula_id
       where m.id = p_id;
    elsif p_tabela = 'cobrancas_avulsas' then
      select organization_id, valor, taxa_gateway as taxa, valor_liquido_academia as liquido, valor_repasse_arke as repasse,
             asaas_payment_id, vencimento, data_pagamento, conta_asaas as conta
        into c from public.cobrancas_avulsas where id = p_id;
    elsif p_tabela = 'pagamentos' then
      select organization_id, valor, taxa_gateway as taxa, valor_liquido_academia as liquido, valor_repasse_arke as repasse,
             asaas_payment_id, vencimento, data_pagamento, 'arkefit'::text as conta
        into c from public.pagamentos where id = p_id;
    else
      select organization_id, valor, taxa_gateway as taxa, 0::numeric as liquido, 0::numeric as repasse,
             asaas_payment_id, vencimento, data_pagamento, 'arkefit'::text as conta
        into c from public.cobrancas_b2b where id = p_id;
    end if;
    if not found then return; end if;

    -- Em homologação (trial) a cobrança é do sandbox: não é dinheiro, e não entra. Na fictícia,
    -- só o lado da academia, para a demonstração ter extrato; a receita da ArkeFit nunca a conta.
    select o.ficticia, o.status = 'trial' into v_ficticia, v_trial from public.organizations o where o.id = c.organization_id;
    if v_trial and not v_ficticia then return; end if;

    v_fora := p_tabela <> 'cobrancas_b2b' and c.asaas_payment_id is null;
    v_confirmada_antes := exists (select 1 from public.razao_lancamentos where origem_tabela = p_tabela and origem_id = p_id and evento = 'confirmada');

    -- taxa_ajuste só quando a confirmada lançou sem taxa.
    if p_evento = 'taxa_ajuste' then
      if not v_confirmada_antes or exists (
        select 1 from public.razao_lancamentos l join public.razao_contas k on k.id = l.conta_id
         where l.origem_tabela = p_tabela and l.origem_id = p_id and l.evento = 'confirmada' and k.tipo = 'taxas_provedor'
      ) then
        return;
      end if;
    end if;

    -- Cada evento entra no mês em que aconteceu: a receita emitida, no vencimento; o dinheiro,
    -- no dia do pagamento; o estorno e o cancelamento, hoje (o cancelamento de cobrança que ainda
    -- vai vencer desfaz a receita no mês dela). Antes tudo ia para o mês do vencimento, e o estorno
    -- de janeiro mudava o dezembro já entregue ao contador.
    -- ponytail: na carga inicial, o estorno e o cancelamento antigos entram no dia da carga.
    v_competencia := case p_evento
      when 'emitida' then coalesce(c.vencimento, current_date)
      when 'cancelada' then case when v_confirmada_antes then current_date else greatest(c.vencimento, current_date) end
      when 'estornada' then current_date
      else coalesce(c.data_pagamento::date, current_date) end;
    v_liquidado := case when p_evento in ('confirmada', 'taxa_ajuste') then coalesce(c.data_pagamento::timestamptz, now()) end;

    -- Confere a soma antes de gravar: a trava adiada roda no commit, fora deste bloco,
    -- e derrubaria a cobrança junto. Aqui o erro vai para razao_falhas.
    if (select coalesce(sum(x.centavos), 0) from public.razao_pernas(p_tabela, p_evento, c.valor, c.taxa, c.liquido, c.repasse, c.conta, v_fora, v_confirmada_antes) x) <> 0 then
      raise exception 'pernas não somam zero' using errcode = 'P0001';
    end if;

    -- Uma linha por conta: o estorno desfaz a emitida e a confirmada juntas, e as duas passam por
    -- a_receber. Sem somar, a segunda batia no unique e o estorno inteiro ia para razao_falhas.
    for p in
      select x.dono, x.tipo, sum(x.centavos)::bigint as centavos
        from public.razao_pernas(p_tabela, p_evento, c.valor, c.taxa, c.liquido, c.repasse, c.conta, v_fora, v_confirmada_antes) x
       where not (coalesce(v_ficticia, false) and x.dono = 'arkefit')
       group by x.dono, x.tipo having sum(x.centavos) <> 0
    loop
      insert into public.razao_lancamentos (transacao_id, conta_id, valor_centavos, competencia, liquidado_em, origem_tabela, origem_id, evento, provedor_ref)
      values (v_transacao, public.razao_conta(case when p.dono = 'arkefit' then null else c.organization_id end, p.tipo),
              p.centavos, v_competencia, v_liquidado, p_tabela, p_id, p_evento, c.asaas_payment_id);
    end loop;
  exception when others then
    -- O razão é espelho: perder o lançamento é melhor que perder o pagamento.
    -- Sem a mensagem crua (logsSemDadoPessoal): só o sqlstate.
    insert into public.razao_falhas (origem_tabela, origem_id, evento, sqlstate) values (p_tabela, p_id, p_evento, sqlstate);
  end;
end $$;

-- ── 6. Gatilhos nas quatro tabelas de cobrança ──────────────────────────────
create or replace function public.razao_ao_mudar_status() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_ev text;
begin
  if tg_op = 'INSERT' then
    perform public.razao_lancar(tg_table_name, new.id, 'emitida');
    -- Cobrança que nasce paga (cobrancaQueNascePaga.guarda).
    if new.status::text = 'confirmado' then
      perform public.razao_lancar(tg_table_name, new.id, 'confirmada');
    end if;
    return new;
  end if;

  if new.status::text is not distinct from old.status::text then
    if old.taxa_gateway is null and new.taxa_gateway is not null and new.status::text = 'confirmado' then
      perform public.razao_lancar(tg_table_name, new.id, 'taxa_ajuste');
    end if;
    return new;
  end if;

  v_ev := case new.status::text
    when 'confirmado' then 'confirmada'
    when 'estornado' then 'estornada'
    when 'cancelado' then 'cancelada'
    else null end;
  if v_ev is not null then
    perform public.razao_lancar(tg_table_name, new.id, v_ev);
  end if;
  return new;
end $$;

create trigger trg_razao after insert or update of status, taxa_gateway on public.mensalidades
  for each row execute function public.razao_ao_mudar_status();
create trigger trg_razao after insert or update of status, taxa_gateway on public.cobrancas_avulsas
  for each row execute function public.razao_ao_mudar_status();
create trigger trg_razao after insert or update of status, taxa_gateway on public.pagamentos
  for each row execute function public.razao_ao_mudar_status();
create trigger trg_razao after insert or update of status, taxa_gateway on public.cobrancas_b2b
  for each row execute function public.razao_ao_mudar_status();

-- Funções de gatilho e as internas nascem sem EXECUTE para ninguém de fora.
revoke execute on function
  public.razao_imutavel(), public.razao_soma_zero(), public.razao_ao_mudar_status(),
  public.razao_lancar(text, uuid, text), public.razao_conta(uuid, text),
  public.razao_pernas(text, text, numeric, numeric, numeric, numeric, text, boolean, boolean),
  public.razao_centavos(numeric)
from public, anon, authenticated;
