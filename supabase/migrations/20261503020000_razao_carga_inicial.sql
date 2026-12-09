set lock_timeout = '5s';

-- Carga inicial do razão: lança, uma vez só, as cobranças que já existiam antes dos
-- gatilhos de 20261503010000, na ordem em que nasceram. razao_lancar() é idempotente
-- (não lança o mesmo evento duas vezes), então rodar de novo não duplica nada.
do $$
declare
  r record;
begin
  for r in
    select 'mensalidades' as t, id, status::text as s, created_at from public.mensalidades
    union all select 'cobrancas_avulsas', id, status::text, created_at from public.cobrancas_avulsas
    union all select 'pagamentos', id, status::text, created_at from public.pagamentos
    union all select 'cobrancas_b2b', id, status, created_at from public.cobrancas_b2b
    order by created_at
  loop
    perform public.razao_lancar(r.t, r.id, 'emitida');
    if r.s in ('confirmado', 'estornado') then
      perform public.razao_lancar(r.t, r.id, 'confirmada');
    end if;
    if r.s = 'estornado' then
      perform public.razao_lancar(r.t, r.id, 'estornada');
    elsif r.s = 'cancelado' then
      perform public.razao_lancar(r.t, r.id, 'cancelada');
    end if;
  end loop;
end $$;
