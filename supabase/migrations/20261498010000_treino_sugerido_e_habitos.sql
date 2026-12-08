set lock_timeout = '5s';

-- O treino sugerido do aluno novo e os hábitos por pilar (08/12/2026),
-- conteúdo aprovado pelo Jean sem mudança.
--
-- 1. O acervo global ganha os exercícios da lista que ainda não tinha.
-- 2. O gatilho do dono deixa o treino sugerido do aluno do Método nascer sem
--    o CREF, só pela função (service_role) e com o título fixo; ele também não
--    avança a fase da jornada, que segue com o mentor.
-- 3. aluno_habitos: o hábito escolhido em cada prioridade do Mapa e os dias
--    marcados. Só o próprio aluno lê e grava.

-- Mobilidade ainda não era grupo: entra no fim da lista.
insert into public.grupos_musculares (nome, ordem)
select 'Mobilidade', coalesce(max(ordem), 0) + 1 from public.grupos_musculares
where not exists (select 1 from public.grupos_musculares where nome = 'Mobilidade');

insert into public.exercicios_biblioteca
  (organization_id, nome, grupo_muscular, grupos_musculares, origem, series_padrao, repeticoes_padrao, descanso_padrao_seg)
values
  (null, 'Agachamento no banco (sentar e levantar)', 'Pernas', array['Pernas'], 'arke_padrao', 2, '12 a 15', 75),
  (null, 'Agachamento isométrico na parede', 'Pernas', array['Pernas'], 'arke_padrao', 2, '30 s', 60),
  (null, 'Abdução de quadril na máquina', 'Glúteos', array['Glúteos'], 'arke_padrao', 2, '12 a 15', 75),
  (null, 'Abdução de quadril deitado de lado', 'Glúteos', array['Glúteos'], 'arke_padrao', 2, '12 a 15', 60),
  (null, 'Panturrilha sentado', 'Panturrilha', array['Panturrilha'], 'arke_padrao', 2, '12 a 15', 60),
  (null, 'Panturrilha em pé com apoio', 'Panturrilha', array['Panturrilha'], 'arke_padrao', 2, '12 a 15', 60),
  (null, 'Tríceps no banco (pés apoiados)', 'Tríceps', array['Tríceps'], 'arke_padrao', 2, '12 a 15', 75),
  (null, 'Puxada com elástico', 'Costas', array['Costas'], 'arke_padrao', 2, '12 a 15', 75),
  (null, 'Remada com elástico', 'Costas', array['Costas'], 'arke_padrao', 2, '12 a 15', 75),
  (null, 'Prancha com os joelhos apoiados', 'Abdômen', array['Abdômen'], 'arke_padrao', 2, '20 a 30 s', 60),
  (null, 'Bird dog (quatro apoios)', 'Abdômen', array['Abdômen'], 'arke_padrao', 2, '10 cada lado', 60),
  (null, 'Esteira caminhando', 'Cardio', array['Cardio'], 'arke_padrao', 1, '10 a 20 min', 0),
  (null, 'Bicicleta ergométrica', 'Cardio', array['Cardio'], 'arke_padrao', 1, '10 a 20 min', 0),
  (null, 'Elíptico', 'Cardio', array['Cardio'], 'arke_padrao', 1, '10 a 20 min', 0),
  (null, 'Mobilidade de quadril e coluna', 'Mobilidade', array['Mobilidade'], 'arke_padrao', 1, '5 min', 0)
on conflict (organization_id, nome, grupo_muscular) do nothing;

CREATE OR REPLACE FUNCTION public.definir_dono_da_prescricao()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_org uuid;
  v_metodo boolean;
  v_registro text;
  v_tipo_org public.organization_tipo;
begin
  select a.organization_id, a.metodo_arke_status = 'ativo', o.tipo
    into v_org, v_metodo, v_tipo_org
    from public.alunos a
    join public.organizations o on o.id = a.organization_id
   where a.id = new.aluno_id;

  if v_org is null then
    raise exception 'Aluno não encontrado.' using errcode = 'no_data_found';
  end if;
  if new.organization_id is distinct from v_org then
    raise exception 'A prescrição tem de ser da organização do aluno.' using errcode = '22023';
  end if;

  if not v_metodo then
    -- No painel do autônomo, treino é do personal e dieta da nutricionista.
    -- Sem pessoa (rotina automática), segue como antes.
    if v_tipo_org = 'profissional_autonomo'
       and auth.uid() is not null
       and not public.equipe_metodo()
       and not public.papel_prescreve_no_autonomo(v_org, auth.uid(), case when tg_table_name = 'treinos' then 'treino' else 'dieta' end) then
      raise exception using
        errcode = '42501',
        message = case when tg_table_name = 'treinos'
          then 'Neste painel, o treino é prescrito pelo personal.'
          else 'Neste painel, a dieta é prescrita pela nutricionista.'
        end;
    end if;
    new.dono := 'academia';
    new.prescritor_registro := null;
    return new;
  end if;

  -- O treino sugerido do aluno novo (08/12/2026): só a função
  -- publicar-treino-boas-vindas, sem pessoa (service_role), com o título fixo,
  -- publica sem o CREF. Qualquer mudança depois é com o mentor.
  if auth.uid() is null and auth.role() = 'service_role' and tg_table_name = 'treinos'
     and new.publicado_por is null and new.titulo = 'Treino sugerido — Adaptação' then
    new.dono := 'arkefit';
    new.prescritor_registro := null;
    return new;
  end if;

  -- O registro é gravado sempre que existe, mesmo com a exigência desligada:
  -- a prescrição é imutável e deve dizer quem assinou.
  select case when tg_table_name = 'treinos' then nullif(btrim(e.cref), '') else nullif(btrim(e.crn), '') end
    into v_registro
    from public.equipe_arkefit e
   where e.user_id = auth.uid() and e.ativo;

  -- A exigência desligada (`exigir_registro_metodo` = 0) dispensa só o Sócio:
  -- o Mentor contratado prescreve sempre com o registro.
  if auth.uid() is null
     or not public.equipe_metodo()
     or ((public.registro_metodo_exigido() or not public.has_role(auth.uid(), 'superadmin')) and v_registro is null) then
    raise exception using
      errcode = '42501',
      message = case when tg_table_name = 'treinos'
        then 'Este aluno está no Método ARKE: o treino é prescrito pela equipe da ArkeFit, por um profissional com CREF.'
        else 'Este aluno está no Método ARKE: a dieta é prescrita pela equipe da ArkeFit, por um profissional com CRN.'
      end;
  end if;

  new.dono := 'arkefit';
  new.prescritor_registro := v_registro;
  return new;
end;
$function$;

create or replace function public.avancar_fase_apos_publicacao()
 returns trigger
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
begin
  -- O treino sugerido não é o primeiro treino do mentor: a fase fica.
  if new.publicado_por is null and new.titulo = 'Treino sugerido — Adaptação' then
    return new;
  end if;
  update public.alunos a
     set fase_jornada = 'base'
   where a.id = new.aluno_id
     and a.fase_jornada = 'mapa'
     and exists (
       select 1 from public.anamnese_acolhimento an
        where an.aluno_id = a.id and an.concluida_em is not null
     );
  return new;
end;
$function$;

create table public.aluno_habitos (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  aluno_id uuid not null references public.alunos(id) on delete cascade,
  pilar text not null check (pilar in ('sono', 'energia', 'dor', 'mente', 'alimentacao', 'movimento', 'trabalho', 'vinculos')),
  habito smallint not null check (habito in (0, 1)),
  dias date[] not null default '{}',
  criado_em timestamptz not null default now(),
  unique (aluno_id, pilar)
);
create index aluno_habitos_org on public.aluno_habitos (organization_id);
alter table public.aluno_habitos enable row level security;

create policy leitura on public.aluno_habitos for select to authenticated
  using (exists (select 1 from public.alunos a where a.id = aluno_id and a.user_id = (select auth.uid())));
create policy "inclusão" on public.aluno_habitos for insert to authenticated
  with check (exists (select 1 from public.alunos a where a.id = aluno_id and a.user_id = (select auth.uid()) and a.organization_id = aluno_habitos.organization_id));
create policy "alteração" on public.aluno_habitos for update to authenticated
  using (exists (select 1 from public.alunos a where a.id = aluno_id and a.user_id = (select auth.uid())))
  with check (exists (select 1 from public.alunos a where a.id = aluno_id and a.user_id = (select auth.uid()) and a.organization_id = aluno_habitos.organization_id));
create policy "duas etapas" on public.aluno_habitos as restrictive for all to authenticated
  using ((select public.sessao_cumpre_duas_etapas()))
  with check ((select public.sessao_cumpre_duas_etapas()));
-- O hábito muda de dia, não some; sai junto com o aluno.
revoke all on public.aluno_habitos from anon;
revoke delete on public.aluno_habitos from authenticated;
grant select, insert, update on public.aluno_habitos to authenticated;
grant all on public.aluno_habitos to service_role;
