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
  -- security definer passa por cima da regra restritiva das duas etapas:
  -- confere aqui, como a loja e o visitante avulso.
  if not public.sessao_cumpre_duas_etapas() then
    raise exception 'Confirme a verificação em duas etapas para registrar o contato.' using errcode = 'P0001';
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

  -- Retorno para hoje mesmo: a rotina de hoje já rodou, então o item nasce agora.
  if _resultado = 'agendado' and (_agendado_para at time zone 'America/Sao_Paulo')::date = current_date then
    if item.aluno_id is not null then
      insert into public.ronda_itens (organization_id, data, fase, aluno_id, responsavel_id, motivo)
      values (item.organization_id, current_date, 'retorno', item.aluno_id,
              case when public.has_org_role(auth.uid(), item.organization_id, 'professor') then auth.uid() end,
              'Retorno combinado: ' || left(btrim(_comentario), 120))
      on conflict (organization_id, data, fase, aluno_id) where aluno_id is not null do nothing;
    else
      insert into public.ronda_itens (organization_id, data, fase, lead_id, responsavel_id, motivo)
      values (item.organization_id, current_date, 'retorno', item.lead_id,
              case when public.has_org_role(auth.uid(), item.organization_id, 'professor') then auth.uid() end,
              'Retorno combinado: ' || left(btrim(_comentario), 120))
      on conflict (organization_id, data, fase, lead_id) where lead_id is not null do nothing;
    end if;
  end if;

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
         (select max(l.created_at) from public.acessos_catraca_logs l where l.aluno_id = a.id and l.resultado like 'liberado%'),
         (select min(m.vencimento) from public.mensalidades m where m.aluno_id = a.id and m.status in ('pendente', 'atrasado'))
    from public.alunos a
    left join public.profiles p on p.user_id = a.user_id
   where a.id = any(_aluno_ids)
$$;

revoke all on function public.dados_contato_alunos_ronda(uuid[]) from public, anon;
grant execute on function public.dados_contato_alunos_ronda(uuid[]) to authenticated;

-- A saída do aluno alcança a Ronda (saidaDoAluno.guarda): a mesma função de
-- 20261452010000, com o bloco da Ronda antes das conversas.
create or replace function public.anonimizar_dados_do_aluno(_aluno_id uuid, _ator uuid)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  a public.alunos%rowtype;
  v_org_nome text;
  v_cpf text;
  v_outros boolean;
  v_avatar text;
  v_imagens text[];
begin
  select * into a from public.alunos where id = _aluno_id for update;
  if a.id is null then
    raise exception 'Aluno não encontrado.' using errcode = 'P0002';
  end if;
  if a.anonimizado_em is not null then
    raise exception 'Este aluno já foi anonimizado.' using errcode = 'P0001';
  end if;

  select o.nome into v_org_nome from public.organizations o where o.id = a.organization_id;
  select p.cpf, p.avatar_url into v_cpf, v_avatar from public.profiles p where p.user_id = a.user_id;
  v_outros := public.pessoa_tem_outro_vinculo(_aluno_id);

  -- 1. A marca primeiro: o gatilho tira a digital e o rosto dos equipamentos
  --    e limpa o número da catraca. Depois, o que identifica na ficha.
  update public.alunos
     set anonimizado_em = now(),
         objetivo = null,
         observacoes = null,
         data_nascimento = null,
         altura_cm = null,
         peso_kg = null,
         situacao_academia_motivo = null
   where id = _aluno_id;

  -- 2. Autorizações: revogadas. A revogação da IA apaga o que a IA gerou; o
  --    termo da digital fica como prova.
  update public.aluno_consentimento_ia
     set revogado_em = now(), revogado_por = _ator
   where aluno_id = _aluno_id and revogado_em is null;
  update public.aluno_consentimento_biometrico
     set revogado_em = now(), revogado_por = _ator
   where aluno_id = _aluno_id and revogado_em is null;

  -- 3. Saúde e acompanhamento: o conteúdo sai. Da anamnese fica só a prova
  --    do consentimento (quando e qual versão).
  update public.anamnese_acolhimento
     set rotina_diaria = null, objetivo_principal = null, experiencias_exercicio = null,
         dores_lesoes = null, medicamentos = null, tempo_disponivel = null, estilo_treino = null,
         alimentos_gosta = null, alimentos_nao_gosta = null, alimentacao_rotina = null,
         expectativas = null, qualidade_sono = null, nivel_estresse = null,
         frequencia_semanal_desejada = null
   where aluno_id = _aluno_id;
  delete from public.aluno_parq where aluno_id = _aluno_id;
  delete from public.avaliacoes_fisicas where aluno_id = _aluno_id;
  delete from public.aluno_objetivos where aluno_id = _aluno_id;
  delete from public.aluno_observacoes where aluno_id = _aluno_id;
  delete from public.aluno_valores where aluno_id = _aluno_id;
  delete from public.aluno_rotina_semanal where aluno_id = _aluno_id;
  delete from public.aluno_fase_historico where aluno_id = _aluno_id;
  -- A progressão suspensa por dor (20261452010000).
  delete from public.aluno_progressao_bloqueada where aluno_id = _aluno_id;
  delete from public.checkins where aluno_id = _aluno_id;
  delete from public.compromisso_semanal where aluno_id = _aluno_id;
  delete from public.metricas_customizadas where aluno_id = _aluno_id;
  delete from public.sentinela_anamnese where aluno_id = _aluno_id;
  -- A sugestão ao mentor perde o texto e fica: ela mede o trabalho do mentor,
  -- que é outra pessoa (a mesma regra da revogação, migration 20261231).
  update public.sentinela_sugestoes
     set sugestao = '[removido a pedido do aluno]'
   where aluno_id = _aluno_id and sugestao <> '[removido a pedido do aluno]';
  -- A nota da pesquisa de satisfação fica no NPS, sem o comentário (20261450010000).
  update public.pesquisa_satisfacao
     set comentario = null
   where aluno_id = _aluno_id and comentario is not null;
  delete from public.fotos_rosto_pendentes where aluno_id = _aluno_id;
  delete from public.registro_treino where aluno_id = _aluno_id;
  delete from public.registro_habito where aluno_id = _aluno_id;
  delete from public.treino_calendario where aluno_id = _aluno_id;
  delete from public.treinos where aluno_id = _aluno_id;
  delete from public.dieta_adesao where aluno_id = _aluno_id;
  delete from public.dietas where aluno_id = _aluno_id;
  delete from public.agendamentos where aluno_id = _aluno_id;
  delete from public.desafio_progresso where aluno_id = _aluno_id;
  delete from public.desafio_participantes where aluno_id = _aluno_id;
  delete from public.competicao_participantes where aluno_id = _aluno_id;

  -- A Ronda Diária (20261469010000): o item do dia sai; o contato fica como
  -- registro do trabalho da equipe, sem o texto, como a sugestão ao mentor.
  delete from public.ronda_itens where aluno_id = _aluno_id;
  update public.ronda_contatos
     set comentario = '[removido a pedido do aluno]',
         objecao = case when objecao is not null then '[removido a pedido do aluno]' end
   where aluno_id = _aluno_id and comentario <> '[removido a pedido do aluno]';

  -- 4. As conversas, dos dois lados.
  delete from public.mensagens_treino where aluno_id = _aluno_id;
  delete from public.mensagens_dieta where aluno_id = _aluno_id;
  delete from public.mensagens_mentor where aluno_id = _aluno_id;

  -- 5. O que identifica em registro que fica.
  update public.aluno_assinaturas_contrato
     set nome_digitado = 'Aluno anonimizado', user_agent = null
   where aluno_id = _aluno_id;
  update public.acessos_catraca_logs
     set cpf_consultado = null
   where aluno_id = _aluno_id and cpf_consultado is not null;
  if v_cpf is not null and length(regexp_replace(v_cpf, '\D', '', 'g')) = 11 then
    update public.importacoes_alunos_linhas
       set dados = jsonb_build_object('anonimizado', true), mensagem = null
     where organization_id = a.organization_id
       and (user_id_criado = a.user_id
            or regexp_replace(coalesce(dados ->> 'cpf', ''), '\D', '', 'g') = regexp_replace(v_cpf, '\D', '', 'g'));
  else
    update public.importacoes_alunos_linhas
       set dados = jsonb_build_object('anonimizado', true), mensagem = null
     where organization_id = a.organization_id and user_id_criado = a.user_id;
  end if;

  -- 6. O feed desta academia. As fotos ficam num bucket público: a edge
  --    function apaga os arquivos pela lista devolvida.
  select coalesce(array_agg(fp.image_url) filter (where fp.image_url is not null), '{}')
    into v_imagens
    from public.feed_posts fp
   where fp.user_id = a.user_id and fp.organization_id = a.organization_id;
  delete from public.feed_comments where user_id = a.user_id and organization_id = a.organization_id;
  delete from public.feed_likes where user_id = a.user_id and organization_id = a.organization_id;
  delete from public.feed_posts where user_id = a.user_id and organization_id = a.organization_id;

  -- 7. O vínculo desta academia. Com o vínculo inativo, a equipe daqui deixa
  --    de enxergar o perfil da pessoa (regra de leitura de `profiles`).
  update public.organization_members
     set status = 'inactive'
   where user_id = a.user_id and organization_id = a.organization_id and role = 'aluno';

  -- 8. O perfil é da pessoa. Só é anonimizado quando ela não tem vínculo vivo
  --    em outro lugar; senão, a outra academia perderia o cadastro dela.
  if not v_outros then
    update public.profiles
       set full_name = 'Pessoa anonimizada', cpf = null, phone = null, avatar_url = null,
           cep = null, logradouro = null, endereco_numero = null, complemento = null,
           bairro = null, cidade = null, uf = null, status = 'inactive'
     where user_id = a.user_id;
  end if;

  perform public.registrar_auditoria(
    _ator, 'aluno.anonimizado', 'aluno', _aluno_id, v_org_nome,
    jsonb_build_object('outros_vinculos', v_outros));

  return jsonb_build_object(
    'user_id', a.user_id,
    'organization_id', a.organization_id,
    'outros_vinculos', v_outros,
    'avatar_url', case when v_outros then null else v_avatar end,
    'imagens_feed', to_jsonb(v_imagens));
end;
$$;
