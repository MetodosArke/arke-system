set lock_timeout = '5s';

-- O Mapa ARKE Completo é o novo acolhimento M.A.P.A.® do Método (decisão do
-- responsável, 01/12/2026).
--
-- O acolhimento deixou de ser o formulário de texto livre: o aluno do Método
-- responde o Mapa Completo (40 perguntas), e o consentimento de saúde continua
-- gravado em `anamnese_acolhimento` (a prova, a versão e a retirada), agora sem
-- as respostas de texto. As respostas de saúde do acolhimento passam a ser as
-- de `mapa_respostas`.
--
-- Por isso a retirada do consentimento de saúde (Perfil → Privacidade) apaga
-- também as respostas dos Mapas do aluno. A ficha do Mapa (`mapas`, sem
-- resposta de saúde) fica, como a linha da anamnese fica com a prova; as
-- conversas do Check de Rota (`mapa_check_rota`) ficam, porque são o registro
-- do trabalho de quem atende, como a sugestão ao mentor.
--
-- O resto da função é o de 20261361010000.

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
    raise exception 'Não há consentimento de saúde para retirar.' using errcode = 'P0001';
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
