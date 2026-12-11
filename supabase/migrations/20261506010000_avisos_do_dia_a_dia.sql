set lock_timeout = '5s';

-- Avisos do dia a dia (11/12/2026): toda comunicação entre a equipe (mentor ou
-- academia) e o aluno tem aviso no celular. O chat, o comunicado, a
-- pré-consulta D-3, a cobrança e a retenção já tinham; faltavam a consulta
-- marcada, remarcada ou cancelada, o treino e a dieta novos, a avaliação
-- física, a aula cancelada ou confirmada pela academia e, para o mentor, a
-- pré-consulta respondida e o check-in da semana.
--
-- Cada acontecimento entra numa fila (`avisos_pendentes`) pelo gatilho da
-- tabela; a função `avisar`, chamada pelo cron a cada minuto, reserva e envia.
-- Quem fez a ação não recebe o aviso dela. O texto mora na função
-- (supabase/functions/avisar/regras.ts) e não diz nome, hora nem saúde.

create table if not exists public.avisos_pendentes (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  para_user_id uuid not null references auth.users(id) on delete cascade,
  tipo text not null,
  ref_id uuid not null,
  criado_em timestamptz not null default now(),
  enviado_em timestamptz
);
create index if not exists avisos_pendentes_fila on public.avisos_pendentes (criado_em) where enviado_em is null;
-- Só do servidor: RLS ligado e sem regra.
alter table public.avisos_pendentes enable row level security;

create or replace function public.enfileirar_aviso(_org uuid, _para uuid, _tipo text, _ref uuid)
returns void
language sql
security definer
set search_path to 'public'
as $$
  insert into public.avisos_pendentes (organization_id, para_user_id, tipo, ref_id)
  select _org, _para, _tipo, _ref
   where _para is not null and _para is distinct from auth.uid();
$$;
revoke execute on function public.enfileirar_aviso(uuid, uuid, text, uuid) from public, anon, authenticated;

-- O usuário do aluno, fora o anonimizado.
create or replace function public.usuario_do_aluno_para_aviso(_aluno uuid)
returns uuid
language sql
stable
security definer
set search_path to 'public'
as $$
  select user_id from public.alunos where id = _aluno and anonimizado_em is null;
$$;
revoke execute on function public.usuario_do_aluno_para_aviso(uuid) from public, anon, authenticated;

-- Consulta do Método: marcada, remarcada (outro horário) ou cancelada depois de marcada.
create or replace function public.aviso_da_consulta()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  _tipo text;
  _marcada boolean := new.status in ('marcada', 'remarcada');
  _estava boolean := tg_op = 'UPDATE' and old.status in ('marcada', 'remarcada');
begin
  if _marcada and not _estava then _tipo := 'consulta_marcada';
  elsif _marcada and _estava and new.marcada_para is distinct from old.marcada_para then _tipo := 'consulta_remarcada';
  elsif new.status = 'cancelada' and _estava then _tipo := 'consulta_cancelada';
  end if;
  if _tipo is not null then
    perform public.enfileirar_aviso(new.organization_id, public.usuario_do_aluno_para_aviso(new.aluno_id), _tipo, new.id);
  end if;
  return null;
end;
$$;
drop trigger if exists trg_aviso_da_consulta on public.consultas_metodo;
create trigger trg_aviso_da_consulta after insert or update of status, marcada_para on public.consultas_metodo
  for each row execute function public.aviso_da_consulta();

-- Treino e dieta: o publicado (ativo) que não estava ativo.
create or replace function public.aviso_do_plano()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $$
begin
  if new.status = 'ativo' and (tg_op = 'INSERT' or old.status is distinct from 'ativo') then
    perform public.enfileirar_aviso(new.organization_id, public.usuario_do_aluno_para_aviso(new.aluno_id),
      case tg_table_name when 'treinos' then 'treino_novo' else 'dieta_nova' end, new.id);
  end if;
  return null;
end;
$$;
drop trigger if exists trg_aviso_do_treino on public.treinos;
create trigger trg_aviso_do_treino after insert or update of status on public.treinos
  for each row execute function public.aviso_do_plano();
drop trigger if exists trg_aviso_da_dieta on public.dietas;
create trigger trg_aviso_da_dieta after insert or update of status on public.dietas
  for each row execute function public.aviso_do_plano();

-- Avaliação física lançada.
create or replace function public.aviso_da_avaliacao()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $$
begin
  perform public.enfileirar_aviso(new.organization_id, public.usuario_do_aluno_para_aviso(new.aluno_id), 'avaliacao_lancada', new.id);
  return null;
end;
$$;
drop trigger if exists trg_aviso_da_avaliacao on public.avaliacoes_fisicas;
create trigger trg_aviso_da_avaliacao after insert on public.avaliacoes_fisicas
  for each row execute function public.aviso_da_avaliacao();

-- Aula: cancelada (por quem não é o aluno) ou confirmada ao sair da lista de espera.
create or replace function public.aviso_da_aula()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $$
declare _tipo text;
begin
  if new.status::text = 'cancelado' and old.status::text <> 'cancelado' then _tipo := 'aula_cancelada';
  elsif new.status::text = 'agendado' and old.status::text = 'lista_espera' then _tipo := 'aula_confirmada';
  end if;
  if _tipo is not null then
    perform public.enfileirar_aviso(new.organization_id, public.usuario_do_aluno_para_aviso(new.aluno_id), _tipo, new.id);
  end if;
  return null;
end;
$$;
drop trigger if exists trg_aviso_da_aula on public.agendamentos;
create trigger trg_aviso_da_aula after update of status on public.agendamentos
  for each row execute function public.aviso_da_aula();

-- Para o mentor: o do aluno, ou, sem mentor, os sócios (como no chat da mentoria).
create or replace function public.avisar_mentor_do_aluno(_org uuid, _aluno uuid, _tipo text, _ref uuid)
returns void
language plpgsql
security definer
set search_path to 'public'
as $$
declare _mentor uuid;
begin
  select mentor_id into _mentor from public.alunos where id = _aluno and anonimizado_em is null and metodo_arke_status = 'ativo';
  if not found then return; end if;
  if _mentor is not null then
    perform public.enfileirar_aviso(_org, _mentor, _tipo, _ref);
  else
    perform public.enfileirar_aviso(_org, ur.user_id, _tipo, _ref) from public.user_roles ur where ur.role = 'superadmin';
  end if;
end;
$$;
revoke execute on function public.avisar_mentor_do_aluno(uuid, uuid, text, uuid) from public, anon, authenticated;

create or replace function public.aviso_da_preconsulta()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $$
begin
  if new.respondida_em is not null and (tg_op = 'INSERT' or old.respondida_em is null) then
    perform public.avisar_mentor_do_aluno(new.organization_id, new.aluno_id, 'preconsulta_respondida', new.id);
  end if;
  return null;
end;
$$;
drop trigger if exists trg_aviso_da_preconsulta on public.preconsultas_metodo;
create trigger trg_aviso_da_preconsulta after insert or update of respondida_em on public.preconsultas_metodo
  for each row execute function public.aviso_da_preconsulta();

create or replace function public.aviso_do_checkin()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $$
begin
  perform public.avisar_mentor_do_aluno(new.organization_id, new.aluno_id, 'checkin_enviado', new.id);
  return null;
end;
$$;
drop trigger if exists trg_aviso_do_checkin on public.checkins_semanais;
create trigger trg_aviso_do_checkin after insert on public.checkins_semanais
  for each row execute function public.aviso_do_checkin();

-- A reserva: carimba `enviado_em` antes do envio e devolve o que sai, com o
-- dia da consulta e o e-mail do aluno (só a consulta vai por e-mail). O aviso
-- com mais de 6 horas na fila não sai mais (é velho demais para avisar), e o
-- enviado há mais de 30 dias sai da fila.
create or replace function public.reservar_avisos_pendentes(_limite integer)
returns table(id uuid, para_user_id uuid, tipo text, ref_id uuid, marcada_para timestamptz, email text, nome text)
language plpgsql
security definer
set search_path to 'public'
as $$
begin
  delete from public.avisos_pendentes a where a.enviado_em < now() - interval '30 days';
  update public.avisos_pendentes a set enviado_em = now()
   where a.enviado_em is null and a.criado_em < now() - interval '6 hours';
  return query
  with reservados as (
    update public.avisos_pendentes a set enviado_em = now()
     where a.id in (
       select p.id from public.avisos_pendentes p
        where p.enviado_em is null
        order by p.criado_em
        limit least(greatest(_limite, 1), 500)
        for update skip locked)
    returning a.id, a.para_user_id, a.tipo, a.ref_id
  )
  select r.id, r.para_user_id, r.tipo, r.ref_id, c.marcada_para,
         case when r.tipo like 'consulta_%' then u.email::text end,
         case when r.tipo like 'consulta_%' then coalesce(pf.full_name, '') end
    from reservados r
    left join public.consultas_metodo c on r.tipo like 'consulta_%' and c.id = r.ref_id
    left join auth.users u on u.id = r.para_user_id
    left join public.profiles pf on pf.user_id = r.para_user_id;
end;
$$;
revoke execute on function public.reservar_avisos_pendentes(integer) from public, anon, authenticated;
grant execute on function public.reservar_avisos_pendentes(integer) to service_role;

-- As funções de gatilho nascem com EXECUTE para o PUBLIC.
do $$
declare f record;
begin
  for f in
    select p.oid::regprocedure as assinatura
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.prorettype = 'trigger'::regtype
  loop
    execute format('revoke execute on function %s from public, anon, authenticated', f.assinatura);
  end loop;
end $$;

-- O envio, a cada minuto.
select cron.unschedule(jobid) from cron.job where jobname = 'arke-avisar';
select cron.schedule(
  'arke-avisar',
  '* * * * *',
  $cron$
    select net.http_post(
      url := 'https://lzyxqjibkfblrrjboylp.supabase.co/functions/v1/avisar',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'x-alerta-token', (select decrypted_secret from vault.decrypted_secrets where name = 'alerta_rotinas_token')
      ),
      body := '{}'::jsonb,
      timeout_milliseconds := 60000
    );
  $cron$
);
