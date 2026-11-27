set lock_timeout = '5s';

-- CRM da Visão Master (27/11/2026, docs/superpowers/specs/2026-11-27-crm-visao-master-design.md):
-- o Pipeline com três frentes (academias, pessoa física e profissionais), o
-- responsável, a apresentação agendada e o valor mensal fechado.
--
-- A Letícia fica de fora: acionar_agente_comercial, leads_para_agente_comercial,
-- o agente e o lead-site não mudam. O lead do site é sempre da frente academia
-- (o padrão), e o lead manual de qualquer frente só é acionado por quem clica.

alter table public.leads_comerciais
  add column frente text not null default 'academia',
  add column tipo_negocio text,
  add column registro_profissional text,
  -- Quem da equipe ArkeFit cuida do lead. O manual nasce com quem criou; o do
  -- site entra pelo servidor (sem usuário) e nasce sem responsável.
  add column responsavel_id uuid default auth.uid() references auth.users(id) on delete set null,
  add column apresentacao_em timestamptz,
  -- O valor mensal fechado, para a receita nova dos números (opcional).
  add column valor_mensal numeric(10, 2);

alter table public.leads_comerciais alter column academia drop not null;

alter table public.leads_comerciais
  add constraint leads_comerciais_frente_check check (frente in ('academia', 'pessoa_fisica', 'profissional')),
  add constraint leads_comerciais_academia_na_frente_check check (frente <> 'academia' or academia is not null),
  add constraint leads_comerciais_nome_fora_da_academia_check check (frente = 'academia' or nome is not null),
  add constraint leads_comerciais_tipo_negocio_check
    check (tipo_negocio is null or (frente = 'academia' and tipo_negocio in ('academia', 'box', 'studio', 'outro'))),
  add constraint leads_comerciais_registro_profissional_check
    check (registro_profissional is null or (frente = 'profissional' and char_length(registro_profissional) between 2 and 30)),
  add constraint leads_comerciais_valor_mensal_check check (valor_mensal is null or valor_mensal >= 0),
  -- O que a Letícia lê fica como está: o contato do site e o que ela já
  -- acionou são sempre da frente academia (o e-mail dela usa o nome da academia).
  add constraint leads_comerciais_leticia_na_academia_check
    check ((origem <> 'site' and agente_acionado_em is null) or frente = 'academia');

comment on column public.leads_comerciais.frente is 'academia (B2B), pessoa_fisica (o Método direto, B2C) ou profissional (personal autônomo).';
comment on column public.leads_comerciais.apresentacao_em is 'A apresentação agendada: serve à temperatura e à Ronda da ArkeFit.';

create index leads_comerciais_responsavel_idx on public.leads_comerciais (responsavel_id);
create index leads_comerciais_apresentacao_idx on public.leads_comerciais (apresentacao_em) where apresentacao_em is not null;

-- A tabela tem grant por coluna (o resto fica com o servidor e o gatilho).
grant insert (frente, tipo_negocio, registro_profissional, responsavel_id, apresentacao_em, valor_mensal)
  on public.leads_comerciais to authenticated;
grant update (frente, tipo_negocio, registro_profissional, responsavel_id, apresentacao_em, valor_mensal)
  on public.leads_comerciais to authenticated;

-- Quem pode ser responsável por um lead: o Sócio e quem tem o nível Comercial
-- ativo. Só o id e o nome, para o filtro e o formulário do Pipeline e da Ronda.
create or replace function public.responsaveis_comerciais()
returns table (user_id uuid, nome text)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.acesso_arkefit('comercial') then
    raise exception 'Só a área Comercial da ArkeFit vê os responsáveis.' using errcode = '42501';
  end if;
  return query
    select u.uid, coalesce(nullif(btrim(p.full_name), ''), 'Equipe ArkeFit')
      from (
        select r.user_id as uid from public.user_roles r where r.role = 'superadmin'
        union
        select e.user_id from public.equipe_arkefit e where e.ativo and e.niveis && array['comercial']
      ) u
      left join public.profiles p on p.user_id = u.uid
     order by 2;
end;
$$;

revoke all on function public.responsaveis_comerciais() from public, anon;
grant execute on function public.responsaveis_comerciais() to authenticated;
