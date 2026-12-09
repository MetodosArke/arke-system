-- Sem esperar trava: se a tabela estiver ocupada, a migration falha e é rodada de novo.
set lock_timeout = '5s';

-- O coordenador (pedido do André, 09/12/2026): a regra do EcoMQV, com o nosso
-- número. A ficha que partiu do Mapa e mudou mais de 40% vai ao coordenador antes
-- de chegar ao aluno. O coordenador é um professor com a marca: um papel novo em
-- `app_role` obrigaria a revisar as funções e regras que conferem 'professor'.
-- Academia sem coordenador segue publicando como sempre.

-- ── 1. A marca ──────────────────────────────────────────────────────────────
alter table public.organization_members add column if not exists coordenador boolean not null default false;
comment on column public.organization_members.coordenador is
  'Professor que aprova a ficha que mudou mais de 40% da sugerida pelo Mapa. Só a gestão marca (definir_coordenador).';

-- A gestão marca e desmarca; vai à auditoria, só com ids.
create or replace function public.definir_coordenador(_member_id uuid, _coordenador boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid;
  v_role public.app_role;
begin
  select organization_id, role into v_org, v_role from public.organization_members where id = _member_id;
  if v_org is null then
    raise exception 'Pessoa da equipe não encontrada.' using errcode = 'no_data_found';
  end if;
  if not public.has_org_role(auth.uid(), v_org, 'gestor') then
    raise exception 'Só a gestão da academia define o coordenador.' using errcode = '42501';
  end if;
  if _coordenador and v_role <> 'professor' then
    raise exception 'O coordenador é um professor da equipe.' using errcode = '22023';
  end if;
  update public.organization_members set coordenador = _coordenador where id = _member_id;
  perform public.registrar_auditoria(auth.uid(), 'definir_coordenador', 'organization_members', _member_id,
    (select nome from public.organizations where id = v_org), jsonb_build_object('coordenador', _coordenador));
end;
$$;
revoke execute on function public.definir_coordenador(uuid, boolean) from public, anon;
grant execute on function public.definir_coordenador(uuid, boolean) to authenticated;

-- A academia tem coordenador? (a tela decide se a regra vale)
create or replace function public.academia_tem_coordenador(_organization_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.organization_members m
     where m.organization_id = _organization_id and m.coordenador and m.status = 'active' and m.role = 'professor'
  ) and exists (
    select 1 from public.organization_members eu
     where eu.organization_id = _organization_id and eu.user_id = auth.uid() and eu.status = 'active'
  );
$$;
revoke execute on function public.academia_tem_coordenador(uuid) from public, anon;
grant execute on function public.academia_tem_coordenador(uuid) to authenticated;

-- ── 2. O pedido de aprovação ────────────────────────────────────────────────
create table if not exists public.treino_aprovacoes (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  aluno_id uuid not null references public.alunos(id) on delete cascade,
  titulo text not null,
  itens jsonb not null,
  validade_inicio date not null default current_date,
  validade_fim date,
  mudanca numeric(4,3) not null check (mudanca between 0 and 1),
  pedido_por uuid not null references auth.users(id),
  pedido_em timestamptz not null default now(),
  status text not null default 'pendente' check (status in ('pendente', 'aprovado', 'recusado')),
  decidido_por uuid references auth.users(id),
  decidido_em timestamptz,
  motivo text check (length(motivo) <= 500),
  treino_id uuid references public.treinos(id) on delete set null
);
create index if not exists idx_treino_aprovacoes_pendentes on public.treino_aprovacoes (organization_id) where status = 'pendente';
create unique index if not exists idx_treino_aprovacoes_um_por_aluno on public.treino_aprovacoes (aluno_id) where status = 'pendente';

alter table public.treino_aprovacoes enable row level security;
-- Quem prescreve na academia vê os pedidos dela (gestão e professores); grava só por função.
create policy "leitura" on public.treino_aprovacoes for select to authenticated
  using (public.has_org_role(auth.uid(), organization_id, 'gestor') or public.has_org_role(auth.uid(), organization_id, 'professor'));
create policy "duas etapas" on public.treino_aprovacoes as restrictive for all to authenticated
  using ((select public.sessao_cumpre_duas_etapas()))
  with check ((select public.sessao_cumpre_duas_etapas()));
revoke all on public.treino_aprovacoes from anon;

-- O professor manda a ficha ao coordenador. Conferências do treino ficam com
-- `publicar_treino_do_zero`, que roda de novo na aprovação.
create or replace function public.pedir_aprovacao_treino(
  _aluno_id uuid, _titulo text, _itens jsonb, _mudanca numeric,
  _validade_inicio date default current_date, _validade_fim date default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid;
  v_metodo boolean;
  v_id uuid;
begin
  select organization_id, metodo_arke_status = 'ativo' into v_org, v_metodo from public.alunos where id = _aluno_id and anonimizado_em is null;
  if v_org is null then
    raise exception 'Aluno não encontrado.' using errcode = 'no_data_found';
  end if;
  if v_metodo then
    raise exception 'O treino do aluno do Método é da equipe da ArkeFit.' using errcode = '42501';
  end if;
  if not (public.has_org_role(auth.uid(), v_org, 'professor') or public.has_org_role(auth.uid(), v_org, 'gestor')) then
    raise exception 'Só o professor ou a gestão da academia pedem a aprovação.' using errcode = '42501';
  end if;
  if coalesce(btrim(_titulo), '') = '' or _itens is null or jsonb_typeof(_itens) <> 'array' or jsonb_array_length(_itens) = 0 then
    raise exception 'Monte o treino e dê um título antes de enviar.' using errcode = '22023';
  end if;
  if jsonb_array_length(_itens) > 150 then
    raise exception 'O treino passa de 150 exercícios.' using errcode = '22023';
  end if;
  if exists (select 1 from public.treino_aprovacoes where aluno_id = _aluno_id and status = 'pendente') then
    raise exception 'Já há uma ficha deste aluno esperando o coordenador.' using errcode = 'P0001';
  end if;
  insert into public.treino_aprovacoes (organization_id, aluno_id, titulo, itens, validade_inicio, validade_fim, mudanca, pedido_por)
  values (v_org, _aluno_id, btrim(_titulo), _itens, coalesce(_validade_inicio, current_date), _validade_fim,
          least(1, greatest(0, coalesce(_mudanca, 0))), auth.uid())
  returning id into v_id;
  return v_id;
end;
$$;
revoke execute on function public.pedir_aprovacao_treino(uuid, text, jsonb, numeric, date, date) from public, anon;
grant execute on function public.pedir_aprovacao_treino(uuid, text, jsonb, numeric, date, date) to authenticated;

-- O coordenador (ou a gestão) aprova, e o treino sai publicado por quem aprovou,
-- pelas mesmas conferências de sempre; ou recusa, com o motivo para o professor.
create or replace function public.decidir_aprovacao_treino(_id uuid, _aprovar boolean, _motivo text default null)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  p public.treino_aprovacoes;
  v_treino uuid;
begin
  select * into p from public.treino_aprovacoes where id = _id for update;
  if p.id is null or p.status <> 'pendente' then
    raise exception 'Este pedido já foi decidido ou não existe.' using errcode = 'P0001';
  end if;
  if not (
    public.has_org_role(auth.uid(), p.organization_id, 'gestor')
    or exists (select 1 from public.organization_members m
                where m.organization_id = p.organization_id and m.user_id = auth.uid()
                  and m.status = 'active' and m.role = 'professor' and m.coordenador)
  ) then
    raise exception 'Só o coordenador ou a gestão decidem.' using errcode = '42501';
  end if;
  if _aprovar then
    v_treino := public.publicar_treino_do_zero(p.aluno_id, p.titulo, p.itens, p.validade_inicio, p.validade_fim);
  end if;
  update public.treino_aprovacoes
     set status = case when _aprovar then 'aprovado' else 'recusado' end,
         decidido_por = auth.uid(), decidido_em = now(),
         motivo = nullif(btrim(coalesce(_motivo, '')), ''), treino_id = v_treino
   where id = _id;
  return v_treino;
end;
$$;
revoke execute on function public.decidir_aprovacao_treino(uuid, boolean, text) from public, anon;
grant execute on function public.decidir_aprovacao_treino(uuid, boolean, text) to authenticated;
