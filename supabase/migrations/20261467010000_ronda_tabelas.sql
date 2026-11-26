set lock_timeout = '5s';

-- Ronda Diária (25/11/2026, docs/superpowers/specs/2026-11-25-ronda-diaria-design.md):
-- a foto do dia (itens), os contatos registrados e os textos por fase.

create table public.ronda_itens (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  data date not null,
  fase text not null check (fase in ('lead_novo', 'experimental_amanha', 'visitou_nao_fechou', 'indicacao',
                                     'renovacao', 'mensalidade_atrasada', 'ex_aluno',
                                     'faltoso', 'risco', 'pos_venda', 'aniversario', 'retorno')),
  aluno_id uuid references public.alunos(id) on delete cascade,
  lead_id uuid references public.leads(id) on delete cascade,
  tarefa_id uuid references public.tarefas(id) on delete set null,
  responsavel_id uuid references auth.users(id) on delete set null,
  motivo text not null,
  feito_em timestamptz,
  feito_por uuid references auth.users(id) on delete set null,
  contato_id uuid,
  created_at timestamptz not null default now(),
  check ((aluno_id is null) <> (lead_id is null))
);

create unique index ronda_itens_aluno_unico on public.ronda_itens (organization_id, data, fase, aluno_id) where aluno_id is not null;
create unique index ronda_itens_lead_unico on public.ronda_itens (organization_id, data, fase, lead_id) where lead_id is not null;
create index ronda_itens_dia_idx on public.ronda_itens (organization_id, data);

create table public.ronda_contatos (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  aluno_id uuid references public.alunos(id) on delete cascade,
  lead_id uuid references public.leads(id) on delete cascade,
  item_id uuid references public.ronda_itens(id) on delete set null,
  canal text not null check (canal in ('ligacao', 'whatsapp', 'email', 'pessoal')),
  resultado text not null check (resultado in ('registro', 'objecao', 'agendado')),
  objecao text,
  agendado_para timestamptz,
  comentario text not null check (length(btrim(comentario)) > 0),
  criado_por uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  check ((aluno_id is null) <> (lead_id is null)),
  check (resultado <> 'objecao' or length(btrim(coalesce(objecao, ''))) > 0),
  check (resultado <> 'agendado' or agendado_para is not null)
);

create index ronda_contatos_aluno_idx on public.ronda_contatos (aluno_id, created_at desc) where aluno_id is not null;
create index ronda_contatos_lead_idx on public.ronda_contatos (lead_id, created_at desc) where lead_id is not null;
create index ronda_contatos_retorno_idx on public.ronda_contatos (organization_id, agendado_para) where resultado = 'agendado';

alter table public.ronda_itens add constraint ronda_itens_contato_fk foreign key (contato_id) references public.ronda_contatos(id) on delete set null;

create table public.ronda_scripts (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid references public.organizations(id) on delete cascade,
  fase text not null check (fase in ('lead_novo', 'experimental_amanha', 'visitou_nao_fechou', 'indicacao',
                                     'renovacao', 'mensalidade_atrasada', 'ex_aluno',
                                     'faltoso', 'risco', 'pos_venda', 'aniversario', 'retorno')),
  texto text not null check (length(btrim(texto)) > 0),
  updated_at timestamptz not null default now()
);

create unique index ronda_scripts_academia_unico on public.ronda_scripts (organization_id, fase) where organization_id is not null;
create unique index ronda_scripts_padrao_unico on public.ronda_scripts (fase) where organization_id is null;

comment on table public.ronda_scripts is
  'Textos da Ronda por fase. organization_id nulo é o padrão da ArkeFit; o da academia vence. Exceção declarada: a linha padrão não tem academia.';

-- Quem vê um item: gestor e recepção, a academia inteira; professor, os
-- dele e os gerais. A tarefa de saúde nunca vira item (gerar_ronda_do_dia).
create or replace function public.pode_ver_item_ronda(_organization_id uuid, _responsavel_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.organization_members m
    where m.user_id = auth.uid() and m.organization_id = _organization_id and m.status = 'active'
      and (m.role in ('gestor', 'recepcao')
           or (m.role = 'professor' and (_responsavel_id is null or _responsavel_id = auth.uid())))
  )
$$;

revoke all on function public.pode_ver_item_ronda(uuid, uuid) from public, anon;
grant execute on function public.pode_ver_item_ronda(uuid, uuid) to authenticated;

alter table public.ronda_itens enable row level security;
alter table public.ronda_contatos enable row level security;
alter table public.ronda_scripts enable row level security;

-- Itens e contatos: só leitura pela API. Grava a rotina, o gatilho do lead
-- novo e a RPC registrar_contato_ronda (security definer).
revoke all on public.ronda_itens, public.ronda_contatos, public.ronda_scripts from anon, authenticated;
grant select on public.ronda_itens, public.ronda_contatos to authenticated;
grant select, insert, update on public.ronda_scripts to authenticated;
grant all on public.ronda_itens, public.ronda_contatos, public.ronda_scripts to service_role;

create policy "leitura" on public.ronda_itens for select to authenticated
  using (public.pode_ver_item_ronda(organization_id, responsavel_id));

-- O histórico de contatos: gestor, recepção e professor (quem trabalha a
-- Ronda). A nutricionista fica de fora: não tem a tela.
create policy "leitura" on public.ronda_contatos for select to authenticated
  using (public.pode_ver_item_ronda(organization_id, null));

-- Dado de aluno: as duas etapas da gestão valem aqui também (20261363010000).
create policy "duas etapas" on public.ronda_itens as restrictive for all to authenticated
  using ((select public.sessao_cumpre_duas_etapas()))
  with check ((select public.sessao_cumpre_duas_etapas()));

create policy "duas etapas" on public.ronda_contatos as restrictive for all to authenticated
  using ((select public.sessao_cumpre_duas_etapas()))
  with check ((select public.sessao_cumpre_duas_etapas()));

create policy "leitura" on public.ronda_scripts for select to authenticated
  using (organization_id is null or (select public.is_org_staff(auth.uid(), organization_id)));

-- O gestor é por academia (organization_members), por isso has_org_role.
create policy "inclusao" on public.ronda_scripts for insert to authenticated
  with check (organization_id is not null and (select public.has_org_role(auth.uid(), organization_id, 'gestor')));

create policy "alteracao" on public.ronda_scripts for update to authenticated
  using (organization_id is not null and (select public.has_org_role(auth.uid(), organization_id, 'gestor')))
  with check (organization_id is not null and (select public.has_org_role(auth.uid(), organization_id, 'gestor')));

insert into public.ronda_scripts (organization_id, fase, texto) values
  (null, 'lead_novo', 'Oi, {primeiro_nome}! Aqui é da {academia}. Vi que você se interessou pela academia. Posso te ajudar a escolher o melhor horário para conhecer?'),
  (null, 'experimental_amanha', 'Oi, {primeiro_nome}! Passando para confirmar sua aula experimental amanhã na {academia}. Está tudo certo?'),
  (null, 'visitou_nao_fechou', 'Oi, {primeiro_nome}! Obrigado por conhecer a {academia} ontem. O que achou? Ficou alguma dúvida para começar?'),
  (null, 'indicacao', 'Oi, {primeiro_nome}! Aqui é da {academia}. Um amigo seu indicou a gente. Que tal vir conhecer?'),
  (null, 'renovacao', 'Oi, {primeiro_nome}! Seu plano na {academia} renova nos próximos dias. Como está sendo seguir seu plano até aqui?'),
  (null, 'mensalidade_atrasada', 'Oi, {primeiro_nome}! Aqui é da {academia}. Notamos uma mensalidade em aberto. Posso te ajudar a regularizar?'),
  (null, 'ex_aluno', 'Oi, {primeiro_nome}! Sentimos sua falta na {academia}. Temos novidades e adoraríamos te ver de volta. Podemos conversar?'),
  (null, 'faltoso', 'Oi, {primeiro_nome}! Sentimos sua falta nos treinos. Está tudo bem? Posso te ajudar a encaixar os treinos na rotina?'),
  (null, 'risco', 'Oi, {primeiro_nome}! Como está sendo seguir seu plano? Quero entender como posso te ajudar a manter o ritmo.'),
  (null, 'pos_venda', 'Oi, {primeiro_nome}! Como estão seus primeiros tempos na {academia}? Quero saber como está sendo e se precisa de algo.'),
  (null, 'aniversario', 'Feliz aniversário, {primeiro_nome}! Toda a equipe da {academia} te deseja um ótimo dia.'),
  (null, 'retorno', 'Oi, {primeiro_nome}! Como combinado, estou retornando o contato. Podemos conversar agora?');
