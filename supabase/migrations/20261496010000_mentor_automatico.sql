set lock_timeout = '5s';

-- O mentor é atribuído sozinho (07/12/2026, pedido do responsável).
--
-- O aluno que entrava no Método sem que alguém escolhesse o mentor ficava sem
-- mentor, e por isso fora da carteira de todos: o cadastro do Método direto
-- pelo link "não aparecia em lugar nenhum". Agora:
--   1. ao entrar no Método (inclusão ou troca de `metodo_arke_status` para
--      'ativo'), sem mentor, o aluno recebe o mentor ativo com menos carga;
--   2. quando alguém passa a atender como mentor (equipe_arkefit.mentor),
--      os alunos do Método sem mentor são distribuídos;
--   3. `distribuir_alunos_sem_mentor()` faz a distribuição, e o Sócio também
--      pode chamá-la.
-- A carga é a da tela de Capacidade: alunos equivalentes pelo peso do nível
-- (cadencia_do_nivel). Empate: quem recebeu aluno há mais tempo.

-- O mentor com menos carga, ou nulo se não há mentor ativo.
create or replace function public.mentor_com_menos_carga()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select e.user_id
    from public.equipe_arkefit e
    left join lateral (
      select coalesce(sum(c.peso_equivalente), 0) as carga, max(a.mentor_desde) as ultimo
        from public.alunos a
        left join lateral public.cadencia_do_nivel(public.plano_do_aluno(a.metodo_arke_status, a.nivel_atacado)) c on true
       where a.mentor_id = e.user_id and a.metodo_arke_status = 'ativo' and a.anonimizado_em is null
    ) l on true
   where e.ativo and e.mentor
   order by l.carga, l.ultimo nulls first, e.user_id
   limit 1;
$$;
revoke execute on function public.mentor_com_menos_carga() from public, anon, authenticated;

-- 1. Na entrada do Método. O nome começa com "trg_zz_" para rodar depois de
-- trg_proteger_mentor_do_aluno (os gatilhos "before" rodam em ordem
-- alfabética): a proteção vale para quem troca o mentor à mão; a atribuição
-- automática é do banco.
create or replace function public.atribuir_mentor_na_entrada()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.metodo_arke_status = 'ativo' and new.mentor_id is null and new.anonimizado_em is null
     and (tg_op = 'INSERT' or old.metodo_arke_status is distinct from 'ativo') then
    new.mentor_id := public.mentor_com_menos_carga();
    if new.mentor_id is not null then
      new.mentor_desde := now();
    end if;
  end if;
  return new;
end;
$$;
create trigger trg_zz_mentor_automatico before insert or update of metodo_arke_status on public.alunos
  for each row execute function public.atribuir_mentor_na_entrada();
revoke execute on function public.atribuir_mentor_na_entrada() from public, anon, authenticated;

-- 2. Mentor novo, ou que voltou a atender: distribui quem está sem mentor.
create or replace function public.distribuir_ao_ganhar_mentor()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.ativo and new.mentor and (tg_op = 'INSERT' or not (old.ativo and old.mentor)) then
    perform public.distribuir_alunos_sem_mentor_interno();
  end if;
  return null;
end;
$$;

-- A versão sem a checagem de quem chama, só para o gatilho (o gatilho roda com
-- a sessão de quem salvou a equipe, que nem sempre é o Sócio).
create or replace function public.distribuir_alunos_sem_mentor_interno()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_aluno uuid;
  v_mentor uuid;
  v_feitos integer := 0;
begin
  for v_aluno in
    select a.id from public.alunos a
     where a.metodo_arke_status = 'ativo' and a.mentor_id is null and a.anonimizado_em is null
     order by a.metodo_arke_ativado_em nulls last, a.created_at
  loop
    v_mentor := public.mentor_com_menos_carga();
    exit when v_mentor is null;
    update public.alunos set mentor_id = v_mentor, mentor_desde = now() where id = v_aluno and mentor_id is null;
    v_feitos := v_feitos + 1;
  end loop;
  return v_feitos;
end;
$$;
revoke execute on function public.distribuir_alunos_sem_mentor_interno() from public, anon, authenticated;

-- 3. A distribuição pela API: só o Sócio (a interna, abaixo, faz o trabalho).
create or replace function public.distribuir_alunos_sem_mentor()
returns integer
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.acesso_arkefit('socio') then
    raise exception 'Só o Sócio distribui os alunos sem mentor.' using errcode = '42501';
  end if;
  return public.distribuir_alunos_sem_mentor_interno();
end;
$$;

revoke execute on function public.distribuir_alunos_sem_mentor() from public, anon;
grant execute on function public.distribuir_alunos_sem_mentor() to authenticated;

create trigger trg_distribuir_ao_ganhar_mentor after insert or update of ativo, mentor on public.equipe_arkefit
  for each row execute function public.distribuir_ao_ganhar_mentor();
revoke execute on function public.distribuir_ao_ganhar_mentor() from public, anon, authenticated;

-- Quem já está sem mentor hoje: distribui agora (sem mentor ativo, não faz nada).
select public.distribuir_alunos_sem_mentor_interno();
