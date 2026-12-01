set lock_timeout = '5s';

-- O aluno Free retira o aceite de saúde do Mapa ARKE pelo app (01/12/2026).
--
-- O aluno do Free responde o Mapa da academia pelo app (`responder_mapa`), e o
-- aceite dele fica na ficha do Mapa (`mapas.aceite_*`, a linha `mapa` do
-- hash), sem linha em `anamnese_acolhimento`. A retirada pelo app
-- (`revogar_consentimento_saude`) só retirava a da anamnese e recusava com
-- "Não há consentimento de saúde para retirar.": o Free com Mapa e sem
-- anamnese não tinha como retirar.
--
-- O caminho mais simples, sem coluna nova: a retirada passa a valer também
-- para quem tem respostas do Mapa e nenhuma anamnese a retirar. Apaga as
-- respostas, como já fazia, e grava a data da retirada na linha da anamnese
-- (criada vazia, sem aceite, quando não existe). A linha é onde o app e o
-- banco já leem a retirada: o acolhimento do Método não prende quem retirou,
-- a pergunta de dor do fim do treino e a sugestão de progressão respeitam, e
-- a Privacidade mostra "retirado". Nenhum aceite é gravado por ninguém: a
-- linha nasce com o aceite nulo, e os gatilhos do titular, do menor e da prova
-- só agem na concessão.
--
-- Autorizar de novo, no Free, é responder o Mapa outra vez: `responder_mapa`
-- grava o aceite novo do Mapa e zera a retirada anterior, como o gatilho do
-- titular faz na anamnese. No Método o acolhimento continua pedindo o termo de
-- saúde (a retirada zerada sem aceite volta a pedir a autorização).
--
-- O resto das duas funções é o de 20261480010000 e 20261472010000.

create or replace function public.revogar_consentimento_saude(_aluno_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (
    select 1 from public.alunos a where a.id = _aluno_id and a.user_id = auth.uid()
  ) then
    raise exception 'Só o próprio aluno retira o consentimento de saúde dele.' using errcode = '42501';
  end if;
  if public.sessao_simulada() then
    raise exception 'Em perfil simulado, só a própria pessoa autoriza, retira a autorização, aceita ou assina. Peça a ela para fazer isso no app dela.'
      using errcode = 'P0001';
  end if;

  update public.anamnese_acolhimento
     set consentimento_lgpd_versao = null,
         consentimento_lgpd_revogado_em = now(),
         concluida_em = null,
         objetivo_principal = null,
         expectativas = null,
         experiencias_exercicio = null,
         estilo_treino = null,
         frequencia_semanal_desejada = null,
         tempo_disponivel = null,
         rotina_diaria = null,
         qualidade_sono = null,
         nivel_estresse = null,
         dores_lesoes = null,
         medicamentos = null,
         alimentacao_rotina = null,
         alimentos_gosta = null,
         alimentos_nao_gosta = null
   where aluno_id = _aluno_id
     and consentimento_lgpd_revogado_em is null;
  if not found then
    -- Sem anamnese a retirar: vale o aceite do Mapa (o aluno do Free), se há
    -- respostas dele guardadas.
    if not exists (
      select 1 from public.mapa_respostas r join public.mapas m on m.id = r.mapa_id where m.aluno_id = _aluno_id
    ) then
      raise exception 'Não há consentimento de saúde para retirar.' using errcode = 'P0001';
    end if;
    update public.anamnese_acolhimento set consentimento_lgpd_revogado_em = now() where aluno_id = _aluno_id;
    if not found then
      insert into public.anamnese_acolhimento (aluno_id, organization_id, consentimento_lgpd_revogado_em)
      select a.id, a.organization_id, now() from public.alunos a where a.id = _aluno_id;
    end if;
  end if;

  -- O resumo da IA saiu das respostas que acabaram de ser apagadas.
  delete from public.sentinela_anamnese where aluno_id = _aluno_id;
  -- As respostas do Mapa ARKE, que desde 01/12/2026 são o acolhimento.
  delete from public.mapa_respostas
   where mapa_id in (select m.id from public.mapas m where m.aluno_id = _aluno_id);
end;
$$;

revoke execute on function public.revogar_consentimento_saude(uuid) from public, anon;
grant execute on function public.revogar_consentimento_saude(uuid) to authenticated;

create or replace function public.responder_mapa(
  _aluno_id uuid,
  _tamanho text,
  _respostas jsonb,
  _caminho text,
  _primeira_conquista smallint,
  _faixa_idade smallint,
  _primeiro_check smallint
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_aluno public.alunos;
  v_id uuid;
begin
  select * into v_aluno from public.alunos where id = _aluno_id;
  if v_aluno.id is null or v_aluno.user_id is distinct from auth.uid() or v_aluno.anonimizado_em is not null then
    raise exception 'Só o próprio aluno responde o Mapa.' using errcode = '42501';
  end if;
  if public.sessao_simulada() then
    raise exception 'Em perfil simulado, só a própria pessoa responde o Mapa.' using errcode = 'P0001';
  end if;
  if not public.sessao_cumpre_duas_etapas() then
    raise exception 'Confirme a verificação em duas etapas para responder.' using errcode = 'P0001';
  end if;
  perform public.exigir_liberacao_consentimento(_aluno_id, 'saude');
  v_id := public.gravar_mapa(v_aluno.organization_id, _aluno_id, null, _tamanho, 'app', _respostas, _caminho,
                             _primeira_conquista, _faixa_idade, _primeiro_check, public.navegador_da_requisicao(), auth.uid());
  -- O aceite novo do Mapa, dado pelo próprio aluno, zera a retirada anterior.
  update public.anamnese_acolhimento
     set consentimento_lgpd_revogado_em = null
   where aluno_id = _aluno_id
     and consentimento_lgpd_revogado_em is not null;
  return v_id;
end;
$$;

revoke execute on function public.responder_mapa(uuid, text, jsonb, text, smallint, smallint, smallint) from public, anon;
grant execute on function public.responder_mapa(uuid, text, jsonb, text, smallint, smallint, smallint) to authenticated;
