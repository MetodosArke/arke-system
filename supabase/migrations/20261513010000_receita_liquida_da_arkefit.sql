-- O Financeiro único (16/12/2026): a receita da ArkeFit separada por origem.
--
-- `get_superadmin_receita_historica` ganha `liquido_b2b` (a mensalidade das
-- academias, já sem a tarifa do Asaas), e a tela nova mostra só o dinheiro da
-- ArkeFit: o `repasse_arke` é o total, e a parte do Método é a diferença.
-- A coluna entra no fim, então a tela publicada segue lendo como antes.
set lock_timeout = '5s';

-- O tipo do retorno muda, e `create or replace` não aceita: cai e nasce na mesma transação.
drop function if exists public.get_superadmin_receita_historica(integer);

create function public.get_superadmin_receita_historica(_meses integer default 12)
returns table(mes date, receita_metodo_arke numeric, receita_mensalidades numeric, receita_b2b numeric, receita_total numeric,
              repasse_arke numeric, mrr_contratado numeric, arr_contratado numeric, liquido_b2b numeric)
language plpgsql
stable security definer
set search_path to 'public'
as $function$
declare
  v_meses integer := least(greatest(coalesce(_meses, 12), 1), 36);
begin
  if not public.acesso_arkefit('financeiro') then
    raise exception 'Acesso restrito à equipe da ArkeFit.' using errcode = '42501';
  end if;

  return query
  with meses as (
    select generate_series(
             date_trunc('month', current_date) - make_interval(months => v_meses - 1),
             date_trunc('month', current_date),
             interval '1 month'
           )::date as mes
  ),
  pag as (
    select date_trunc('month', data_pagamento)::date as mes,
           sum(valor) as bruto,
           sum(coalesce(valor_repasse_arke, 0) - coalesce(taxa_gateway, 0)) as repasse
      from public.pagamentos
     where status = 'confirmado' and data_pagamento is not null and not public.organizacao_ficticia(organization_id)
     group by 1
  ),
  mens as (
    select date_trunc('month', data_pagamento)::date as mes,
           sum(valor) as bruto,
           sum(coalesce(valor_repasse_arke, 0) - coalesce(taxa_gateway, 0)) as repasse
      from public.mensalidades
     where status = 'confirmado' and data_pagamento is not null and not public.organizacao_ficticia(organization_id)
     group by 1
  ),
  b2b as (
    select date_trunc('month', data_pagamento)::date as mes,
           sum(valor) as bruto,
           sum(valor - coalesce(taxa_gateway, 0)) as repasse
      from public.cobrancas_b2b
     where status = 'confirmado' and data_pagamento is not null and not public.organizacao_ficticia(organization_id)
     group by 1
  ),
  snap as (
    select distinct on (date_trunc('month', data))
           date_trunc('month', data)::date as mes,
           mrr_global,
           arr_global
      from public.metricas_mrr_snapshot
     order by date_trunc('month', data), data desc
  )
  select
    m.mes,
    coalesce(p.bruto, 0)::numeric,
    coalesce(mn.bruto, 0)::numeric,
    coalesce(b.bruto, 0)::numeric,
    (coalesce(p.bruto, 0) + coalesce(mn.bruto, 0) + coalesce(b.bruto, 0))::numeric,
    (coalesce(p.repasse, 0) + coalesce(mn.repasse, 0) + coalesce(b.repasse, 0))::numeric,
    s.mrr_global,
    s.arr_global,
    coalesce(b.repasse, 0)::numeric
  from meses m
  left join pag p on p.mes = m.mes
  left join mens mn on mn.mes = m.mes
  left join b2b b on b.mes = m.mes
  left join snap s on s.mes = m.mes
  order by m.mes;
end;
$function$;

revoke all on function public.get_superadmin_receita_historica(integer) from public, anon;
grant execute on function public.get_superadmin_receita_historica(integer) to authenticated;
