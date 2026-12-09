-- Sem esperar trava: se a tabela estiver ocupada, a migration falha e é rodada de novo.
set lock_timeout = '5s';

-- As listas da Base pelo Mapa viram itens da Ronda de hoje (pedido do André,
-- 08/12/2026). A gestão escolhe a lista; cada aluno entra uma vez por dia e fase
-- (o índice único da Ronda), sem responsável (a academia inteira vê, como a Ronda
-- já faz). O motivo é neutro: a Ronda é lida pela recepção, que não vê saúde.
--   indicação → 'indicacao'; pediu ajuste → 'risco'; Mapa com mais de 90 dias → 'renovacao'.
create or replace function public.levar_base_mapa_a_ronda(_organization_id uuid, _lista text, _alunos uuid[])
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_fase text;
  v_motivo text;
  v_n integer;
begin
  if not exists (
    select 1 from public.organization_members m
     where m.user_id = auth.uid() and m.organization_id = _organization_id and m.status = 'active' and m.role = 'gestor'
  ) then
    raise exception 'Só a gestão da academia leva listas para a Ronda.' using errcode = '42501';
  end if;
  case _lista
    when 'indicam' then v_fase := 'indicacao'; v_motivo := 'Base pelo Mapa: tende a indicar (último Check de Rota)';
    when 'ajuste' then v_fase := 'risco'; v_motivo := 'Base pelo Mapa: plano de ajuste no último Check de Rota';
    when 'novo_mapa' then v_fase := 'renovacao'; v_motivo := 'Base pelo Mapa: Mapa com mais de 90 dias, hora de um novo';
    else raise exception 'Lista desconhecida.' using errcode = '22023';
  end case;
  if coalesce(array_length(_alunos, 1), 0) > 500 then
    raise exception 'No máximo 500 alunos por vez.' using errcode = '22023';
  end if;

  insert into public.ronda_itens (organization_id, data, fase, aluno_id, motivo)
  select _organization_id, current_date, v_fase, a.id, v_motivo
    from public.alunos a
   where a.id = any(_alunos) and a.organization_id = _organization_id and a.anonimizado_em is null
  on conflict (organization_id, data, fase, aluno_id) where aluno_id is not null do nothing;
  get diagnostics v_n = row_count;
  return v_n;
end;
$$;
revoke execute on function public.levar_base_mapa_a_ronda(uuid, text, uuid[]) from public, anon;
grant execute on function public.levar_base_mapa_a_ronda(uuid, text, uuid[]) to authenticated;
