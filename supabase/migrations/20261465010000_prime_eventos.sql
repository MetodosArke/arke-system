-- Sem esperar trava: se a tabela estiver ocupada, a migration falha e é rodada de novo,
-- em vez de fazer o app e a catraca esperarem atrás dela.
set lock_timeout = '5s';

-- A Prospecção com o Prime (24/11/2026, docs/INTEGRACAO_PRIME.md): os avisos
-- que o Prime manda para `prime-webhook` (resultado de ligação, mensagem no
-- WhatsApp, contato novo, conversa passada, horário marcado). A base de
-- academias continua no Prime; aqui fica só o aviso.
--
-- Tabela da plataforma, sem `organization_id`, como exceção declarada: os
-- avisos são da venda da própria ArkeFit, e não de uma academia.

create table public.prime_eventos (
  id uuid primary key default gen_random_uuid(),
  prime_id text not null unique,
  evento text not null,
  quando timestamptz,
  dados jsonb not null default '{}'::jsonb,
  recebido_em timestamptz not null default now()
);

create index prime_eventos_recebido_em_idx on public.prime_eventos (recebido_em desc);

comment on table public.prime_eventos is
  'Os avisos do Prime (Prospecção). Grava a função prime-webhook, pela service role; lê a área comercial da Visão Master. Sem organization_id: é da venda da ArkeFit. Sai depois de 12 meses.';

alter table public.prime_eventos enable row level security;
revoke all on public.prime_eventos from anon, authenticated;
grant select on public.prime_eventos to authenticated;
grant select, insert, delete on public.prime_eventos to service_role;

-- Só leitura, e só da área comercial (o Sócio e o Comercial, com as duas etapas).
create policy "leitura" on public.prime_eventos for select to authenticated
  using ((select public.acesso_arkefit('comercial')));

-- O aviso traz o nome e o telefone do contato da academia e o texto da
-- mensagem: sai depois de 12 meses, como o contato comercial parado.
create or replace function public.limpar_prime_eventos()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  apagados integer;
begin
  delete from public.prime_eventos where recebido_em < now() - interval '12 months';
  get diagnostics apagados = row_count;
  return apagados;
end;
$$;

revoke all on function public.limpar_prime_eventos() from public, anon, authenticated;

select cron.schedule('arke-retencao-prime-eventos', '50 3 * * *', $cmd$select public.limpar_prime_eventos()$cmd$);
