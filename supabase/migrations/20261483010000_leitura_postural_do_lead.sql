set lock_timeout = '5s';

-- Leitura Postural do visitante, no balcão (decisão do responsável em
-- 02/12/2026). Depois do Mapa no "Mapear visitante", quem atende a saúde
-- pode fazer a Leitura Postural do lead, para o relatório que vai à pessoa.
--
-- 1. O aceite pelo botão, como o do Mapa: a versão e a linha do hash
--    (`postural_lead`).
-- 2. `leituras_posturais` passa a poder ficar no lead: `aluno_id` ou
--    `lead_id`, exatamente um; a prova do aceite na própria linha; do lead,
--    nunca foto (nem avaliação física).
-- 3. A inclusão: a do aluno, como era; a do lead, por quem atende a saúde na
--    academia do lead. A leitura não muda: a regra vigente já abre a linha a
--    quem atende a saúde na academia (`atende_saude(organization_id)`), a
--    mesma das respostas do Mapa do lead; a recepção continua sem ler.
-- 4. O gatilho carimba o aceite e recusa o lead sem Mapa de adulto (o menor
--    já é recusado no Mapa; sem Mapa, não há idade conferida).
--
-- A saída do lead: apagar o lead apaga as leituras dele (`on delete
-- cascade`). Não existe anonimização de lead.

-- ── 1. O aceite ─────────────────────────────────────────────────────────────
-- O espelho de VERSAO_ACEITE_POSTURAL_LEAD (src/lib/consentimentoPosturalLead.ts).
create or replace function public.versao_aceite_postural_lead()
returns text
language sql
immutable
set search_path = public
as $$ select '2026-12-02'::text $$;

revoke execute on function public.versao_aceite_postural_lead() from public, anon;
grant execute on function public.versao_aceite_postural_lead() to authenticated, service_role;

-- A tabela de 20261472010000, com a linha nova (o SHA-256 de
-- textoCanonicoPosturalLead(); consentimentoPosturalLead.test.ts confere).
create or replace function public.hash_texto_consentimento(_proposito text, _versao text)
returns text
language sql
immutable
set search_path = public
as $$
  select case _proposito || '@' || coalesce(_versao, '')
           when 'saude@2026-09-23' then '7917bba2d63139fcd507e40d98667254e897afd51091d8c4b4b6a3c691720bc1'
           when 'biometria@2026-10-03' then '72b7b71db4cc6355a8e834509eee84ee0987aea37b4ed026f0c998157e1d5b5f'
           when 'ia_anamnese@2026-09-23.4' then '2ed0994c040636d6fc4e03e633d1b01152873c37d6a4dde2ac769952bcc100b8'
           when 'ia_chat@2026-09-23.4' then 'e01ab8cfd98136124d012471e6abfccc3cba244ed81d3e521e488c9438d831f3'
           when 'fotos_postural@2026-11-25' then '6c5e0caf14ffc099d5e7b415d65b90b3fba3b67b9f61653fd2b781126d2cadda'
           when 'mapa@2026-11-25' then 'ea9d29e808d761583f66ae50a11b51672862fb8c3ca69245e43d046df8db2966'
           when 'postural_lead@2026-12-02' then 'f7abee7263eb7b0d43a24bbc9fc3fc603d3e57ab370e428ccc601c105d4e3561'
         end;
$$;

revoke execute on function public.hash_texto_consentimento(text, text) from public, anon;
grant execute on function public.hash_texto_consentimento(text, text) to authenticated, service_role;

-- ── 2. A leitura no lead ────────────────────────────────────────────────────
alter table public.leituras_posturais
  alter column aluno_id drop not null,
  add column lead_id uuid references public.leads(id) on delete cascade,
  -- A prova do aceite do visitante pelo botão (propósito `postural_lead`):
  -- carimbada pelo banco. O aluno não usa: a leitura dele segue o
  -- consentimento de saúde.
  add column aceite_versao text,
  add column aceite_sha256 text,
  add column aceite_user_agent text,
  add column aceite_em timestamptz,
  add constraint leituras_posturais_um_alvo check (num_nonnulls(aluno_id, lead_id) = 1),
  -- Do lead, nunca foto: ficam os pontos, as medidas, os achados e a silhueta.
  add constraint leituras_posturais_lead_sem_foto check (
    lead_id is null or (not fotos_guardadas and avaliacao_id is null and aceite_versao is not null and aceite_em is not null)
  );

comment on column public.leituras_posturais.lead_id is
  'O visitante da Leitura Postural no balcão (20261483010000). Exatamente um de aluno_id e lead_id. Sem foto, nunca; apagar o lead apaga a leitura.';
comment on column public.leituras_posturais.aceite_user_agent is
  'Navegador do aparelho em que o visitante tocou em "Começar as fotos". Sem IP, de propósito: ver 20261410010000.';

create index idx_leituras_posturais_lead on public.leituras_posturais (lead_id, feita_em desc) where lead_id is not null;

-- ── 3. A inclusão ───────────────────────────────────────────────────────────
-- Uma regra por operação: a de 20261470010000 sai inteira e volta com o lead.
drop policy "inclusão" on public.leituras_posturais;
create policy "inclusão" on public.leituras_posturais for insert to authenticated
  with check (
    feita_por = (select auth.uid())
    and (
      (aluno_id is not null
        and organization_id = (select a.organization_id from public.alunos a where a.id = leituras_posturais.aluno_id)
        and (public.atende_saude(organization_id) or ((select public.equipe_metodo()) and public.aluno_no_metodo(aluno_id))))
      or (lead_id is not null
        and organization_id = (select l.organization_id from public.leads l where l.id = leituras_posturais.lead_id)
        and public.atende_saude(organization_id))
    )
  );

-- ── 4. O gatilho ────────────────────────────────────────────────────────────
create or replace function public.carimbar_leitura_postural()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- security definer: current_user aqui é o dono da função. Pela API há
  -- sempre auth.uid(); a service role não tem, e manda quem fez.
  new.feita_em := now();
  new.feita_por := coalesce(auth.uid(), new.feita_por);

  if new.lead_id is not null then
    -- O visitante aceitou pelo botão: o banco carimba a prova.
    new.aceite_versao := public.versao_aceite_postural_lead();
    new.aceite_sha256 := public.hash_texto_consentimento('postural_lead', new.aceite_versao);
    new.aceite_user_agent := left(public.navegador_da_requisicao(), 300);
    new.aceite_em := now();
    if new.fotos_guardadas then
      raise exception 'Do visitante, nenhuma foto é guardada: só os pontos e as medidas.' using errcode = 'P0001';
    end if;
    -- A idade do lead só é conferida no Mapa (a pergunta 1, conferida no
    -- banco; o menor é recusado ali). Sem Mapa de adulto, sem leitura.
    if not exists (
      select 1 from public.mapas m
       where m.lead_id = new.lead_id and m.organization_id = new.organization_id and m.faixa_idade between 1 and 5
    ) then
      raise exception 'A leitura postural do visitante vem depois do Mapa. Menor de 18 anos faz com o responsável, na matrícula.'
        using errcode = 'P0001';
    end if;
    return new;
  end if;

  -- O aluno: o consentimento é o de saúde, sem aceite na linha.
  new.aceite_versao := null;
  new.aceite_sha256 := null;
  new.aceite_user_agent := null;
  new.aceite_em := null;
  perform public.exigir_liberacao_consentimento(new.aluno_id, 'saude');
  if new.fotos_guardadas and not public.aluno_autorizou_fotos_postural(new.aluno_id) then
    raise exception 'O aluno não autorizou guardar as fotos da avaliação postural. A leitura pode ser salva sem as fotos.'
      using errcode = 'P0001';
  end if;
  if new.avaliacao_id is not null and not exists (
    select 1 from public.avaliacoes_fisicas af where af.id = new.avaliacao_id and af.aluno_id = new.aluno_id
  ) then
    raise exception 'A avaliação física é de outro aluno.' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

-- Função de gatilho nasce (e continua) com EXECUTE para o PUBLIC: fora.
revoke execute on function public.carimbar_leitura_postural() from public, anon, authenticated;
