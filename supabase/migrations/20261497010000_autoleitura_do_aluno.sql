set lock_timeout = '5s';

-- A autoleitura postural do aluno fora da pré-consulta (07/12/2026): no fim do
-- acolhimento do Método e na tela "Seu Mapa". As mesmas conferências de
-- gravar_autoleitura_preconsulta (20261491010000), sem a consulta: o aluno é o
-- da sessão, no Método, e a sessão simulada não grava. O consentimento é o de
-- saúde, e o menor segue a trava do gatilho (carimbar_leitura_postural).
create or replace function public.gravar_autoleitura_do_aluno(
  _versao_regra text,
  _medidas jsonb,
  _achados jsonb,
  _pontos jsonb,
  _silhueta jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_a public.alunos%rowtype;
  v_id uuid;
begin
  select a.* into v_a
    from public.alunos a
   where a.user_id = auth.uid() and a.metodo_arke_status = 'ativo' and a.anonimizado_em is null
   order by a.metodo_arke_ativado_em desc nulls last
   limit 1;
  if v_a.id is null then
    raise exception 'Só o próprio aluno do Método faz a autoleitura por aqui.' using errcode = '42501';
  end if;
  if public.sessao_simulada() then
    raise exception 'Em perfil simulado, a leitura fica para o próprio aluno.' using errcode = '42501';
  end if;

  if concat_ws(' ', _pontos::text, _medidas::text, _achados::text, _silhueta::text) ~* 'data:image|base64|"(fotos?|imagem|image)[a-z_]*"\s*:' then
    raise exception 'A leitura não leva foto: só os pontos do corpo.' using errcode = 'P0001';
  end if;
  if _versao_regra is distinct from '1' then
    raise exception 'Versão da regra desconhecida.' using errcode = 'P0001';
  end if;
  -- O espelho de CHAVES_MEDIDA (src/lib/leituraPostural.ts), como em gravar_leitura_postural_do_mapa.
  if jsonb_typeof(_achados) <> 'array' or exists (
    select 1 from jsonb_array_elements(_achados) a
     where coalesce(a ->> 'chave', '') not in (
       'desnivel_ombros', 'desnivel_quadril', 'inclinacao_cabeca', 'desvio_tronco', 'joelho_direito', 'joelho_esquerdo',
       'cabeca_frente_direito', 'cabeca_frente_esquerdo', 'ombro_frente_direito', 'ombro_frente_esquerdo',
       'hiperextensao_joelho_direito', 'hiperextensao_joelho_esquerdo')
  ) then
    raise exception 'Achado fora da regra da leitura.' using errcode = 'P0001';
  end if;
  if jsonb_typeof(_pontos) <> 'object' or jsonb_typeof(_medidas) <> 'object'
     or exists (select 1 from jsonb_object_keys(_pontos) k where k not in ('frente', 'costas', 'perfil_direito', 'perfil_esquerdo')) then
    raise exception 'Os pontos não estão no formato da leitura.' using errcode = 'P0001';
  end if;

  insert into public.leituras_posturais
    (organization_id, aluno_id, feita_por, versao_regra, medidas, achados, descartados, pontos, silhueta, fotos_guardadas, observacao)
  values
    (v_a.organization_id, v_a.id, auth.uid(), _versao_regra, _medidas, _achados, '[]'::jsonb, _pontos, _silhueta, false,
     'Autoleitura do aluno no Mapa.')
  returning id into v_id;
  return v_id;
end;
$$;

revoke execute on function public.gravar_autoleitura_do_aluno(text, jsonb, jsonb, jsonb, jsonb) from public, anon;
grant execute on function public.gravar_autoleitura_do_aluno(text, jsonb, jsonb, jsonb, jsonb) to authenticated;
