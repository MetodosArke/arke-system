set lock_timeout = '5s';

-- A estimativa da composição corporal por foto, fase A (02/12/2026;
-- especificação 2026-12-02-composicao-corporal-por-foto-design.md).
--
-- A conta é toda no aparelho (src/lib/composicaoCorporal.ts), a partir da
-- silhueta que toda leitura já grava em `leituras_posturais.silhueta` e de três
-- dados que a pessoa informa: altura, peso e o sexo para a fórmula. Os três
-- passam a ir dentro da mesma silhueta (`altura_cm`, `peso_kg`, `sexo`); a
-- coluna e as funções de gravação não mudam (o jsonb já é guardado como vem,
-- com a trava contra imagem).
--
-- Nesta fase a estimativa só aparece para a equipe, para calibrar. Aqui:
--   1. o aceite da leitura pelo botão ganha a estimativa (versão nova e hash);
--   2. `conferencias_corporais`: a fita (e a bioimpedância) ao lado da
--      estimativa, uma por leitura, pelo mesmo acesso da conferência postural.

-- ── 1. O aceite ─────────────────────────────────────────────────────────────
-- O espelho de VERSAO_ACEITE_POSTURAL_LEAD (src/lib/consentimentoPosturalLead.ts).
create or replace function public.versao_aceite_postural_lead()
returns text
language sql
immutable
set search_path = public
as $$ select '2026-12-02.corpo'::text $$;

revoke execute on function public.versao_aceite_postural_lead() from public, anon;
grant execute on function public.versao_aceite_postural_lead() to authenticated, service_role;

-- A tabela de 20261486010000, com a linha nova (consentimentoPosturalLead.test.ts confere).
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
           when 'mapa@2026-12-01.dia' then '8405162c413431b97d21a71752684705be7b9674c350cb3677546bbbcb0ec216'
           when 'postural_lead@2026-12-02.corpo' then '38d58d98ceb0a7ce2f2767a2d2d69f7ed3a8f888b763579db2f3a0b55bd69eec'
         end;
$$;

revoke execute on function public.hash_texto_consentimento(text, text) from public, anon;
grant execute on function public.hash_texto_consentimento(text, text) to authenticated, service_role;

-- ── 2. A fita ao lado da estimativa ─────────────────────────────────────────
create table public.conferencias_corporais (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  leitura_id uuid not null unique references public.leituras_posturais(id) on delete cascade,
  -- A versão da regra da estimativa (VERSAO_COMPOSICAO) com que a tela comparou.
  versao_regra text not null constraint conferencias_corporais_versao check (versao_regra ~ '^[0-9a-z.]{1,20}$'),
  pescoco_cm numeric(5,1) constraint conferencias_corporais_pescoco check (pescoco_cm between 15 and 80),
  cintura_cm numeric(5,1) constraint conferencias_corporais_cintura check (cintura_cm between 40 and 220),
  quadril_cm numeric(5,1) constraint conferencias_corporais_quadril check (quadril_cm between 50 and 220),
  -- O % de gordura da bioimpedância, quando a academia tem o aparelho.
  gordura_bio_pct numeric(4,1) constraint conferencias_corporais_bio check (gordura_bio_pct between 2 and 70),
  conferido_por uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint conferencias_corporais_alguma_medida check (coalesce(pescoco_cm, cintura_cm, quadril_cm, gordura_bio_pct) is not null)
);

comment on table public.conferencias_corporais is
  'A fita métrica (e a bioimpedância) ao lado da estimativa da composição por foto (20261494010000), uma por leitura. Calibra a regra antes de a estimativa aparecer para a pessoa. Sem foto.';

create index idx_conferencias_corporais_org on public.conferencias_corporais (organization_id);

-- A organização vem da leitura; a leitura e a data de criação não mudam.
create or replace function public.carimbar_conferencia_corporal()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid;
begin
  select organization_id into v_org from public.leituras_posturais where id = new.leitura_id;
  if v_org is null then
    raise exception 'Leitura não encontrada.' using errcode = 'P0002';
  end if;
  new.organization_id := v_org;
  new.conferido_por := coalesce(auth.uid(), new.conferido_por);
  new.updated_at := now();
  if tg_op = 'UPDATE' then
    new.leitura_id := old.leitura_id;
    new.created_at := old.created_at;
  end if;
  return new;
end;
$$;
create trigger trg_carimbar_conferencia_corporal before insert or update on public.conferencias_corporais
  for each row execute function public.carimbar_conferencia_corporal();
revoke execute on function public.carimbar_conferencia_corporal() from public, anon, authenticated;

alter table public.conferencias_corporais enable row level security;
create policy leitura on public.conferencias_corporais for select to authenticated
  using ((select public.pode_conferir_leitura_postural(leitura_id)));
create policy "inclusão" on public.conferencias_corporais for insert to authenticated
  with check (conferido_por = (select auth.uid()) and (select public.pode_conferir_leitura_postural(leitura_id)));
-- Quem conferiu corrige; outra pessoa da equipe também pode refazer a medida.
create policy "alteração" on public.conferencias_corporais for update to authenticated
  using ((select public.pode_conferir_leitura_postural(leitura_id)))
  with check ((select public.pode_conferir_leitura_postural(leitura_id)));
create policy "duas etapas" on public.conferencias_corporais as restrictive for all to authenticated
  using ((select public.sessao_cumpre_duas_etapas()))
  with check ((select public.sessao_cumpre_duas_etapas()));
-- Sem exclusão pela API: a medida muda, não some. Sai junto com a leitura.
revoke delete on public.conferencias_corporais from anon, authenticated;
grant select, insert, update on public.conferencias_corporais to authenticated;
grant all on public.conferencias_corporais to service_role;
