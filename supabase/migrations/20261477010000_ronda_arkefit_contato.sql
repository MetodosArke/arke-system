set lock_timeout = '5s';

-- A Ronda da ArkeFit (CRM da Visão Master, 27/11/2026): o contato grava só
-- por registrar_contato_comercial; os números do período saem de
-- numeros_crm_arkefit (security invoker, com o RLS de quem pede); o último
-- contato de cada lead, para a temperatura no Pipeline; e a saída do aluno
-- alcança a Ronda da ArkeFit.

-- O contato: pelo item da Ronda (de hoje) ou pelo lead (a ficha do Pipeline,
-- para o lead que entrou hoje e ainda não tem item). Confere a área, as duas
-- etapas e o alvo; grava o contato; marca o item (ou os itens de hoje do
-- lead); na apresentação marcada, grava a data e move o lead para
-- `demonstracao` a partir de `novo` ou `qualificacao` (em negociação, só a
-- data: voltar a etapa seria andar para trás); e o retorno para hoje nasce na
-- hora (a rotina de hoje já rodou), com quem agendou como responsável.
create or replace function public.registrar_contato_comercial(
  _item_id uuid,
  _canal text,
  _resultado text,
  _comentario text,
  _objecao text default null,
  _agendado_para timestamptz default null,
  _apresentacao_em timestamptz default null,
  _lead_id uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  item public.ronda_arkefit_itens;
  lead public.leads_comerciais;
  v_comercial boolean;
  v_lead uuid;
  v_org uuid;
  v_aluno uuid;
  v_nome text;
  v_telefone text;
  novo uuid;
begin
  if not (public.acesso_arkefit('comercial') or public.acesso_arkefit('suporte') or public.acesso_arkefit('financeiro')) then
    raise exception 'Só a equipe da ArkeFit registra contatos.' using errcode = '42501';
  end if;
  -- security definer passa por cima da regra restritiva das duas etapas:
  -- confere aqui (a lição da revisão da Ronda das academias).
  if not public.sessao_verificada() then
    raise exception 'Confirme a verificação em duas etapas para registrar o contato.' using errcode = 'P0001';
  end if;
  v_comercial := public.acesso_arkefit('comercial');

  if (_item_id is null) = (_lead_id is null) then
    raise exception 'Registre o contato por um item da Ronda ou por um lead.' using errcode = 'P0001';
  end if;

  if _item_id is not null then
    select * into item from public.ronda_arkefit_itens where id = _item_id for update;
    -- A mesma regra da leitura de ronda_arkefit_itens.
    if not found or not (
         v_comercial
         or (item.fase in ('pos_implantacao', 'academia_em_risco') and public.acesso_arkefit('suporte'))
         or (item.fase = 'mensalidade_b2b' and public.acesso_arkefit('financeiro'))
         or (item.fase = 'retorno' and item.responsavel_id = auth.uid())
       ) then
      raise exception 'Item da Ronda não encontrado.' using errcode = 'P0001';
    end if;
    if item.data <> current_date then
      raise exception 'A Ronda de dias anteriores é só para consulta.' using errcode = 'P0001';
    end if;
    v_lead := item.lead_id;
    v_org := item.organization_id;
    v_aluno := item.aluno_id;
    v_nome := item.nome;
    v_telefone := item.telefone;
  else
    if not v_comercial then
      raise exception 'Só a área Comercial registra contato pelo lead.' using errcode = '42501';
    end if;
    v_lead := _lead_id;
  end if;

  if v_lead is not null then
    select * into lead from public.leads_comerciais where id = v_lead for update;
    if not found then
      raise exception 'Lead não encontrado.' using errcode = 'P0001';
    end if;
    v_nome := coalesce(v_nome, case when lead.frente = 'academia' then lead.academia else lead.nome end, lead.nome, lead.academia);
    v_telefone := coalesce(v_telefone, lead.telefone);
  end if;

  if _canal is null or _canal not in ('ligacao', 'whatsapp', 'email', 'pessoal', 'reuniao') then
    raise exception 'Escolha o canal do contato.' using errcode = 'P0001';
  end if;
  if _resultado is null or _resultado not in ('registro', 'objecao', 'agendado', 'apresentacao_marcada') then
    raise exception 'Escolha o resultado do contato.' using errcode = 'P0001';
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
  if _resultado = 'apresentacao_marcada' then
    if v_lead is null then
      raise exception 'A apresentação é marcada com um lead.' using errcode = 'P0001';
    end if;
    if lead.status not in ('novo', 'qualificacao', 'demonstracao', 'negociacao') then
      raise exception 'Este lead já foi fechado.' using errcode = 'P0001';
    end if;
    if _apresentacao_em is null or _apresentacao_em <= now() then
      raise exception 'Escolha uma data futura para a apresentação.' using errcode = 'P0001';
    end if;
  end if;

  insert into public.contatos_comerciais (lead_id, organization_id, aluno_id, item_id, canal, resultado, objecao, agendado_para,
                                          apresentacao_em, comentario, criado_por)
  values (v_lead, v_org, v_aluno, item.id, _canal, _resultado,
          case when _resultado = 'objecao' then nullif(btrim(coalesce(_objecao, '')), '') end,
          case when _resultado = 'agendado' then _agendado_para end,
          case when _resultado = 'apresentacao_marcada' then _apresentacao_em end,
          btrim(_comentario), auth.uid())
  returning id into novo;

  if item.id is not null then
    update public.ronda_arkefit_itens
       set feito_em = coalesce(feito_em, now()), feito_por = coalesce(feito_por, auth.uid()), contato_id = coalesce(contato_id, novo)
     where id = item.id;
  else
    update public.ronda_arkefit_itens
       set feito_em = now(), feito_por = auth.uid(), contato_id = novo
     where lead_id = v_lead and data = current_date and feito_em is null;
  end if;

  if _resultado = 'apresentacao_marcada' then
    update public.leads_comerciais
       set apresentacao_em = _apresentacao_em,
           status = case when status in ('novo', 'qualificacao') then 'demonstracao' else status end
     where id = v_lead;
  end if;

  -- Retorno para hoje mesmo: a rotina de hoje já rodou, então o item nasce agora.
  if _resultado = 'agendado' and (_agendado_para at time zone 'America/Sao_Paulo')::date = current_date then
    if v_lead is not null then
      insert into public.ronda_arkefit_itens (data, fase, lead_id, nome, telefone, responsavel_id, motivo)
      values (current_date, 'retorno', v_lead, v_nome, v_telefone, auth.uid(), 'Retorno combinado: ' || left(btrim(_comentario), 120))
      on conflict (data, fase, lead_id) where lead_id is not null do nothing;
    elsif v_org is not null then
      insert into public.ronda_arkefit_itens (data, fase, organization_id, nome, telefone, responsavel_id, motivo)
      values (current_date, 'retorno', v_org, v_nome, v_telefone, auth.uid(), 'Retorno combinado: ' || left(btrim(_comentario), 120))
      on conflict (data, fase, organization_id) where organization_id is not null do nothing;
    else
      insert into public.ronda_arkefit_itens (data, fase, aluno_id, nome, telefone, responsavel_id, motivo)
      values (current_date, 'retorno', v_aluno, v_nome, v_telefone, auth.uid(), 'Retorno combinado: ' || left(btrim(_comentario), 120))
      on conflict (data, fase, aluno_id) where aluno_id is not null do nothing;
    end if;
  end if;

  return novo;
end;
$$;

revoke all on function public.registrar_contato_comercial(uuid, text, text, text, text, timestamptz, timestamptz, uuid) from public, anon;
grant execute on function public.registrar_contato_comercial(uuid, text, text, text, text, timestamptz, timestamptz, uuid) to authenticated;

-- Os números do período, por frente e por responsável. security invoker:
-- segue o RLS de quem pede (leads_comerciais é da área Comercial). A tela soma
-- as linhas com combinarNumeros (src/lib/rondaArkefit.ts).
--   leads novos: criados no período;
--   apresentações: com a data no período e já passada;
--   ganhos e perdidos: que saíram do aberto no período (status_desde);
--   receita nova: o valor mensal dos ganhos, quando houver;
--   a soma dos dias do novo ao ganho, para o tempo médio.
create or replace function public.numeros_crm_arkefit(_inicio date, _fim date)
returns table (frente text, responsavel_id uuid, leads_novos integer, apresentacoes integer, ganhos integer, perdidos integer,
               receita_nova numeric, soma_dias_ate_ganho numeric)
language sql
stable
security invoker
set search_path = public
as $$
  select l.frente, l.responsavel_id,
         (count(*) filter (where (l.created_at at time zone 'America/Sao_Paulo')::date between _inicio and _fim))::integer,
         (count(*) filter (where (l.apresentacao_em at time zone 'America/Sao_Paulo')::date between _inicio and _fim
                             and l.apresentacao_em <= now()))::integer,
         (count(*) filter (where l.status = 'ganho' and (l.status_desde at time zone 'America/Sao_Paulo')::date between _inicio and _fim))::integer,
         (count(*) filter (where l.status = 'perdido' and (l.status_desde at time zone 'America/Sao_Paulo')::date between _inicio and _fim))::integer,
         coalesce(sum(l.valor_mensal) filter (where l.status = 'ganho'
                    and (l.status_desde at time zone 'America/Sao_Paulo')::date between _inicio and _fim), 0),
         coalesce(sum(extract(epoch from (l.status_desde - l.created_at)) / 86400.0) filter (where l.status = 'ganho'
                    and (l.status_desde at time zone 'America/Sao_Paulo')::date between _inicio and _fim), 0)
    from public.leads_comerciais l
   where (l.created_at at time zone 'America/Sao_Paulo')::date between _inicio and _fim
      or (l.apresentacao_em at time zone 'America/Sao_Paulo')::date between _inicio and _fim
      or (l.status in ('ganho', 'perdido') and (l.status_desde at time zone 'America/Sao_Paulo')::date between _inicio and _fim)
   group by l.frente, l.responsavel_id
$$;

revoke all on function public.numeros_crm_arkefit(date, date) from public, anon;
grant execute on function public.numeros_crm_arkefit(date, date) to authenticated;

-- O último contato de cada lead, para a temperatura no Pipeline. security
-- invoker: segue o RLS de contatos_comerciais.
create or replace function public.ultimos_contatos_leads()
returns table (lead_id uuid, ultimo timestamptz)
language sql
stable
security invoker
set search_path = public
as $$
  select c.lead_id, max(c.created_at) from public.contatos_comerciais c where c.lead_id is not null group by c.lead_id
$$;

revoke all on function public.ultimos_contatos_leads() from public, anon;
grant execute on function public.ultimos_contatos_leads() to authenticated;

-- A saída do aluno alcança a Ronda da ArkeFit (saidaDoAluno.guarda): a mesma
-- função de 20261472010000, com o bloco da Ronda da ArkeFit depois do da Ronda
-- Diária.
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
  -- As fotos da avaliação postural (20261470010000): a autorização fica como prova.
  update public.aluno_consentimento_fotos_postural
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
  -- A Leitura Postural (20261470010000), antes da avaliação a que ela aponta.
  delete from public.leituras_posturais where aluno_id = _aluno_id;
  -- O Mapa ARKE (20261472010000): as respostas e as conversas saem; a ficha
  -- fica sem o lead, sem o navegador e sem o caminho; a indicação perde o vínculo.
  delete from public.mapa_check_rota where mapa_id in (select m.id from public.mapas m where m.aluno_id = _aluno_id);
  delete from public.mapa_respostas where mapa_id in (select m.id from public.mapas m where m.aluno_id = _aluno_id);
  update public.mapas
     set lead_id = null, aceite_user_agent = null, caminho = null, primeira_conquista = null, faixa_idade = null
   where aluno_id = _aluno_id;
  update public.leads
     set indicado_por_aluno_id = null, relacao = null
   where indicado_por_aluno_id = _aluno_id;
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

  -- A Ronda da ArkeFit (20261477010000): o item do aluno do Método direto sai;
  -- o contato fica como registro do trabalho da equipe, sem o texto.
  delete from public.ronda_arkefit_itens where aluno_id = _aluno_id;
  update public.contatos_comerciais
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

revoke execute on function public.anonimizar_dados_do_aluno(uuid, uuid) from public, anon, authenticated;
grant execute on function public.anonimizar_dados_do_aluno(uuid, uuid) to service_role;
