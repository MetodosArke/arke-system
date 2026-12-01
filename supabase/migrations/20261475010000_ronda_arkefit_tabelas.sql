set lock_timeout = '5s';

-- A Ronda da ArkeFit (CRM da Visão Master, 27/11/2026,
-- docs/superpowers/specs/2026-11-27-crm-visao-master-design.md, item 3): a
-- foto do dia da equipe comercial (itens), os contatos registrados com cada
-- lead, academia ou aluno do Método direto, os roteiros por fase e a
-- temperatura do lead em SQL.
--
-- Tabelas da plataforma, sem organization_id (exceção declarada, como
-- leads_comerciais): o alvo pode ser um lead, uma academia ou um aluno.

create table public.ronda_arkefit_itens (
  id uuid primary key default gen_random_uuid(),
  data date not null,
  fase text not null check (fase in ('lead_novo', 'apresentacao_amanha', 'apresentou_nao_fechou', 'lead_esfriando', 'indicacao',
                                     'trial_vencendo', 'pos_implantacao', 'academia_em_risco', 'mensalidade_b2b', 'metodo_direto',
                                     'retorno')),
  motivo text not null,
  -- O nome e o telefone do alvo, copiados na geração: o Comercial não lê
  -- `organizations` pelo RLS, e o aluno do Método direto entra só com o nome,
  -- o telefone e o motivo neutro (nada de saúde nem de anamnese).
  nome text not null,
  telefone text,
  -- Nulo: a Ronda geral da área.
  responsavel_id uuid references auth.users(id) on delete set null,
  lead_id uuid references public.leads_comerciais(id) on delete cascade,
  organization_id uuid references public.organizations(id) on delete cascade,
  aluno_id uuid references public.alunos(id) on delete cascade,
  feito_em timestamptz,
  feito_por uuid references auth.users(id) on delete set null,
  contato_id uuid,
  created_at timestamptz not null default now(),
  check (num_nonnulls(lead_id, organization_id, aluno_id) = 1)
);

comment on table public.ronda_arkefit_itens is
  'A Ronda da ArkeFit: um item por alvo, por fase, por dia. Tabela da plataforma, sem organization_id (exceção declarada): o alvo é um lead, uma academia ou um aluno do Método direto.';

create unique index ronda_arkefit_itens_lead_unico on public.ronda_arkefit_itens (data, fase, lead_id) where lead_id is not null;
create unique index ronda_arkefit_itens_org_unico on public.ronda_arkefit_itens (data, fase, organization_id) where organization_id is not null;
create unique index ronda_arkefit_itens_aluno_unico on public.ronda_arkefit_itens (data, fase, aluno_id) where aluno_id is not null;
create index ronda_arkefit_itens_dia_idx on public.ronda_arkefit_itens (data);

create table public.contatos_comerciais (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid references public.leads_comerciais(id) on delete cascade,
  organization_id uuid references public.organizations(id) on delete cascade,
  aluno_id uuid references public.alunos(id) on delete cascade,
  item_id uuid references public.ronda_arkefit_itens(id) on delete set null,
  canal text not null check (canal in ('ligacao', 'whatsapp', 'email', 'pessoal', 'reuniao')),
  resultado text not null check (resultado in ('registro', 'objecao', 'agendado', 'apresentacao_marcada')),
  objecao text,
  agendado_para timestamptz,
  apresentacao_em timestamptz,
  comentario text not null check (length(btrim(comentario)) > 0),
  criado_por uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  check (num_nonnulls(lead_id, organization_id, aluno_id) = 1),
  check (resultado <> 'objecao' or length(btrim(coalesce(objecao, ''))) > 0),
  check (resultado <> 'agendado' or agendado_para is not null),
  check (resultado <> 'apresentacao_marcada' or (apresentacao_em is not null and lead_id is not null))
);

comment on table public.contatos_comerciais is
  'O histórico de contatos da equipe ArkeFit com cada lead, academia ou aluno do Método direto. Grava só por registrar_contato_comercial; não se edita nem se apaga. Tabela da plataforma, sem organization_id (exceção declarada).';

create index contatos_comerciais_lead_idx on public.contatos_comerciais (lead_id, created_at desc) where lead_id is not null;
create index contatos_comerciais_org_idx on public.contatos_comerciais (organization_id, created_at desc) where organization_id is not null;
create index contatos_comerciais_aluno_idx on public.contatos_comerciais (aluno_id, created_at desc) where aluno_id is not null;
create index contatos_comerciais_retorno_idx on public.contatos_comerciais (agendado_para) where resultado = 'agendado';
create index contatos_comerciais_dia_idx on public.contatos_comerciais (created_at);

alter table public.ronda_arkefit_itens
  add constraint ronda_arkefit_itens_contato_fk foreign key (contato_id) references public.contatos_comerciais(id) on delete set null;

create table public.ronda_arkefit_scripts (
  id uuid primary key default gen_random_uuid(),
  fase text not null check (fase in ('lead_novo', 'apresentacao_amanha', 'apresentou_nao_fechou', 'lead_esfriando', 'indicacao',
                                     'trial_vencendo', 'pos_implantacao', 'academia_em_risco', 'mensalidade_b2b', 'metodo_direto',
                                     'retorno')),
  -- Nulo: o roteiro da fase para todas as frentes; com a frente, o dela vence.
  frente text check (frente in ('academia', 'pessoa_fisica', 'profissional')),
  texto text not null check (length(btrim(texto)) > 0),
  updated_at timestamptz not null default now()
);

comment on table public.ronda_arkefit_scripts is
  'Os roteiros da Ronda da ArkeFit por fase e por frente (nula = todas). O padrão vem por migration; o Sócio edita. Tabela da plataforma, sem organization_id (exceção declarada).';

create unique index ronda_arkefit_scripts_unico on public.ronda_arkefit_scripts (fase, coalesce(frente, ''));

alter table public.ronda_arkefit_itens enable row level security;
alter table public.contatos_comerciais enable row level security;
alter table public.ronda_arkefit_scripts enable row level security;

-- Itens e contatos: só leitura pela API. Grava a rotina (gerar_ronda_arkefit)
-- e a RPC registrar_contato_comercial (security definer).
revoke all on public.ronda_arkefit_itens, public.contatos_comerciais, public.ronda_arkefit_scripts from anon, authenticated;
grant select on public.ronda_arkefit_itens, public.contatos_comerciais to authenticated;
grant select, update (texto) on public.ronda_arkefit_scripts to authenticated;
grant all on public.ronda_arkefit_itens, public.contatos_comerciais, public.ronda_arkefit_scripts to service_role;

-- Quem vê um item: o Comercial (e o Sócio) vê todos; o Suporte, a
-- pós-implantação e a academia em risco; o Financeiro, a mensalidade B2B;
-- e o retorno, também quem o agendou.
create policy "leitura" on public.ronda_arkefit_itens for select to authenticated
  using (
    (select public.acesso_arkefit('comercial'))
    or (fase in ('pos_implantacao', 'academia_em_risco') and (select public.acesso_arkefit('suporte')))
    or (fase = 'mensalidade_b2b' and (select public.acesso_arkefit('financeiro')))
    or (fase = 'retorno' and responsavel_id = (select auth.uid())
        and ((select public.acesso_arkefit('suporte')) or (select public.acesso_arkefit('financeiro'))))
  );

-- O histórico: o Comercial vê todos; o Suporte e o Financeiro, o das academias.
create policy "leitura" on public.contatos_comerciais for select to authenticated
  using (
    (select public.acesso_arkefit('comercial'))
    or (organization_id is not null and ((select public.acesso_arkefit('suporte')) or (select public.acesso_arkefit('financeiro'))))
  );

create policy "leitura" on public.ronda_arkefit_scripts for select to authenticated
  using ((select public.acesso_arkefit('comercial')) or (select public.acesso_arkefit('suporte')) or (select public.acesso_arkefit('financeiro')));

create policy "alteracao" on public.ronda_arkefit_scripts for update to authenticated
  using ((select public.acesso_arkefit('socio')))
  with check ((select public.acesso_arkefit('socio')));

-- As duas etapas, como o resto da Visão Master (acesso_arkefit já as exige;
-- a restritiva vale para qualquer regra que entrar depois).
create policy "duas etapas" on public.ronda_arkefit_itens as restrictive for all to authenticated
  using ((select public.sessao_verificada())) with check ((select public.sessao_verificada()));
create policy "duas etapas" on public.contatos_comerciais as restrictive for all to authenticated
  using ((select public.sessao_verificada())) with check ((select public.sessao_verificada()));
create policy "duas etapas" on public.ronda_arkefit_scripts as restrictive for all to authenticated
  using ((select public.sessao_verificada())) with check ((select public.sessao_verificada()));

insert into public.ronda_arkefit_scripts (fase, frente, texto) values
  ('lead_novo', null, 'Oi, {primeiro_nome}! Aqui é da ArkeFit. Vi que você se interessou. Posso te explicar em poucos minutos como funciona?'),
  ('lead_novo', 'academia', 'Oi, {primeiro_nome}! Aqui é da ArkeFit. Vi o interesse da {nome_negocio}. Posso te mostrar em 20 minutos como a ArkeFit ajuda a reter alunos?'),
  ('lead_novo', 'pessoa_fisica', 'Oi, {primeiro_nome}! Aqui é da ArkeFit. Vi que você quer conhecer o Método ARKE. Posso te contar como funciona o acompanhamento?'),
  ('lead_novo', 'profissional', 'Oi, {primeiro_nome}! Aqui é da ArkeFit. Vi que você é personal e se interessou. Posso te mostrar como fica o seu painel?'),
  ('apresentacao_amanha', null, 'Oi, {primeiro_nome}! Passando para confirmar nossa apresentação amanhã. Está tudo certo?'),
  ('apresentou_nao_fechou', null, 'Oi, {primeiro_nome}! Obrigado pela conversa de ontem. O que achou? Ficou alguma dúvida para começar?'),
  ('lead_esfriando', null, 'Oi, {primeiro_nome}! Aqui é da ArkeFit. Faz um tempo que não conversamos. Ainda faz sentido falarmos sobre isso?'),
  ('indicacao', null, 'Oi, {primeiro_nome}! Aqui é da ArkeFit. Recebemos a sua indicação e queria me apresentar. Podemos conversar?'),
  ('trial_vencendo', null, 'Oi, {primeiro_nome}! A homologação da {nome_negocio} termina nos próximos dias. Como está sendo até aqui? Posso ajudar a seguir?'),
  ('pos_implantacao', null, 'Oi, {primeiro_nome}! Aqui é da ArkeFit. Como estão os primeiros dias da {nome_negocio} com o sistema? Precisa de algo?'),
  ('academia_em_risco', null, 'Oi, {primeiro_nome}! Aqui é da ArkeFit. Queria entender como está o dia a dia da {nome_negocio} e como podemos ajudar.'),
  ('mensalidade_b2b', null, 'Oi, {primeiro_nome}! Aqui é do financeiro da ArkeFit. Notamos uma mensalidade em aberto da {nome_negocio}. Posso te ajudar a regularizar?'),
  ('metodo_direto', null, 'Oi, {primeiro_nome}! Aqui é da ArkeFit. Como está sendo seguir seu plano no Método ARKE? Quero saber como posso te ajudar.'),
  ('retorno', null, 'Oi, {primeiro_nome}! Como combinado, estou retornando o contato. Podemos conversar agora?');

-- A temperatura do lead, espelho de src/lib/temperaturaLead.ts. Cada peso leva
-- o comentário com o caminho dele em PESOS_TEMPERATURA, que
-- temperaturaLead.espelho.guarda.test.ts confere. Mudou um, muda nos dois.
create or replace function public.temperatura_lead_comercial(
  _status text,
  _origem text,
  _ultimo_contato timestamptz,
  _apresentacao_em timestamptz,
  _status_desde timestamptz,
  _agora timestamptz default now()
)
returns integer
language plpgsql
stable
set search_path = public
as $$
declare
  -- Pesos versão 1 (PESOS_TEMPERATURA.versao).
  v_hoje date := (_agora at time zone 'America/Sao_Paulo')::date;
  v_pontos integer;
  v_dias integer;
begin
  v_pontos := case _status
    when 'novo' then 10 -- etapa.novo
    when 'qualificacao' then 25 -- etapa.qualificacao
    when 'demonstracao' then 40 -- etapa.demonstracao
    when 'negociacao' then 55 -- etapa.negociacao
  end;
  -- Ganho, perdido e o que não é etapa aberta: sem temperatura.
  if v_pontos is null then
    return null;
  end if;

  if _ultimo_contato is null then
    v_pontos := v_pontos + (-5); -- contato.nunca
  else
    v_dias := v_hoje - (_ultimo_contato at time zone 'America/Sao_Paulo')::date;
    if v_dias <= 1 then
      v_pontos := v_pontos + 20; -- contato.ateOntem
    elsif v_dias <= 3 then
      v_pontos := v_pontos + 12; -- contato.ate3
    elsif v_dias <= 7 then
      v_pontos := v_pontos + 5; -- contato.ate7
    elsif v_dias > 14 then
      v_pontos := v_pontos + (-15); -- contato.mais14
    end if;
  end if;

  if _apresentacao_em is not null then
    if _apresentacao_em > _agora then
      v_pontos := v_pontos + 15; -- apresentacao.futura
    else
      v_pontos := v_pontos + 10; -- apresentacao.feita
    end if;
  end if;

  if _origem = 'indicacao' then
    v_pontos := v_pontos + 10; -- indicacao
  end if;

  v_dias := v_hoje - (_status_desde at time zone 'America/Sao_Paulo')::date;
  if v_dias <= 3 then
    v_pontos := v_pontos + 5; -- parado.ate3
  elsif v_dias between 8 and 14 then
    v_pontos := v_pontos + (-10); -- parado.de8a14
  elsif v_dias > 14 then
    v_pontos := v_pontos + (-20); -- parado.mais14
  end if;

  return least(100, greatest(0, v_pontos));
end;
$$;

create or replace function public.faixa_temperatura_lead(_pontos integer)
returns text
language sql
immutable
set search_path = public
as $$
  select case
    when _pontos is null then null
    when _pontos >= 70 -- faixas.quente
      then 'quente'
    when _pontos >= 40 -- faixas.morna
      then 'morna'
    else 'fria'
  end
$$;

-- Regras puras, sem dado: a rotina usa; a tela tem a mesma conta em TS.
revoke all on function public.temperatura_lead_comercial(text, text, timestamptz, timestamptz, timestamptz, timestamptz) from public, anon;
revoke all on function public.faixa_temperatura_lead(integer) from public, anon;
grant execute on function public.temperatura_lead_comercial(text, text, timestamptz, timestamptz, timestamptz, timestamptz) to authenticated;
grant execute on function public.faixa_temperatura_lead(integer) to authenticated;
