-- Sem esperar trava: se a tabela estiver ocupada, a migration falha e é rodada de novo.
set lock_timeout = '5s';

-- O balanço da academia (pedido do André, 09/12/2026): peça financeira do mapa
-- EcoMQV × ArkeFit. É opcional e não trava a implantação: a gestão informa o que
-- tem e o que deve numa data, e a tela calcula o patrimônio e a liquidez.
-- Valores informados pela gestão, não lidos de banco nenhum.
create table if not exists public.balanco_academia (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  data_referencia date not null default current_date,
  caixa_bancos numeric(14,2) not null default 0 check (caixa_bancos >= 0),
  contas_a_receber numeric(14,2) not null default 0 check (contas_a_receber >= 0),
  equipamentos numeric(14,2) not null default 0 check (equipamentos >= 0),
  outros_ativos numeric(14,2) not null default 0 check (outros_ativos >= 0),
  contas_a_pagar numeric(14,2) not null default 0 check (contas_a_pagar >= 0),
  emprestimos_curto numeric(14,2) not null default 0 check (emprestimos_curto >= 0),
  emprestimos_longo numeric(14,2) not null default 0 check (emprestimos_longo >= 0),
  outras_dividas numeric(14,2) not null default 0 check (outras_dividas >= 0),
  atualizado_por uuid references auth.users(id) default auth.uid(),
  atualizado_em timestamptz not null default now(),
  unique (organization_id, data_referencia)
);

alter table public.balanco_academia enable row level security;
-- Só a gestão: é o retrato do dinheiro da academia.
create policy "leitura" on public.balanco_academia for select to authenticated
  using (public.has_org_role(auth.uid(), organization_id, 'gestor'));
create policy "inclusao" on public.balanco_academia for insert to authenticated
  with check (public.has_org_role(auth.uid(), organization_id, 'gestor'));
create policy "alteracao" on public.balanco_academia for update to authenticated
  using (public.has_org_role(auth.uid(), organization_id, 'gestor'))
  with check (public.has_org_role(auth.uid(), organization_id, 'gestor'));
create policy "exclusao" on public.balanco_academia for delete to authenticated
  using (public.has_org_role(auth.uid(), organization_id, 'gestor'));
create policy "duas etapas" on public.balanco_academia as restrictive for all to authenticated
  using ((select public.sessao_cumpre_duas_etapas()))
  with check ((select public.sessao_cumpre_duas_etapas()));
revoke all on public.balanco_academia from anon;
