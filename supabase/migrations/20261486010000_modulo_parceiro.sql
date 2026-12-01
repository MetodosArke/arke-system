set lock_timeout = '5s';

-- Módulo Parceiro (especificação de 01/12/2026,
-- docs/superpowers/specs/2026-12-01-modulo-parceiro-design.md; plano em
-- docs/superpowers/plans/2026-12-01-modulo-parceiro.md).
--
-- A academia parceira é uma organização com `parceira = true`, sem mensalidade
-- B2B e sem alunos. Ela não cobra ninguém: indica. A ArkeFit faz um dia de
-- avaliações nela; quem responde o Mapa pelo link do dia vira lead da frente
-- pessoa física do Pipeline, marcado com a parceira e o dia. Quando o indicado
-- compra o Método direto, a assinatura trava a parceira, a forma de
-- recebimento e a porcentagem; cada mensalidade confirmada grava uma linha em
-- `comissoes_parceira` (gatilho em `pagamentos`, a mesma transação do webhook).
--
-- 1. A parceira em `organizations`, e a trava das colunas novas.
-- 2. O dia de avaliações.
-- 3. A parceira no lead comercial, no aluno e na assinatura.
-- 4. A conta da comissão e a linha de cada comissão.
-- 5. As funções do Sócio (comissão e forma de recebimento) e do Comercial.
-- 6. As funções da parceira: só nome, datas, etapa e valores.
-- 7. O link do dia: o aceite com a linha da parceira e a gravação.
-- 8. A venda liga o aluno à parceira.
--
-- A parceira (a gestão da organização parceira) não lê `leads_comerciais`,
-- `mapas`, `mapa_respostas` nem `leituras_posturais`: o lead e o Mapa moram na
-- organização do Método direto, e as regras dessas tabelas não mudam aqui
-- (`parceiraSemSaude.guarda.test.ts`).

-- ── 1. A parceira ───────────────────────────────────────────────────────────
alter table public.organizations
  add column parceira boolean not null default false,
  add column comissao_parceira_percentual numeric(5,2)
    constraint organizations_comissao_parceira_faixa check (comissao_parceira_percentual > 0 and comissao_parceira_percentual <= 50),
  add column forma_recebimento_parceira text
    constraint organizations_forma_recebimento_parceira check (forma_recebimento_parceira in ('split', 'repasse')),
  add column chave_pix_parceira text
    constraint organizations_chave_pix_parceira_tamanho check (char_length(chave_pix_parceira) between 3 and 140),
  add column chave_pix_tipo_parceira text
    constraint organizations_chave_pix_tipo_parceira check (chave_pix_tipo_parceira in ('CPF', 'CNPJ', 'EMAIL', 'PHONE', 'EVP')),
  add constraint organizations_campos_de_parceira check (
    parceira or (comissao_parceira_percentual is null and forma_recebimento_parceira is null and chave_pix_parceira is null)
  ),
  add constraint organizations_chave_pix_com_tipo check ((chave_pix_parceira is null) = (chave_pix_tipo_parceira is null));

comment on column public.organizations.parceira is
  'Academia parceira do Módulo Parceiro (20261486010000): indica alunos para o Método direto e ganha comissão. Sem mensalidade B2B e sem alunos.';
comment on column public.organizations.comissao_parceira_percentual is
  'A porcentagem de cada mensalidade do Método do indicado. Nula: não recebe. Só por definir_comissao_parceira (o Sócio), com auditoria.';
comment on column public.organizations.forma_recebimento_parceira is
  'split: a carteira Asaas própria (asaas_wallet_id), no split percentual da assinatura; repasse: PIX mensal para chave_pix_parceira, com a aprovação do Sócio.';

-- A trava das colunas: o texto de 20261433010000, com o bloco da parceira antes
-- do Sócio. As colunas da parceira mudam só pelas funções (que ligam
-- `arke.parceira`), nem o Sócio por update direto: é dinheiro e destino dele.
create or replace function public.proteger_colunas_organizacao()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_uid uuid := auth.uid();
  v_arkefit boolean;
begin
  if v_uid is null then
    return new;
  end if;

  if new.cobranca_conta_academia is distinct from old.cobranca_conta_academia
     and coalesce(current_setting('arke.modo_cobranca', true), '') <> 'sim' then
    raise exception 'A cobrança na conta da academia é ligada e desligada pela ficha da organização na Visão Master, que registra o webhook na conta dela.' using errcode = '42501';
  end if;

  if (new.parceira is distinct from old.parceira
      or new.comissao_parceira_percentual is distinct from old.comissao_parceira_percentual
      or new.forma_recebimento_parceira is distinct from old.forma_recebimento_parceira
      or new.chave_pix_parceira is distinct from old.chave_pix_parceira
      or new.chave_pix_tipo_parceira is distinct from old.chave_pix_tipo_parceira)
     and coalesce(current_setting('arke.parceira', true), '') <> 'sim' then
    raise exception 'A comissão e o recebimento da parceira são definidos pelo Sócio, na Visão Master (Parceiras).' using errcode = '42501';
  end if;

  v_arkefit := public.has_role(v_uid, 'superadmin') or public.has_role(v_uid, 'admin_arke');
  if v_arkefit then
    return new;
  end if;

  if (new.plano_b2b is distinct from old.plano_b2b
      or new.limite_alunos is distinct from old.limite_alunos
      or new.valor_mensal_b2b is distinct from old.valor_mensal_b2b
      or new.repasse_tipo is distinct from old.repasse_tipo
      or new.repasse_valor is distinct from old.repasse_valor)
     and not public.acesso_arkefit('financeiro') then
    raise exception 'Plano, limite de alunos, mensalidade B2B e repasse do Método são definidos pela ArkeFit.' using errcode = '42501';
  end if;

  if new.ficticia is distinct from old.ficticia
     or new.asaas_subscription_id_b2b is distinct from old.asaas_subscription_id_b2b
     or new.asaas_customer_id_b2b is distinct from old.asaas_customer_id_b2b then
    raise exception 'A marca de academia fictícia e a assinatura B2B no Asaas são definidas pela ArkeFit.' using errcode = '42501';
  end if;

  if new.asaas_wallet_id is distinct from old.asaas_wallet_id
     or new.asaas_conta_id is distinct from old.asaas_conta_id
     or new.asaas_conta_origem is distinct from old.asaas_conta_origem
     or new.asaas_conta_status is distinct from old.asaas_conta_status then
    raise exception 'A conta Asaas da academia é configurada pelo onboarding (Recebimentos), que confere a carteira antes de gravar.' using errcode = '42501';
  end if;

  if new.onboarding_completed is distinct from old.onboarding_completed
     and coalesce(current_setting('arke.concluindo_onboarding', true), '') <> 'sim' then
    raise exception 'O onboarding é concluído pelo checklist, quando todas as etapas estiverem prontas.' using errcode = '42501';
  end if;

  return new;
end;
$function$;

revoke execute on function public.proteger_colunas_organizacao() from public, anon, authenticated;

-- A gestão da parceira, com o vínculo ativo naquela organização (vínculo duplo:
-- quem é gestor em duas academias passa a organização).
create or replace function public.gestao_da_parceira(_organization_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
      from public.organization_members m
      join public.organizations o on o.id = m.organization_id
     where m.user_id = auth.uid()
       and m.organization_id = _organization_id
       and m.role = 'gestor'
       and m.status = 'active'
       and o.parceira
  );
$$;

revoke execute on function public.gestao_da_parceira(uuid) from public, anon;
grant execute on function public.gestao_da_parceira(uuid) to authenticated;

-- ── 2. O dia de avaliações ──────────────────────────────────────────────────
create table public.dias_de_avaliacao (
  id uuid primary key default gen_random_uuid(),
  -- A parceira onde o dia acontece (a organização que vê o resultado comercial).
  organization_id uuid not null references public.organizations(id) on delete cascade,
  data date not null,
  local text constraint dias_de_avaliacao_local check (char_length(local) <= 160),
  conduzido_por uuid references auth.users(id) on delete set null,
  -- O código curto do link (`?dia=<código>`): não diz nada sobre ninguém.
  codigo text not null unique default substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)
    constraint dias_de_avaliacao_codigo check (codigo ~ '^[a-z0-9]{6,16}$'),
  criado_por uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

comment on table public.dias_de_avaliacao is
  'O dia de avaliações da ArkeFit numa academia parceira (20261486010000). O link do Mapa do Método direto com ?dia=<codigo> marca o lead com a parceira e o dia.';

create index idx_dias_de_avaliacao_parceira on public.dias_de_avaliacao (organization_id, data desc);

-- A parceira lê os dias pela função (dias_da_parceira); a tabela é da área Comercial.
create or replace function public.conferir_dia_de_avaliacao()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (select 1 from public.organizations o where o.id = new.organization_id and o.parceira) then
    raise exception 'O dia de avaliações é de uma academia parceira.' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
create trigger trg_conferir_dia_de_avaliacao before insert or update of organization_id on public.dias_de_avaliacao
  for each row execute function public.conferir_dia_de_avaliacao();
revoke execute on function public.conferir_dia_de_avaliacao() from public, anon, authenticated;

alter table public.dias_de_avaliacao enable row level security;
create policy leitura on public.dias_de_avaliacao for select to authenticated
  using ((select public.acesso_arkefit('comercial')));
create policy "inclusão" on public.dias_de_avaliacao for insert to authenticated
  with check ((select public.acesso_arkefit('comercial')));
create policy "alteração" on public.dias_de_avaliacao for update to authenticated
  using ((select public.acesso_arkefit('comercial')))
  with check ((select public.acesso_arkefit('comercial')));
create policy "exclusão" on public.dias_de_avaliacao for delete to authenticated
  using ((select public.acesso_arkefit('comercial')));
create policy "duas etapas" on public.dias_de_avaliacao as restrictive for all to authenticated
  using ((select public.sessao_verificada()))
  with check ((select public.sessao_verificada()));
grant select, insert, update, delete on public.dias_de_avaliacao to authenticated;
grant all on public.dias_de_avaliacao to service_role;

-- ── 3. A parceira no lead, no aluno e na assinatura ─────────────────────────
alter table public.leads_comerciais drop constraint leads_comerciais_origem_check;
alter table public.leads_comerciais
  add constraint leads_comerciais_origem_check
    check (origem in ('site', 'whatsapp', 'telefone', 'indicacao', 'prospeccao', 'mapa', 'parceira'));

alter table public.leads_comerciais
  add column parceira_id uuid references public.organizations(id) on delete set null,
  add column dia_avaliacao_id uuid references public.dias_de_avaliacao(id) on delete set null,
  add column aluno_id uuid references public.alunos(id) on delete set null;

comment on column public.leads_comerciais.origem is
  'O canal. site, mapa e parceira entram só pelo servidor (o formulário da página de vendas, o link do Mapa do Método direto e o link do dia de avaliações).';
comment on column public.leads_comerciais.parceira_id is
  'A academia parceira que indicou (o dia de avaliações, 20261486010000). É o que a comissão segue.';
comment on column public.leads_comerciais.aluno_id is
  'O aluno do Método direto que o lead virou na venda (aderir_metodo_pela_arkefit com o lead).';

create index idx_leads_comerciais_parceira on public.leads_comerciais (parceira_id, created_at desc) where parceira_id is not null;

alter table public.alunos
  add column parceira_id uuid references public.organizations(id) on delete set null;
comment on column public.alunos.parceira_id is
  'A parceira de onde o aluno do Método direto veio (o lead indicado). A assinatura lê daqui. Grava só a venda pela Visão Master.';

alter table public.aluno_assinaturas
  add column parceira_id uuid references public.organizations(id) on delete set null,
  add column comissao_parceira_percentual numeric(5,2)
    constraint aluno_assinaturas_comissao_parceira_faixa check (comissao_parceira_percentual > 0 and comissao_parceira_percentual <= 50),
  add column forma_recebimento_parceira text
    constraint aluno_assinaturas_forma_recebimento_parceira check (forma_recebimento_parceira in ('split', 'repasse')),
  add constraint aluno_assinaturas_parceira_completa check (
    (parceira_id is null and comissao_parceira_percentual is null and forma_recebimento_parceira is null)
    or (parceira_id is not null and comissao_parceira_percentual is not null and forma_recebimento_parceira is not null)
  );
comment on column public.aluno_assinaturas.comissao_parceira_percentual is
  'A porcentagem da parceira travada na assinatura (como valor_repasse_arke): a troca da comissão vale só para as assinaturas novas.';

-- Quem grava o vínculo com a parceira: o servidor (sem usuário) e as funções
-- que ligam `arke.parceira`. A tela não grava, nem a equipe da academia.
create or replace function public.proteger_vinculo_parceira()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_novo jsonb := to_jsonb(new);
  v_velho jsonb := case when tg_op = 'UPDATE' then to_jsonb(old) else '{}'::jsonb end;
begin
  if auth.uid() is null or coalesce(current_setting('arke.parceira', true), '') = 'sim' then
    return new;
  end if;
  if (v_novo -> 'parceira_id') is distinct from (v_velho -> 'parceira_id')
     and not (tg_op = 'INSERT' and v_novo ->> 'parceira_id' is null)
     or (v_novo ? 'comissao_parceira_percentual'
         and (v_novo -> 'comissao_parceira_percentual') is distinct from (v_velho -> 'comissao_parceira_percentual')
         and not (tg_op = 'INSERT' and v_novo ->> 'comissao_parceira_percentual' is null))
     or (v_novo ? 'forma_recebimento_parceira'
         and (v_novo -> 'forma_recebimento_parceira') is distinct from (v_velho -> 'forma_recebimento_parceira')
         and not (tg_op = 'INSERT' and v_novo ->> 'forma_recebimento_parceira' is null)) then
    raise exception 'O vínculo com a academia parceira é gravado pela venda do Método, na Visão Master.' using errcode = '42501';
  end if;
  return new;
end;
$$;
create trigger trg_proteger_vinculo_parceira before insert or update on public.alunos
  for each row execute function public.proteger_vinculo_parceira();
create trigger trg_proteger_vinculo_parceira before insert or update on public.aluno_assinaturas
  for each row execute function public.proteger_vinculo_parceira();
revoke execute on function public.proteger_vinculo_parceira() from public, anon, authenticated;

-- ── 4. A comissão ───────────────────────────────────────────────────────────
-- A conta mora em três lugares, que mudam juntos: aqui, src/lib/comissaoParceira.ts
-- e asaas-create-subscription/fluxo.ts (`comissaoParceira.test.ts` confere os
-- mesmos casos). Sem porcentagem, sem valor ou com a parceria parada: nula.
create or replace function public.comissao_parceira(_valor numeric, _percentual numeric, _ativa boolean)
returns numeric
language sql
immutable
set search_path = public
as $$
  select case
           when coalesce(_ativa, false) and _percentual > 0 and _valor > 0
             then round(_valor * _percentual / 100, 2)
         end;
$$;

revoke execute on function public.comissao_parceira(numeric, numeric, boolean) from public, anon;
grant execute on function public.comissao_parceira(numeric, numeric, boolean) to authenticated, service_role;

-- Parceria ativa: a organização parceira em `ativo` (ou `trial`, a homologação no sandbox).
create or replace function public.parceria_ativa(_organization_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((select o.parceira and o.status in ('ativo', 'trial') from public.organizations o where o.id = _organization_id), false);
$$;
revoke execute on function public.parceria_ativa(uuid) from public, anon, authenticated;
grant execute on function public.parceria_ativa(uuid) to service_role;

create table public.comissoes_parceira (
  id uuid primary key default gen_random_uuid(),
  -- A parceira que recebe (o tenant que vê a linha, pelas funções dela).
  organization_id uuid not null references public.organizations(id) on delete restrict,
  aluno_id uuid references public.alunos(id) on delete set null,
  aluno_assinatura_id uuid references public.aluno_assinaturas(id) on delete set null,
  -- Registro de dinheiro: a saída do aluno (que leva a assinatura e os
  -- pagamentos) deixa a comissão, com o id do Asaas para conferir.
  pagamento_id uuid unique references public.pagamentos(id) on delete set null,
  asaas_payment_id text,
  forma text not null constraint comissoes_parceira_forma check (forma in ('split', 'repasse')),
  valor_mensalidade numeric(10,2) not null,
  percentual numeric(5,2) not null,
  valor numeric(10,2) not null constraint comissoes_parceira_valor check (valor > 0),
  data_pagamento date not null,
  status text not null default 'confirmada' constraint comissoes_parceira_status check (status in ('confirmada', 'estornada')),
  estornada_em timestamptz,
  created_at timestamptz not null default now()
);

comment on table public.comissoes_parceira is
  'Cada comissão da parceira: uma por mensalidade do Método confirmada (20261486010000). Gravada pelo gatilho de pagamentos, na mesma transação do webhook. A saída do aluno a mantém (aluno_id nulo), porque é registro de dinheiro.';

create index idx_comissoes_parceira_org on public.comissoes_parceira (organization_id, data_pagamento desc);
create index idx_comissoes_parceira_aluno on public.comissoes_parceira (aluno_id) where aluno_id is not null;

-- Só o servidor: a parceira lê pelas funções dela; a Visão Master, pelas do Sócio.
alter table public.comissoes_parceira enable row level security;
revoke all on public.comissoes_parceira from anon, authenticated;
grant all on public.comissoes_parceira to service_role;

-- A comissão nasce com a mensalidade confirmada e segue o status dela. É
-- `after insert or update`: a cobrança pode nascer confirmada.
create or replace function public.registrar_comissao_parceira()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_ass record;
  v_valor numeric;
begin
  if new.status = 'confirmado' then
    select a.id, a.aluno_id, a.parceira_id, a.comissao_parceira_percentual, a.forma_recebimento_parceira
      into v_ass
      from public.aluno_assinaturas a
     where a.id = new.aluno_assinatura_id;
    if v_ass.parceira_id is null then
      return new;
    end if;
    -- No split, o Asaas já dividiu: a linha registra o que aconteceu, com a
    -- parceria parada ou não. No repasse, quem paga é a ArkeFit: parada, não paga.
    v_valor := public.comissao_parceira(
      new.valor, v_ass.comissao_parceira_percentual,
      v_ass.forma_recebimento_parceira = 'split' or public.parceria_ativa(v_ass.parceira_id)
    );
    if v_valor is null or v_valor <= 0 then
      return new;
    end if;
    insert into public.comissoes_parceira (organization_id, aluno_id, aluno_assinatura_id, pagamento_id, asaas_payment_id, forma,
                                           valor_mensalidade, percentual, valor, data_pagamento)
    values (v_ass.parceira_id, v_ass.aluno_id, v_ass.id, new.id, new.asaas_payment_id, v_ass.forma_recebimento_parceira,
            new.valor, v_ass.comissao_parceira_percentual, v_valor, coalesce(new.data_pagamento, current_date))
    on conflict (pagamento_id) do nothing;
  elsif new.status = 'estornado' then
    update public.comissoes_parceira
       set status = 'estornada', estornada_em = now()
     where pagamento_id = new.id and status = 'confirmada';
  end if;
  return new;
end;
$$;
create trigger trg_registrar_comissao_parceira after insert or update of status on public.pagamentos
  for each row execute function public.registrar_comissao_parceira();
revoke execute on function public.registrar_comissao_parceira() from public, anon, authenticated;

-- ── 5. As funções do Sócio e do Comercial ───────────────────────────────────
-- A comissão: do Sócio (has_role exige as duas etapas), com a trilha.
create or replace function public.definir_comissao_parceira(_organization_id uuid, _percentual numeric)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org public.organizations%rowtype;
  v_pct numeric := round(_percentual, 2);
begin
  if not public.has_role(auth.uid(), 'superadmin') then
    raise exception 'Só o Sócio da ArkeFit define a comissão da parceira.' using errcode = '42501';
  end if;
  if v_pct is not null and (v_pct <= 0 or v_pct > 50) then
    raise exception 'A comissão é uma porcentagem entre 0,01 e 50.' using errcode = '22023';
  end if;
  select * into v_org from public.organizations where id = _organization_id for update;
  if v_org.id is null or not v_org.parceira then
    raise exception 'Academia parceira não encontrada.' using errcode = 'P0002';
  end if;
  if v_org.comissao_parceira_percentual is not distinct from v_pct then
    return;
  end if;
  perform set_config('arke.parceira', 'sim', true);
  update public.organizations set comissao_parceira_percentual = v_pct where id = _organization_id;
  perform set_config('arke.parceira', '', true);
  perform public.registrar_auditoria(
    auth.uid(), 'parceira.comissao_definida', 'organizations', _organization_id, v_org.nome,
    jsonb_build_object('comissao_percentual', jsonb_build_object('de', v_org.comissao_parceira_percentual, 'para', v_pct))
  );
end;
$$;
revoke execute on function public.definir_comissao_parceira(uuid, numeric) from public, anon;
grant execute on function public.definir_comissao_parceira(uuid, numeric) to authenticated;

-- Como ela recebe: `split` (a carteira vem da ficha da organização, pelo
-- caminho que já confere e audita a carteira) ou `repasse` (a chave PIX). Do
-- Sócio, com a trilha: o destino do dinheiro.
create or replace function public.definir_recebimento_parceira(
  _organization_id uuid,
  _forma text,
  _chave_pix text default null,
  _tipo_chave text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org public.organizations%rowtype;
  v_chave text := nullif(btrim(coalesce(_chave_pix, '')), '');
  v_tipo text := nullif(upper(btrim(coalesce(_tipo_chave, ''))), '');
begin
  if not public.has_role(auth.uid(), 'superadmin') then
    raise exception 'Só o Sócio da ArkeFit define como a parceira recebe.' using errcode = '42501';
  end if;
  if _forma is null or _forma not in ('split', 'repasse') then
    raise exception 'A parceira recebe pelo split (carteira Asaas) ou pelo repasse (chave PIX).' using errcode = '22023';
  end if;
  if _forma = 'split' then
    v_chave := null;
    v_tipo := null;
  elsif v_chave is null or v_tipo is null or v_tipo not in ('CPF', 'CNPJ', 'EMAIL', 'PHONE', 'EVP') then
    raise exception 'No repasse, informe a chave PIX e o tipo dela.' using errcode = '22023';
  end if;
  if v_tipo in ('CPF', 'CNPJ', 'PHONE') then
    v_chave := regexp_replace(v_chave, '\D', '', 'g');
  end if;
  if (v_tipo = 'CPF' and length(v_chave) <> 11) or (v_tipo = 'CNPJ' and length(v_chave) <> 14)
     or (v_tipo = 'PHONE' and length(v_chave) not between 10 and 13)
     or (v_tipo = 'EMAIL' and v_chave !~ '^[^\s@]+@[^\s@]+\.[^\s@]+$') then
    raise exception 'A chave PIX não confere com o tipo.' using errcode = '22023';
  end if;

  select * into v_org from public.organizations where id = _organization_id for update;
  if v_org.id is null or not v_org.parceira then
    raise exception 'Academia parceira não encontrada.' using errcode = 'P0002';
  end if;
  if v_org.forma_recebimento_parceira is not distinct from _forma
     and v_org.chave_pix_parceira is not distinct from v_chave
     and v_org.chave_pix_tipo_parceira is not distinct from v_tipo then
    return;
  end if;
  perform set_config('arke.parceira', 'sim', true);
  update public.organizations
     set forma_recebimento_parceira = _forma, chave_pix_parceira = v_chave, chave_pix_tipo_parceira = v_tipo
   where id = _organization_id;
  perform set_config('arke.parceira', '', true);
  -- A chave vai à trilha só com os 4 últimos caracteres.
  perform public.registrar_auditoria(
    auth.uid(), 'parceira.recebimento_definido', 'organizations', _organization_id, v_org.nome,
    jsonb_build_object(
      'forma', jsonb_build_object('de', v_org.forma_recebimento_parceira, 'para', _forma),
      'chave_pix', jsonb_build_object('de', right(v_org.chave_pix_parceira, 4), 'para', right(v_chave, 4)),
      'tipo_chave', jsonb_build_object('de', v_org.chave_pix_tipo_parceira, 'para', v_tipo)
    )
  );
end;
$$;
revoke execute on function public.definir_recebimento_parceira(uuid, text, text, text) from public, anon;
grant execute on function public.definir_recebimento_parceira(uuid, text, text, text) to authenticated;

-- As parceiras para a Visão Master (área Comercial, que não lê `organizations`).
-- O dinheiro (a porcentagem e os ganhos) só para o Sócio e o Financeiro.
create or replace function public.parceiras_da_arkefit()
returns table (
  id uuid, nome text, slug text, status text,
  forma_recebimento text, tem_carteira boolean, chave_pix_final text,
  comissao_definida boolean, comissao_percentual numeric,
  dias integer, indicados integer, aderiram integer, ganhos_total numeric
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_dinheiro boolean;
begin
  if not public.acesso_arkefit('comercial') then
    raise exception 'Só a área Comercial da ArkeFit vê as parceiras.' using errcode = '42501';
  end if;
  v_dinheiro := public.acesso_arkefit('financeiro');
  return query
    select o.id, o.nome, o.slug, o.status::text,
           o.forma_recebimento_parceira,
           o.asaas_wallet_id is not null,
           right(o.chave_pix_parceira, 4),
           o.comissao_parceira_percentual is not null,
           case when v_dinheiro then o.comissao_parceira_percentual end,
           (select count(*)::int from public.dias_de_avaliacao d where d.organization_id = o.id),
           (select count(*)::int from public.leads_comerciais l where l.parceira_id = o.id),
           (select count(*)::int from public.leads_comerciais l where l.parceira_id = o.id and (l.status = 'ganho' or l.aluno_id is not null)),
           case when v_dinheiro then
             (select coalesce(sum(c.valor), 0) from public.comissoes_parceira c where c.organization_id = o.id and c.status = 'confirmada')
           end
      from public.organizations o
     where o.parceira
     order by o.nome;
end;
$$;
revoke execute on function public.parceiras_da_arkefit() from public, anon;
grant execute on function public.parceiras_da_arkefit() to authenticated;

-- ── 6. O que a parceira vê: só o comercial ──────────────────────────────────
-- A etapa do indicado, contada do lead (e do aluno que ele virou).
create or replace function public.indicados_da_parceira(_organization_id uuid)
returns table (
  lead_id uuid, nome text, data_avaliacao date, dia_avaliacao_id uuid,
  etapa text, aderiu_em date, ganho_acumulado numeric
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.gestao_da_parceira(_organization_id) then
    raise exception 'Só a gestão da academia parceira vê os indicados dela.' using errcode = '42501';
  end if;
  return query
    select l.id,
           l.nome,
           coalesce(d.data, (l.created_at at time zone 'America/Sao_Paulo')::date),
           l.dia_avaliacao_id,
           case
             when l.status = 'ganho' or l.aluno_id is not null then 'aderiu'
             when l.status = 'perdido' then 'nao_seguiu'
             when l.status in ('qualificacao', 'demonstracao', 'negociacao') then 'em_conversa'
             else 'avaliado'
           end,
           case
             when l.aluno_id is not null then (select (a.metodo_arke_ativado_em at time zone 'America/Sao_Paulo')::date from public.alunos a where a.id = l.aluno_id)
             when l.status = 'ganho' then (l.status_desde at time zone 'America/Sao_Paulo')::date
           end,
           coalesce((select sum(c.valor) from public.comissoes_parceira c
                      where c.organization_id = _organization_id and c.aluno_id = l.aluno_id and c.status = 'confirmada'), 0)
      from public.leads_comerciais l
      left join public.dias_de_avaliacao d on d.id = l.dia_avaliacao_id
     where l.parceira_id = _organization_id
     order by l.created_at desc;
end;
$$;
revoke execute on function public.indicados_da_parceira(uuid) from public, anon;
grant execute on function public.indicados_da_parceira(uuid) to authenticated;

create or replace function public.dias_da_parceira(_organization_id uuid)
returns table (id uuid, data date, local text, avaliados integer)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.gestao_da_parceira(_organization_id) then
    raise exception 'Só a gestão da academia parceira vê os dias de avaliação dela.' using errcode = '42501';
  end if;
  return query
    select d.id, d.data, d.local,
           (select count(*)::int from public.leads_comerciais l where l.dia_avaliacao_id = d.id)
      from public.dias_de_avaliacao d
     where d.organization_id = _organization_id
     order by d.data desc;
end;
$$;
revoke execute on function public.dias_da_parceira(uuid) from public, anon;
grant execute on function public.dias_da_parceira(uuid) to authenticated;

-- ── 7. O link do dia ────────────────────────────────────────────────────────
-- O aceite do Mapa no dia de avaliações: a mesma linha, mais a da parceira
-- (quem vê o nome e a adesão). O espelho de VERSAO_ACEITE_MAPA_DIA
-- (src/lib/consentimentoMapa.ts); o hash é do modelo, com {academia} e {parceira}.
create or replace function public.versao_aceite_mapa_dia()
returns text
language sql
immutable
set search_path = public
as $$ select '2026-12-01.dia'::text $$;

revoke execute on function public.versao_aceite_mapa_dia() from public, anon;
grant execute on function public.versao_aceite_mapa_dia() to authenticated, service_role;

-- A tabela de 20261483010000, com a linha nova (consentimentoMapa.test.ts confere).
create or replace function public.hash_texto_consentimento(_proposito text, _versao text)
returns text
language sql
immutable
set search_path = public
as $$
  select case _proposito || '@' || coalesce(_versao, '')
           when 'saude@2026-09-23' then '7917bba2d63139fcd507e40d98667254e897afd51091d8c4b4b6a3c691720bc1'
           when 'biometria@2026-10-03' then '72b7b71db4cc6355a8e834509eee84ee0987aea37b4ed026f0c998157e1d5b5f'
           when 'ia_anamnese@2026-09-23.4' then '2ed0994c040636d6fc4e03e633d1b01152873c37d6a4dde2ac769952bcc100b8'
           when 'ia_chat@2026-09-23.4' then 'e01ab8cfd98136124d012471e6abfccc3cba244ed81d3e521e488c9438d831f3'
           when 'fotos_postural@2026-11-25' then '6c5e0caf14ffc099d5e7b415d65b90b3fba3b67b9f61653fd2b781126d2cadda'
           when 'mapa@2026-11-25' then 'ea9d29e808d761583f66ae50a11b51672862fb8c3ca69245e43d046df8db2966'
           when 'postural_lead@2026-12-02' then 'f7abee7263eb7b0d43a24bbc9fc3fc603d3e57ab370e428ccc601c105d4e3561'
           when 'mapa@2026-12-01.dia' then '8405162c413431b97d21a71752684705be7b9674c350cb3677546bbbcb0ec216'
         end;
$$;

revoke execute on function public.hash_texto_consentimento(text, text) from public, anon;
grant execute on function public.hash_texto_consentimento(text, text) to authenticated, service_role;

-- O que a página pública do link mostra: o nome da parceira e a data. O código
-- é o do link; não diz nada sobre ninguém.
create or replace function public.obter_dia_avaliacao_publico(_codigo text)
returns table (parceira text, data date)
language sql
stable
security definer
set search_path = public
as $$
  select o.nome, d.data
    from public.dias_de_avaliacao d
    join public.organizations o on o.id = d.organization_id
   where d.codigo = lower(btrim(coalesce(_codigo, '')))
     and o.parceira and o.status in ('ativo', 'trial');
$$;
revoke execute on function public.obter_dia_avaliacao_publico(text) from public;
grant execute on function public.obter_dia_avaliacao_publico(text) to anon, authenticated;

-- A gravação do link do dia: o lead da frente pessoa física, com a parceira, o
-- dia e a origem `parceira`; o Mapa com o aceite do dia. Função própria, para
-- não mexer em `gravar_mapa_publico` (o link de sempre). Só a service role (a
-- edge function `mapa-publico`, que confere o freio e o captcha).
create or replace function public.gravar_mapa_publico_do_dia(
  _codigo text,
  _nome text,
  _telefone text,
  _respostas jsonb,
  _caminho text,
  _primeira_conquista smallint,
  _faixa_idade smallint,
  _user_agent text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_dia public.dias_de_avaliacao%rowtype;
  v_parceira text;
  v_org uuid;
  v_lead uuid;
  v_mapa uuid;
  v_versao text := public.versao_aceite_mapa_dia();
  v_nome text := left(regexp_replace(btrim(coalesce(_nome, '')), '\s+', ' ', 'g'), 120);
  v_tel text := left(regexp_replace(coalesce(_telefone, ''), '\D', '', 'g'), 13);
begin
  select d.* into v_dia from public.dias_de_avaliacao d where d.codigo = lower(btrim(coalesce(_codigo, '')));
  select o.nome into v_parceira from public.organizations o
   where o.id = v_dia.organization_id and o.parceira and o.status in ('ativo', 'trial');
  select o.id into v_org from public.organizations o where o.metodo_direto and o.status in ('ativo', 'trial') order by o.created_at limit 1;
  if v_dia.id is null or v_parceira is null or v_org is null then
    raise exception 'Dia de avaliações não encontrado.' using errcode = 'P0002';
  end if;
  if char_length(v_nome) < 2 or char_length(v_tel) < 10 then
    raise exception 'Informe o nome e o telefone com DDD.' using errcode = 'P0001';
  end if;
  if _faixa_idade is null or _faixa_idade = 0 then
    raise exception 'Responda na academia, com o seu responsável.' using errcode = 'P0001';
  end if;

  insert into public.leads_comerciais (frente, nome, telefone, origem, origem_detalhe, status, responsavel_id, parceira_id, dia_avaliacao_id)
  values ('pessoa_fisica', v_nome, v_tel, 'parceira', left(v_parceira, 60), 'novo', v_dia.conduzido_por, v_dia.organization_id, v_dia.id)
  returning id into v_lead;
  v_mapa := public.gravar_mapa(v_org, null, null, 'essencial', 'link', _respostas, _caminho,
                               _primeira_conquista, _faixa_idade, 30::smallint, _user_agent, null, v_lead);
  -- O aceite foi a linha do dia, com a parceira: a prova é dessa versão.
  update public.mapas
     set aceite_versao = v_versao, aceite_sha256 = public.hash_texto_consentimento('mapa', v_versao)
   where id = v_mapa;
  return jsonb_build_object('lead_comercial_id', v_lead, 'mapa_id', v_mapa);
end;
$$;
revoke execute on function public.gravar_mapa_publico_do_dia(text, text, text, jsonb, text, smallint, smallint, text) from public, anon, authenticated;
grant execute on function public.gravar_mapa_publico_do_dia(text, text, text, jsonb, text, smallint, smallint, text) to service_role;

-- ── 8. A venda liga o aluno à parceira ──────────────────────────────────────
-- O texto de 20261459010000, com o lead (opcional): na organização do Método
-- direto, o aluno recebe a parceira do lead, e o lead guarda o aluno. As
-- chamadas de três argumentos seguem iguais; a antiga sai para não haver duas.
drop function public.aderir_metodo_pela_arkefit(uuid, text, public.nivel_atacado);

create or replace function public.aderir_metodo_pela_arkefit(
  _organization_id uuid,
  _cpf text,
  _nivel public.nivel_atacado,
  _lead_comercial_id uuid default null
)
returns uuid
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_direto boolean;
  v_aluno uuid;
  v_cpf text := coalesce(public.cpf_sem_mascara(_cpf), '');
  v_parceira uuid;
begin
  if not public.acesso_arkefit('comercial') then
    raise exception 'Só a área Comercial da ArkeFit vende o Método pela Visão Master.' using errcode = '42501';
  end if;
  select o.metodo_direto into v_direto from public.organizations o where o.id = _organization_id;
  if v_direto is null then
    raise exception 'Academia não encontrada.' using errcode = 'no_data_found';
  end if;
  if _nivel not in ('integrado', 'elite') then
    raise exception 'Escolha o Integrado ou o Elite.' using errcode = '22023';
  end if;
  if not v_direto and public.repasse_arke(_organization_id, 100, _nivel::text) is null then
    raise exception 'Esta academia ainda não tem o repasse do Método negociado. Configure na ficha da organização.' using errcode = '22023';
  end if;
  if length(v_cpf) <> 11 then
    raise exception 'Informe o CPF do aluno.' using errcode = '22023';
  end if;

  select a.id into v_aluno
    from public.alunos a
    join public.profiles p on p.user_id = a.user_id
   where a.organization_id = _organization_id
     and p.cpf = public.cpf_sem_mascara(_cpf)
     and a.anonimizado_em is null
   limit 1;
  if v_aluno is null then
    raise exception 'Aluno não encontrado nesta academia.' using errcode = 'no_data_found';
  end if;

  update public.alunos
     set metodo_arke_status = 'ativo',
         metodo_arke_ativado_em = now(),
         metodo_arke_ativado_por = auth.uid(),
         nivel_atacado = _nivel
   where id = v_aluno
     and metodo_arke_status is distinct from 'ativo';

  -- O indicado da parceira: só no Método direto, e só um lead de pessoa física.
  if _lead_comercial_id is not null and v_direto then
    select l.parceira_id into v_parceira
      from public.leads_comerciais l
     where l.id = _lead_comercial_id and l.frente = 'pessoa_fisica';
    if not found then
      raise exception 'O lead da venda não foi encontrado.' using errcode = 'no_data_found';
    end if;
    update public.leads_comerciais set aluno_id = v_aluno where id = _lead_comercial_id;
    if v_parceira is not null then
      perform set_config('arke.parceira', 'sim', true);
      update public.alunos set parceira_id = v_parceira where id = v_aluno and parceira_id is null;
      perform set_config('arke.parceira', '', true);
    end if;
  end if;
  return v_aluno;
end;
$function$;
revoke execute on function public.aderir_metodo_pela_arkefit(uuid, text, public.nivel_atacado, uuid) from public, anon;
grant execute on function public.aderir_metodo_pela_arkefit(uuid, text, public.nivel_atacado, uuid) to authenticated;
