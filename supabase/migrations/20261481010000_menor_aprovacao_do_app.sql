set lock_timeout = '5s';

-- Aluno menor de idade: tudo só com a aprovação do responsável (decisão do
-- responsável, 01/12/2026).
--
-- O app inteiro do menor, Free ou Método, fica numa tela de espera até o
-- responsável aprovar. A aprovação é o aceite de saúde (`saude`) que já existe:
-- o app do aluno é feito de dados de saúde (o Mapa ARKE, a dor no treino, o
-- acolhimento), e um propósito novo pediria texto, versão e hash novos e as
-- duas edge functions publicadas de novo, para dizer o mesmo. Quem trava é a
-- tela (o portão do menor); o banco já recusa o Mapa e o consentimento de
-- saúde do menor sem o aceite (`exigir_liberacao_consentimento`).
--
-- Aqui: a recepção e a gestão passam a poder pedir (e reenviar) o aceite de
-- saúde ao responsável, além da digital e do rosto. O resto da função é o de
-- 20261351010000.

create or replace function public.criar_pedido_responsavel(
  _aluno_id uuid, _nome text, _email text, _propositos text[]
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_aluno public.alunos;
  v_pela text;
  v_nome text := btrim(regexp_replace(coalesce(_nome, ''), '[[:space:]]+', ' ', 'g'));
  v_email text := lower(btrim(coalesce(_email, '')));
  v_email_aluno text;
  v_propositos text[];
  v_id uuid;
  v_expira timestamptz;
  v_primeiro text;
  v_academia text;
begin
  if v_uid is null then
    raise exception 'Sessão inválida.' using errcode = '42501';
  end if;
  if public.sessao_simulada() then
    raise exception 'Em perfil simulado, só a própria pessoa autoriza, retira a autorização, aceita ou assina. Peça a ela para fazer isso no app dela.'
      using errcode = 'P0001';
  end if;

  select * into v_aluno from public.alunos where id = _aluno_id;
  if v_aluno.id is null then
    raise exception 'Aluno não encontrado.' using errcode = '42501';
  end if;
  if v_aluno.user_id = v_uid then
    v_pela := 'aluno';
  elsif public.has_org_role(v_uid, v_aluno.organization_id, 'gestor')
        or public.has_org_role(v_uid, v_aluno.organization_id, 'recepcao') then
    v_pela := 'academia';
  else
    raise exception 'Só o próprio aluno, ou a gestão e a recepção da academia, pedem o aceite do responsável.'
      using errcode = '42501';
  end if;
  if v_aluno.anonimizado_em is not null then
    raise exception 'Aluno anonimizado.' using errcode = 'P0001';
  end if;

  case public.situacao_idade(v_aluno.data_nascimento)
    when 'desconhecida' then
      raise exception 'Informe a data de nascimento do aluno antes de pedir o aceite do responsável.' using errcode = 'P0001';
    when 'adulto' then
      raise exception 'O aceite do responsável só é pedido para aluno menor de 18 anos.' using errcode = 'P0001';
    else
      null;
  end case;

  if coalesce(cardinality(_propositos), 0) = 0
     or exists (select 1 from unnest(_propositos) p where not (p = any (array['saude', 'biometria', 'ia_anamnese', 'ia_chat']))) then
    raise exception 'Escolha o que o responsável vai autorizar.' using errcode = 'P0001';
  end if;
  -- A academia pede a digital e o rosto (o termo impresso) e, desde
  -- 01/12/2026, a aprovação que libera o app do menor (o aceite de saúde): a
  -- recepção reenvia o pedido de quem está na tela de espera. A inteligência
  -- artificial continua só pelo aluno, no app.
  if v_pela = 'academia' and exists (select 1 from unnest(_propositos) p where p not in ('biometria', 'saude')) then
    raise exception 'A academia pede ao responsável a aprovação do app (dados de saúde) e a autorização da digital e do rosto. A inteligência artificial é pedida pelo aluno, no app.'
      using errcode = '42501';
  end if;

  -- Sem repetir e sem o que o responsável já autorizou na versão vigente.
  select coalesce(array_agg(distinct p order by p), '{}'::text[]) into v_propositos
    from unnest(_propositos) p
   where not public.aceite_responsavel_vigente(_aluno_id, p);
  if cardinality(v_propositos) = 0 then
    raise exception 'O responsável já autorizou o que foi pedido.' using errcode = 'P0001';
  end if;

  if char_length(v_nome) < 3 or char_length(v_nome) > 120 or position(' ' in v_nome) = 0 then
    raise exception 'Informe o nome completo do responsável.' using errcode = 'P0001';
  end if;
  if char_length(v_email) > 254 or v_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
    raise exception 'E-mail do responsável inválido.' using errcode = 'P0001';
  end if;
  -- O link vai para quem autoriza: o e-mail de login do próprio aluno não é o
  -- do responsável.
  select lower(u.email) into v_email_aluno from auth.users u where u.id = v_aluno.user_id;
  if v_email = v_email_aluno then
    raise exception 'O e-mail precisa ser o do responsável, e não o do aluno.' using errcode = 'P0001';
  end if;

  -- O pedido novo substitui os abertos que pedem o mesmo: o link antigo para
  -- de valer, e só o último e-mail conta.
  update public.responsavel_pedidos
     set cancelado_em = now()
   where aluno_id = _aluno_id
     and respondido_em is null
     and cancelado_em is null
     and expira_em > now()
     and propositos && v_propositos;

  insert into public.responsavel_pedidos
    (organization_id, aluno_id, responsavel_nome, responsavel_email, propositos, pedido_por, pedido_pela)
  values
    (v_aluno.organization_id, _aluno_id, v_nome, v_email, v_propositos, v_uid, v_pela)
  returning id, expira_em into v_id, v_expira;

  -- O e-mail leva só o primeiro nome do aluno e o nome da academia.
  select nullif(split_part(btrim(coalesce(p.full_name, '')), ' ', 1), '') into v_primeiro
    from public.profiles p where p.user_id = v_aluno.user_id;
  select o.nome into v_academia from public.organizations o where o.id = v_aluno.organization_id;

  return jsonb_build_object(
    'id', v_id,
    'expira_em', v_expira,
    'propositos', to_jsonb(v_propositos),
    'pedido_pela', v_pela,
    'responsavel_nome', v_nome,
    'responsavel_email', v_email,
    'aluno_primeiro_nome', v_primeiro,
    'academia', v_academia
  );
end;
$$;

revoke execute on function public.criar_pedido_responsavel(uuid, text, text, text[]) from public, anon;
grant execute on function public.criar_pedido_responsavel(uuid, text, text, text[]) to authenticated;
