set lock_timeout = '5s';

-- Ronda Diária (25/11/2026): o contato grava só por aqui. Confere quem chama
-- (quem vê o item), recusa dia passado, grava o contato, marca o item e, se
-- o item veio de uma tarefa, fecha a tarefa com o comentário como desfecho
-- (concluida_em é carimbado pelo gatilho trg_carimbar_conclusao_tarefa).

create or replace function public.registrar_contato_ronda(
  _item_id uuid,
  _canal text,
  _resultado text,
  _comentario text,
  _objecao text default null,
  _agendado_para timestamptz default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  item public.ronda_itens;
  novo uuid;
begin
  select * into item from public.ronda_itens where id = _item_id for update;
  if not found or not public.pode_ver_item_ronda(item.organization_id, item.responsavel_id) then
    raise exception 'Item da Ronda não encontrado.' using errcode = 'P0001';
  end if;
  if item.data <> current_date then
    raise exception 'A Ronda de dias anteriores é só para consulta.' using errcode = 'P0001';
  end if;
  if length(btrim(coalesce(_comentario, ''))) = 0 then
    raise exception 'Escreva o comentário do contato.' using errcode = 'P0001';
  end if;
  if _resultado = 'objecao' and length(btrim(coalesce(_objecao, ''))) = 0 then
    raise exception 'Escreva a objeção.' using errcode = 'P0001';
  end if;
  if _resultado = 'agendado' and (_agendado_para is null or _agendado_para <= now()) then
    raise exception 'Escolha uma data futura para o retorno.' using errcode = 'P0001';
  end if;

  insert into public.ronda_contatos (organization_id, aluno_id, lead_id, item_id, canal, resultado, objecao, agendado_para, comentario, criado_por)
  values (item.organization_id, item.aluno_id, item.lead_id, item.id, _canal, _resultado,
          nullif(btrim(coalesce(_objecao, '')), ''), case when _resultado = 'agendado' then _agendado_para end,
          btrim(_comentario), auth.uid())
  returning id into novo;

  update public.ronda_itens
     set feito_em = coalesce(feito_em, now()), feito_por = coalesce(feito_por, auth.uid()), contato_id = coalesce(contato_id, novo)
   where id = item.id;

  if item.tarefa_id is not null then
    update public.tarefas
       set status = 'concluida', desfecho_acao = btrim(_comentario), responsavel_id = coalesce(responsavel_id, auth.uid())
     where id = item.tarefa_id and status in ('aberta', 'em_andamento', 'aguardando');
  end if;

  return novo;
end;
$$;

revoke all on function public.registrar_contato_ronda(uuid, text, text, text, text, timestamptz) from public, anon;
grant execute on function public.registrar_contato_ronda(uuid, text, text, text, text, timestamptz) to authenticated;

-- O contato do aluno para a ficha da Ronda: segue o RLS de quem pede
-- (security invoker). Quem não lê as mensalidades (o professor) recebe o
-- vencimento nulo; quem não lê os acessos da catraca, o último acesso nulo.
-- O e-mail do aluno mora no Auth, que a API não lê: fica fora.
create or replace function public.dados_contato_alunos_ronda(_aluno_ids uuid[])
returns table (aluno_id uuid, nome text, telefone text, data_nascimento date, situacao text, metodo boolean,
               ultimo_acesso timestamptz, proximo_vencimento date)
language sql
stable
security invoker
set search_path = public
as $$
  select a.id, p.full_name, p.phone, a.data_nascimento, a.situacao_academia::text,
         public.plano_do_aluno(a.metodo_arke_status, a.nivel_atacado) <> 'free',
         (select max(l.created_at) from public.acessos_catraca_logs l where l.aluno_id = a.id and l.resultado = 'liberado'),
         (select min(m.vencimento) from public.mensalidades m where m.aluno_id = a.id and m.status in ('pendente', 'atrasado'))
    from public.alunos a
    left join public.profiles p on p.user_id = a.user_id
   where a.id = any(_aluno_ids)
$$;

revoke all on function public.dados_contato_alunos_ronda(uuid[]) from public, anon;
grant execute on function public.dados_contato_alunos_ronda(uuid[]) to authenticated;
