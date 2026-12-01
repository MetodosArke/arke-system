set lock_timeout = '5s';

-- Autoleitura postural no Mapa público (decisão do responsável em 01/12/2026).
--
-- Depois de enviar as perguntas pelo link (`/#/mapa/<slug>`, o do Método
-- direto e o do dia de avaliações), a pessoa pode fazer a leitura da própria
-- postura pelo celular. A foto é lida no aparelho e nunca sai dele: chegam os
-- pontos, as medidas, os achados e a silhueta, como a leitura do visitante no
-- balcão (20261483010000) e a do avaliado do dia (20261488010000).
--
-- 1. `mapa_leitura_tokens`: o token de uso único que liga a leitura ao lead
--    recém-criado por aquele mesmo Mapa. A edge function `mapa-publico` pede
--    o token logo depois de gravar o Mapa e o devolve ao navegador; o banco
--    guarda só o SHA-256. Vale 30 minutos e serve a uma leitura só. O
--    navegador nunca manda id de lead.
-- 2. `leituras_posturais.feita_por` pode ficar nulo na leitura feita pela
--    própria pessoa (não há ninguém logado). Do aluno, nunca.
-- 3. `emitir_token_leitura_do_mapa` e `gravar_leitura_postural_do_mapa`: só a
--    service role (a edge function, depois do freio e do captcha).
--
-- O aceite é o mesmo do visitante (`postural_lead@2026-12-02`): a linha fica
-- acima do botão "Começar as fotos", e o texto não muda. O menor não chega
-- aqui: o Mapa dele é recusado, a emissão exige o Mapa de adulto, e o gatilho
-- da leitura confere de novo.

-- ── 1. O token ──────────────────────────────────────────────────────────────
create table public.mapa_leitura_tokens (
  token_sha256 text primary key constraint mapa_leitura_tokens_hash check (token_sha256 ~ '^[0-9a-f]{64}$'),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  -- Um token por Mapa, para sempre: um Mapa, no máximo uma autoleitura.
  mapa_id uuid not null unique references public.mapas(id) on delete cascade,
  expira_em timestamptz not null,
  usado_em timestamptz,
  created_at timestamptz not null default now()
);

comment on table public.mapa_leitura_tokens is
  'O token de uso único da autoleitura postural do Mapa público (20261490010000): só o hash, 30 minutos, uma leitura. Só a service role, pelas funções emitir_token_leitura_do_mapa e gravar_leitura_postural_do_mapa.';

create index idx_mapa_leitura_tokens_org on public.mapa_leitura_tokens (organization_id);

-- Só do servidor: RLS ligado e sem regra (rlsSemRegra.guarda).
alter table public.mapa_leitura_tokens enable row level security;
revoke all on public.mapa_leitura_tokens from anon, authenticated;
grant all on public.mapa_leitura_tokens to service_role;

-- ── 2. A leitura feita pela própria pessoa ──────────────────────────────────
alter table public.leituras_posturais alter column feita_por drop not null;
alter table public.leituras_posturais
  add constraint leituras_posturais_autor check (feita_por is not null or (aluno_id is null and aceite_em is not null));
comment on column public.leituras_posturais.feita_por is
  'Quem fez a leitura. Nulo só na autoleitura do Mapa público (20261490010000): a própria pessoa, pelo link, com o aceite pelo botão.';

-- ── 3. As funções ───────────────────────────────────────────────────────────
-- Logo depois de gravar o Mapa pelo link: o token que a edge function devolve
-- ao navegador. Só o Mapa do link, de adulto, de um lead (da academia ou
-- comercial), gravado agora há pouco, e uma vez só.
create or replace function public.emitir_token_leitura_do_mapa(_mapa_id uuid)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_mapa public.mapas%rowtype;
  v_token text := encode(extensions.gen_random_bytes(32), 'hex');
begin
  select * into v_mapa from public.mapas where id = _mapa_id;
  if v_mapa.id is null
     or v_mapa.origem <> 'link'
     or v_mapa.aluno_id is not null
     or num_nonnulls(v_mapa.lead_id, v_mapa.lead_comercial_id) <> 1
     or v_mapa.faixa_idade is null or v_mapa.faixa_idade not between 1 and 5
     or v_mapa.respondido_em < now() - interval '5 minutes' then
    raise exception 'Este Mapa não aceita a leitura postural pelo link.' using errcode = 'P0001';
  end if;
  insert into public.mapa_leitura_tokens (token_sha256, organization_id, mapa_id, expira_em)
  values (encode(sha256(convert_to(v_token, 'UTF8')), 'hex'), v_mapa.organization_id, v_mapa.id, now() + interval '30 minutes');
  return v_token;
end;
$$;

revoke execute on function public.emitir_token_leitura_do_mapa(uuid) from public, anon, authenticated;
grant execute on function public.emitir_token_leitura_do_mapa(uuid) to service_role;

-- A leitura feita pela pessoa: o token decide o lead (o do Mapa que o
-- emitiu), e é consumido na mesma transação. As medidas e os achados já vêm
-- recalculados pela edge function a partir dos pontos, com a regra pura.
create or replace function public.gravar_leitura_postural_do_mapa(
  _token text,
  _versao_regra text,
  _medidas jsonb,
  _achados jsonb,
  _pontos jsonb,
  _silhueta jsonb,
  _user_agent text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_token public.mapa_leitura_tokens%rowtype;
  v_mapa public.mapas%rowtype;
  v_id uuid;
begin
  select * into v_token from public.mapa_leitura_tokens
   where token_sha256 = encode(sha256(convert_to(coalesce(_token, ''), 'UTF8')), 'hex')
   for update;
  if v_token.token_sha256 is null or v_token.usado_em is not null or v_token.expira_em < now() then
    raise exception 'O prazo para a leitura terminou. A equipe faz a leitura com você na conversa de retorno.' using errcode = 'P0002';
  end if;
  update public.mapa_leitura_tokens set usado_em = now() where token_sha256 = v_token.token_sha256;

  select * into v_mapa from public.mapas where id = v_token.mapa_id;

  -- Sem foto, nem por engano: só pontos, medidas, achados e silhueta.
  if concat_ws(' ', _pontos::text, _medidas::text, _achados::text, _silhueta::text) ~* 'data:image|base64|"(fotos?|imagem|image)[a-z_]*"\s*:' then
    raise exception 'A leitura não leva foto: só os pontos do corpo.' using errcode = 'P0001';
  end if;
  if _versao_regra is distinct from '1' then
    raise exception 'Versão da regra desconhecida.' using errcode = 'P0001';
  end if;
  -- O espelho de CHAVES_MEDIDA (src/lib/leituraPostural.ts; autoleituraPostural.guarda confere).
  if jsonb_typeof(_achados) <> 'array' or exists (
    select 1 from jsonb_array_elements(_achados) a
     where coalesce(a ->> 'chave', '') not in (
       'desnivel_ombros', 'desnivel_quadril', 'inclinacao_cabeca', 'desvio_tronco', 'joelho_direito', 'joelho_esquerdo',
       'cabeca_frente_direito', 'cabeca_frente_esquerdo', 'ombro_frente_direito', 'ombro_frente_esquerdo',
       'hiperextensao_joelho_direito', 'hiperextensao_joelho_esquerdo')
  ) then
    raise exception 'Achado fora da regra da leitura.' using errcode = 'P0001';
  end if;
  if jsonb_typeof(_pontos) <> 'object'
     or exists (select 1 from jsonb_object_keys(_pontos) k where k not in ('frente', 'costas', 'perfil_direito', 'perfil_esquerdo')) then
    raise exception 'Os pontos não estão no formato da leitura.' using errcode = 'P0001';
  end if;

  -- O gatilho carimba o aceite (postural_lead) e confere o Mapa de adulto.
  insert into public.leituras_posturais
    (organization_id, lead_id, lead_comercial_id, feita_por, versao_regra, medidas, achados, descartados, pontos, silhueta, fotos_guardadas)
  values
    (v_mapa.organization_id, v_mapa.lead_id, v_mapa.lead_comercial_id, null, _versao_regra, _medidas, _achados, '[]'::jsonb,
     _pontos, _silhueta, false)
  returning id into v_id;
  -- Pela service role o cabeçalho é o da edge function: o navegador da pessoa vem dela.
  update public.leituras_posturais set aceite_user_agent = left(_user_agent, 300) where id = v_id;
  return v_id;
end;
$$;

revoke execute on function public.gravar_leitura_postural_do_mapa(text, text, jsonb, jsonb, jsonb, jsonb, text) from public, anon, authenticated;
grant execute on function public.gravar_leitura_postural_do_mapa(text, text, jsonb, jsonb, jsonb, jsonb, text) to service_role;
