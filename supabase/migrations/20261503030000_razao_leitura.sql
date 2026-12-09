set lock_timeout = '5s';

-- Leitura do razão de pagamentos (spec 2026-12-09-razao-pagamentos):
--   · a gestão lê só as contas da própria academia;
--   · a área Financeiro da ArkeFit lê tudo, inclusive as contas da ArkeFit (organization_id nulo).
-- Ninguém escreve pela API: só as funções do razão e o asaas-reconciliar (service role).
-- Uma regra por tabela e operação; as duas etapas por cima, como no balanço.

grant select on public.razao_contas, public.razao_lancamentos, public.razao_conciliacoes to authenticated;

create policy "leitura" on public.razao_contas for select to authenticated
  using (
    (organization_id is not null and public.has_org_role(auth.uid(), organization_id, 'gestor'))
    or (select public.acesso_arkefit('financeiro'))
  );
create policy "duas etapas" on public.razao_contas as restrictive for select to authenticated
  using ((select public.sessao_cumpre_duas_etapas()));

create policy "leitura" on public.razao_lancamentos for select to authenticated
  using (exists (select 1 from public.razao_contas k where k.id = conta_id));  -- herda a regra da conta
create policy "duas etapas" on public.razao_lancamentos as restrictive for select to authenticated
  using ((select public.sessao_cumpre_duas_etapas()));

create policy "leitura" on public.razao_conciliacoes for select to authenticated
  using (
    (organization_id is not null and public.has_org_role(auth.uid(), organization_id, 'gestor'))
    or (select public.acesso_arkefit('financeiro'))
  );
create policy "duas etapas" on public.razao_conciliacoes as restrictive for select to authenticated
  using ((select public.sessao_cumpre_duas_etapas()));

-- O extrato da academia: saldo por tipo de conta e a última conciliação. Segue o RLS de quem pede.
create view public.razao_extrato_academia with (security_invoker = true) as
select
  k.organization_id,
  k.tipo,
  coalesce(sum(l.valor_centavos), 0)::bigint as saldo_centavos,
  c.dia as ultima_conciliacao,
  c.situacao
from public.razao_contas k
left join public.razao_lancamentos l on l.conta_id = k.id
left join lateral (
  select rc.dia, rc.situacao from public.razao_conciliacoes rc
   where rc.organization_id = k.organization_id
   order by rc.dia desc, rc.executada_em desc limit 1
) c on true
where k.organization_id is not null
group by k.organization_id, k.tipo, c.dia, c.situacao;

comment on view public.razao_extrato_academia is
  'Extrato conciliado da academia (Gestão 360). security_invoker: a gestão vê só a dela.';
grant select on public.razao_extrato_academia to authenticated;
