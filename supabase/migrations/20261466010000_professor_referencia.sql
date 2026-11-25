set lock_timeout = '5s';

-- Ronda Diária (25/11/2026): o professor de referência de cada aluno, que
-- recebe na Ronda os faltosos, o risco, o pós-venda e os aniversários dele.
-- Sem professor, o item vai para a Ronda geral (gestor e recepção).

alter table public.alunos
  add column professor_referencia_id uuid references auth.users(id) on delete set null;

create index alunos_professor_referencia_idx on public.alunos (organization_id, professor_referencia_id)
  where professor_referencia_id is not null;

comment on column public.alunos.professor_referencia_id is
  'Professor de referência (Ronda Diária). Troca só por definir_professor_referencia(); o treino publicado preenche quando está vazio.';

-- A troca: gestor ou recepção da academia, um aluno ou vários. O professor
-- tem de ser professor ativo da mesma academia. Vai à auditoria só com ids.
create or replace function public.definir_professor_referencia(_organization_id uuid, _aluno_ids uuid[], _professor_id uuid)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  mudaram integer;
begin
  if not exists (
    select 1 from public.organization_members
    where user_id = auth.uid() and organization_id = _organization_id
      and status = 'active' and role in ('gestor', 'recepcao')
  ) then
    raise exception 'Só a gestão e a recepção definem o professor de referência.' using errcode = 'P0001';
  end if;
  -- security definer passa por cima da regra restritiva das duas etapas.
  if not public.sessao_cumpre_duas_etapas() then
    raise exception 'Confirme a verificação em duas etapas para trocar o professor.' using errcode = 'P0001';
  end if;
  if _professor_id is not null and not exists (
    select 1 from public.organization_members
    where user_id = _professor_id and organization_id = _organization_id
      and status = 'active' and role = 'professor'
  ) then
    raise exception 'Escolha um professor ativo desta academia.' using errcode = 'P0001';
  end if;

  update public.alunos
     set professor_referencia_id = _professor_id
   where organization_id = _organization_id
     and id = any(_aluno_ids)
     and professor_referencia_id is distinct from _professor_id;
  get diagnostics mudaram = row_count;

  if mudaram > 0 then
    insert into public.auditoria_acoes_sensiveis (ator_user_id, acao, entidade, entidade_id, detalhes)
    values (auth.uid(), 'professor_referencia', 'organization', _organization_id,
            jsonb_build_object('professor_id', _professor_id, 'alunos', mudaram));
  end if;
  return mudaram;
end;
$$;

revoke all on function public.definir_professor_referencia(uuid, uuid[], uuid) from public, anon;
grant execute on function public.definir_professor_referencia(uuid, uuid[], uuid) to authenticated;

-- O treino publicado (status 'ativo') preenche o professor quando o aluno
-- ainda não tem, e só se quem publicou é professor ativo da academia. Troca
-- manual nunca é desfeita.
create or replace function public.trg_professor_pelo_treino()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.publicado_por is not null and new.status = 'ativo' then
    update public.alunos a
       set professor_referencia_id = new.publicado_por
     where a.id = new.aluno_id
       and a.professor_referencia_id is null
       and exists (
         select 1 from public.organization_members m
         where m.user_id = new.publicado_por and m.organization_id = a.organization_id
           and m.status = 'active' and m.role = 'professor'
       );
  end if;
  return new;
end;
$$;

revoke all on function public.trg_professor_pelo_treino() from public, anon, authenticated;

create trigger trg_professor_pelo_treino
  after insert or update of status, publicado_por on public.treinos
  for each row execute function public.trg_professor_pelo_treino();
