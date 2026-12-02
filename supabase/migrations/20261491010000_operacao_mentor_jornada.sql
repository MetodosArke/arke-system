set lock_timeout = '5s';

-- Operação do mentor, etapa 1 (especificação de 01/12/2026,
-- docs/superpowers/specs/2026-12-01-operacao-do-mentor-design.md).
--
-- O mentor abre o dia e a fila diz o que fazer com cada aluno do Método; o
-- aluno sabe qual é o próximo marco, prepara a consulta três dias antes e
-- responde o check-in da semana em menos de um minuto.
--
--  1. `cadencia_do_nivel()`: o Integrado e o Elite num lugar só (espelho em
--     src/lib/cadenciaMetodo.ts).
--  2. As tabelas novas: `consultas_metodo` (a agenda da jornada),
--     `preconsultas_metodo` (o protocolo D-3), `checkins_semanais` e
--     `score_metodo_semanal`. Todas do aluno, do mentor e da equipe do Método;
--     a academia não lê nenhuma (o check-in e a pré-consulta têm saúde, e o
--     score é do acompanhamento da ArkeFit). Escrita só pelas funções.
--  3. A agenda nasce na entrada do Método; cada consulta prevista vira o
--     chamado "Marcar a consulta"; marcar e registrar pelo mentor; a consulta
--     feita agenda a próxima.
--  4. A pré-consulta e o check-in semanal do aluno, por RPC.
--  5. O chat: a mensagem do aluno sem resposta vira chamado com o prazo do
--     nível (pelo gatilho de horas de expediente), e a resposta fecha.
--  6. A revisão do plano quando o ciclo do nível vence sem versão nova.
--  7. O score (0 a 100, contra as metas do próprio aluno; espelho em
--     src/lib/scoreMetodo.ts) e os chamados de queda e de check-in faltando.
--  8. As leituras da fila (`get_fila_mentor` com a origem, a consulta e o
--     score), do "Reconheça" e da capacidade em alunos equivalentes.
--  9. A saída do aluno alcança as tabelas novas.
--
-- Os chamados novos usam tipos que já existem (`outro` e `ajuste_plano`); o
-- que eles são está na origem (`consulta:`, `preconsulta:`, `checkin_alerta:`,
-- `checkin_falta:`, `score_queda:`, `revisao_plano:`, `chat:`), que o
-- semáforo da fila lê (src/lib/semaforoMentor.ts). Um valor novo de enum não
-- pode ser usado na mesma transação em que nasce. Nenhum usa `barreira` nem
-- `inercia`: o aviso automático de retenção marca e fecha esses tipos.
--
-- Ordem: esta migration antes do deploy do app e da função
-- `aviso-preconsulta`; as rotinas (20261492010000) depois da função.

-- ── 1. A cadência do nível ──────────────────────────────────────────────────
create or replace function public.cadencia_do_nivel(_plano text)
returns table (
  chat_horas numeric,
  ajuste_semanas_min integer,
  ajuste_semanas_max integer,
  consulta_dias_min integer,
  consulta_dias_max integer,
  capacidade_min integer,
  capacidade_max integer,
  peso_equivalente numeric
)
language sql
immutable
set search_path = public
as $$
  select c.chat_horas, c.ajuste_min, c.ajuste_max, c.consulta_min, c.consulta_max, c.cap_min, c.cap_max, c.peso
    from (values
      ('integrado', 24::numeric, 4, 6, 60, 90, 80, 120, 1::numeric),
      ('elite',      4::numeric, 2, 2, 30, 45, 25,  40, 3::numeric)
    ) as c(plano, chat_horas, ajuste_min, ajuste_max, consulta_min, consulta_max, cap_min, cap_max, peso)
   where c.plano = _plano;
$$;

comment on function public.cadencia_do_nivel(text) is
  'A cadência do Método por nível (Integrado e Elite): prazo do chat em horas de expediente, ajuste do plano em semanas, consulta depois dos 90 dias em dias, capacidade por mentor e o peso em alunos equivalentes. Espelho em src/lib/cadenciaMetodo.ts.';

revoke execute on function public.cadencia_do_nivel(text) from public, anon;
grant execute on function public.cadencia_do_nivel(text) to authenticated, service_role;

-- O nível do aluno, na conta do plano (o nível gravado fora do Método é só intenção).
create or replace function public.plano_metodo_do_aluno(_aluno_id uuid)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select public.plano_do_aluno(a.metodo_arke_status, a.nivel_atacado) from public.alunos a where a.id = _aluno_id;
$$;

revoke execute on function public.plano_metodo_do_aluno(uuid) from public, anon, authenticated;
grant execute on function public.plano_metodo_do_aluno(uuid) to service_role;

-- O domingo da semana de uma data (a semana vai de domingo a sábado, como a Pontuação ARKE).
create or replace function public.domingo_da_semana(_dia date)
returns date
language sql
immutable
set search_path = public
as $$ select _dia - extract(dow from _dia)::integer $$;

revoke execute on function public.domingo_da_semana(date) from public, anon;
grant execute on function public.domingo_da_semana(date) to authenticated, service_role;

-- ── 2. O dia do check-in semanal ────────────────────────────────────────────
alter table public.alunos
  add column if not exists dia_checkin_semanal smallint not null default 0
  constraint alunos_dia_checkin_semanal check (dia_checkin_semanal between 0 and 6);

comment on column public.alunos.dia_checkin_semanal is
  'Dia da semana em que o app pede o check-in semanal do Método (0 = domingo). O aluno escolhe por definir_dia_checkin_semanal().';

-- ── 3. As tabelas ───────────────────────────────────────────────────────────
create table public.consultas_metodo (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  aluno_id uuid not null references public.alunos(id) on delete cascade,
  tipo text not null
    constraint consultas_metodo_tipo check (tipo in ('primeira', 'revisao_30', 'revisao_60', 'transformacao_90', 'periodica')),
  data_prevista date not null,
  marcada_para timestamptz,
  link_chamada text
    constraint consultas_metodo_link check (link_chamada is null or (link_chamada ~ '^https://\S+$' and char_length(link_chamada) <= 500)),
  status text not null default 'prevista'
    constraint consultas_metodo_status check (status in ('prevista', 'marcada', 'remarcada', 'feita', 'faltou', 'cancelada')),
  resumo text constraint consultas_metodo_resumo check (resumo is null or char_length(resumo) <= 4000),
  proximo_passo text constraint consultas_metodo_proximo check (proximo_passo is null or char_length(proximo_passo) <= 1000),
  registrada_por uuid references auth.users(id) on delete set null,
  registrada_em timestamptz,
  aviso_d3_em timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint consultas_metodo_marcada check (status not in ('marcada', 'remarcada') or marcada_para is not null)
);

comment on table public.consultas_metodo is
  'A agenda da jornada do Método (20261491010000): a 1ª consulta, as revisões de 30 e 60 dias, a transformação de 90 e as periódicas. O vídeo é por fora (o link fica aqui). Do aluno, do mentor e da equipe do Método; a academia não lê. Grava só por funções.';

-- Uma consulta em aberto por aluno: a próxima só nasce quando esta fecha.
create unique index consultas_metodo_uma_aberta on public.consultas_metodo (aluno_id)
  where status in ('prevista', 'marcada', 'remarcada');
create index idx_consultas_metodo_org on public.consultas_metodo (organization_id);
create index idx_consultas_metodo_aluno on public.consultas_metodo (aluno_id, data_prevista desc);
create index idx_consultas_metodo_registrada_por on public.consultas_metodo (registrada_por);

create table public.preconsultas_metodo (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  aluno_id uuid not null references public.alunos(id) on delete cascade,
  consulta_id uuid not null unique references public.consultas_metodo(id) on delete cascade,
  peso_kg numeric(5,2) constraint preconsultas_metodo_peso check (peso_kg is null or peso_kg between 20 and 400),
  cintura_cm numeric(5,1) constraint preconsultas_metodo_cintura check (cintura_cm is null or cintura_cm between 30 and 300),
  leitura_postural_id uuid references public.leituras_posturais(id) on delete set null,
  como_esta text constraint preconsultas_metodo_como check (como_esta is null or char_length(como_esta) <= 1000),
  conquistas text constraint preconsultas_metodo_conquistas check (conquistas is null or char_length(conquistas) <= 1000),
  dificuldades text constraint preconsultas_metodo_dificuldades check (dificuldades is null or char_length(dificuldades) <= 1000),
  energia smallint constraint preconsultas_metodo_energia check (energia is null or energia between 1 and 5),
  sono smallint constraint preconsultas_metodo_sono check (sono is null or sono between 1 and 5),
  respondida_em timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.preconsultas_metodo is
  'O protocolo pré-consulta (D-3) do Método: o peso e a cintura informados pelo aluno, a leitura postural refeita no celular (opcional) e o questionário curto. Tem saúde (energia, sono): só o aluno, o mentor e a equipe do Método leem. Grava só por responder_preconsulta e gravar_autoleitura_preconsulta.';

create index idx_preconsultas_metodo_org on public.preconsultas_metodo (organization_id);
create index idx_preconsultas_metodo_aluno on public.preconsultas_metodo (aluno_id);
create index idx_preconsultas_metodo_leitura on public.preconsultas_metodo (leitura_postural_id);

create table public.checkins_semanais (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  aluno_id uuid not null references public.alunos(id) on delete cascade,
  semana date not null constraint checkins_semanais_semana check (extract(dow from semana) = 0),
  treinos_feitos smallint not null constraint checkins_semanais_treinos check (treinos_feitos between 0 and 14),
  meta_treinos smallint not null constraint checkins_semanais_meta check (meta_treinos between 1 and 7),
  alimentacao smallint not null constraint checkins_semanais_alimentacao check (alimentacao between 1 and 5),
  hidratacao smallint not null constraint checkins_semanais_hidratacao check (hidratacao between 1 and 5),
  sono smallint not null constraint checkins_semanais_sono check (sono between 1 and 5),
  energia smallint not null constraint checkins_semanais_energia check (energia between 1 and 5),
  humor smallint not null constraint checkins_semanais_humor check (humor between 1 and 5),
  estresse smallint not null constraint checkins_semanais_estresse check (estresse between 1 and 5),
  dor boolean not null default false,
  precisa_ajuda boolean not null default false,
  falta_justificada boolean not null default false,
  comentario text constraint checkins_semanais_comentario check (comentario is null or char_length(comentario) <= 500),
  alerta boolean not null default false,
  respondido_em timestamptz not null default now(),
  unique (aluno_id, semana)
);

comment on table public.checkins_semanais is
  'O check-in semanal do Método (um por semana, de domingo a sábado): treinos contra a meta, hábitos numa escala de 1 a 5 (no estresse, 5 é muito), dor, pedido de ajuda e falta justificada, e uma linha para o mentor. Tem saúde: a academia não lê, a recepção nunca. A presença do dia continua em checkins.';

create index idx_checkins_semanais_org on public.checkins_semanais (organization_id);

create table public.score_metodo_semanal (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  aluno_id uuid not null references public.alunos(id) on delete cascade,
  semana date not null constraint score_metodo_semanal_semana check (extract(dow from semana) = 0),
  score smallint not null constraint score_metodo_semanal_score check (score between 0 and 100),
  constancia numeric(5,2) not null constraint score_metodo_semanal_constancia check (constancia between 0 and 50),
  acompanhamento numeric(5,2) not null constraint score_metodo_semanal_acompanhamento check (acompanhamento between 0 and 30),
  habitos numeric(5,2) not null constraint score_metodo_semanal_habitos check (habitos between 0 and 20),
  versao smallint not null,
  calculado_em timestamptz not null default now(),
  unique (aluno_id, semana)
);

comment on table public.score_metodo_semanal is
  'O score do aluno do Método (0 a 100), uma linha por semana, contra as metas dele: constância (50), acompanhamento (30) e hábitos (20), com a versão dos pesos. Sem comparação com a turma e sem nada corporal. Espelho em src/lib/scoreMetodo.ts.';

create index idx_score_metodo_semanal_org on public.score_metodo_semanal (organization_id);

-- ── 4. As regras: o aluno, o mentor e a equipe do Método ────────────────────
-- Uma regra de leitura por tabela, sem `is_org_staff` nem `atende_saude`: a
-- academia não lê (checkinSemanalSemAcademia.guarda). Sem inclusão, alteração
-- nem exclusão pela API: grava a função, que confere quem chama.
alter table public.consultas_metodo enable row level security;
alter table public.preconsultas_metodo enable row level security;
alter table public.checkins_semanais enable row level security;
alter table public.score_metodo_semanal enable row level security;

create policy "leitura" on public.consultas_metodo for select to authenticated
  using (
    exists (select 1 from public.alunos a where a.id = consultas_metodo.aluno_id and a.user_id = (select auth.uid()))
    or ((select public.equipe_metodo()) and public.aluno_no_metodo(aluno_id))
  );
create policy "leitura" on public.preconsultas_metodo for select to authenticated
  using (
    exists (select 1 from public.alunos a where a.id = preconsultas_metodo.aluno_id and a.user_id = (select auth.uid()))
    or ((select public.equipe_metodo()) and public.aluno_no_metodo(aluno_id))
  );
create policy "leitura" on public.checkins_semanais for select to authenticated
  using (
    exists (select 1 from public.alunos a where a.id = checkins_semanais.aluno_id and a.user_id = (select auth.uid()))
    or ((select public.equipe_metodo()) and public.aluno_no_metodo(aluno_id))
  );
create policy "leitura" on public.score_metodo_semanal for select to authenticated
  using (
    exists (select 1 from public.alunos a where a.id = score_metodo_semanal.aluno_id and a.user_id = (select auth.uid()))
    or ((select public.equipe_metodo()) and public.aluno_no_metodo(aluno_id))
  );

-- Dado de pessoa: as duas etapas da gestão valem aqui também (20261363010000).
create policy "duas etapas" on public.consultas_metodo as restrictive for all to authenticated
  using ((select public.sessao_cumpre_duas_etapas()))
  with check ((select public.sessao_cumpre_duas_etapas()));
create policy "duas etapas" on public.preconsultas_metodo as restrictive for all to authenticated
  using ((select public.sessao_cumpre_duas_etapas()))
  with check ((select public.sessao_cumpre_duas_etapas()));
create policy "duas etapas" on public.checkins_semanais as restrictive for all to authenticated
  using ((select public.sessao_cumpre_duas_etapas()))
  with check ((select public.sessao_cumpre_duas_etapas()));
create policy "duas etapas" on public.score_metodo_semanal as restrictive for all to authenticated
  using ((select public.sessao_cumpre_duas_etapas()))
  with check ((select public.sessao_cumpre_duas_etapas()));

revoke all on public.consultas_metodo, public.preconsultas_metodo, public.checkins_semanais, public.score_metodo_semanal from anon;
revoke insert, update, delete, truncate on public.consultas_metodo, public.preconsultas_metodo, public.checkins_semanais, public.score_metodo_semanal from authenticated;
grant select on public.consultas_metodo, public.preconsultas_metodo, public.checkins_semanais, public.score_metodo_semanal to authenticated;
grant all on public.consultas_metodo, public.preconsultas_metodo, public.checkins_semanais, public.score_metodo_semanal to service_role;

-- ── 5. A agenda ─────────────────────────────────────────────────────────────
-- O nome de cada consulta (espelho de ROTULO_CONSULTA, src/lib/agendaMetodo.ts).
create or replace function public.rotulo_consulta_metodo(_tipo text)
returns text
language sql
immutable
set search_path = public
as $$
  select case _tipo
           when 'primeira' then '1ª consulta (diagnóstico)'
           when 'revisao_30' then 'revisão de 30 dias'
           when 'revisao_60' then 'revisão de 60 dias'
           when 'transformacao_90' then 'transformação de 90 dias'
           else 'consulta periódica'
         end;
$$;

revoke execute on function public.rotulo_consulta_metodo(text) from public, anon;
grant execute on function public.rotulo_consulta_metodo(text) to authenticated, service_role;

-- A próxima consulta depois de uma feita (espelho de proximaConsulta,
-- src/lib/agendaMetodo.ts): as de 30, 60 e 90 dias contadas da 1ª consulta
-- feita; depois dos 90, a periódica pela cadência do nível. Nunca antes de 7
-- dias depois da consulta de hoje, para a revisão atrasada não nascer vencida.
create or replace function public.proxima_consulta_metodo(_tipo_feito text, _feita date, _primeira date, _plano text)
returns table (tipo text, data_prevista date)
language sql
immutable
set search_path = public
as $$
  select case _tipo_feito
           when 'primeira' then 'revisao_30'
           when 'revisao_30' then 'revisao_60'
           when 'revisao_60' then 'transformacao_90'
           else 'periodica'
         end,
         greatest(
           _feita + 7,
           case _tipo_feito
             when 'primeira' then _feita + 30
             when 'revisao_30' then coalesce(_primeira, _feita - 30) + 60
             when 'revisao_60' then coalesce(_primeira, _feita - 60) + 90
             else _feita + coalesce((select c.consulta_dias_min from public.cadencia_do_nivel(_plano) c), 60)
           end
         );
$$;

revoke execute on function public.proxima_consulta_metodo(text, date, date, text) from public, anon;
grant execute on function public.proxima_consulta_metodo(text, date, date, text) to authenticated, service_role;

-- O chamado "Marcar a consulta": a consulta prevista a 7 dias ou menos (a 1ª,
-- na hora). Um chamado por consulta, pela origem; o SLA vem do gatilho.
create or replace function public.abrir_chamado_da_consulta(_consulta_id uuid, _qualquer_data boolean default false)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.tarefas (organization_id, aluno_id, motivo, prioridade, sla_prazo, origem_evento, tipo, dono)
  select c.organization_id, c.aluno_id,
         'Marcar a consulta: ' || public.rotulo_consulta_metodo(c.tipo) || ', prevista para '
           || to_char(c.data_prevista, 'DD/MM') || '. Combine o horário com o aluno e registre o link da chamada.',
         'media', now(), 'consulta:' || c.id::text, 'outro', 'arkefit'
    from public.consultas_metodo c
   where c.id = _consulta_id
     and c.status in ('prevista', 'marcada', 'remarcada')
     and (_qualquer_data or c.data_prevista <= current_date + 7)
     and public.aluno_no_metodo(c.aluno_id)
  on conflict (organization_id, origem_evento) do nothing;
end;
$$;

revoke execute on function public.abrir_chamado_da_consulta(uuid, boolean) from public, anon, authenticated;
grant execute on function public.abrir_chamado_da_consulta(uuid, boolean) to service_role;

create or replace function public.chamado_ao_prever_consulta()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.abrir_chamado_da_consulta(new.id);
  return null;
end;
$$;

revoke execute on function public.chamado_ao_prever_consulta() from public, anon, authenticated;

create trigger trg_chamado_ao_prever_consulta
  after insert on public.consultas_metodo
  for each row execute function public.chamado_ao_prever_consulta();

-- Na entrada do Método, a 1ª consulta prevista para 2 dias depois (espelho de
-- dataDaPrimeiraConsulta). Na saída, a consulta em aberto é cancelada (os
-- chamados da ArkeFit já se encerram em `passar_bastao_do_metodo`).
create or replace function public.agenda_na_passagem_do_metodo()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.metodo_arke_status = 'ativo' and (tg_op = 'INSERT' or old.metodo_arke_status is distinct from 'ativo') then
    insert into public.consultas_metodo (organization_id, aluno_id, tipo, data_prevista)
    values (new.organization_id, new.id, 'primeira', current_date + 2)
    on conflict (aluno_id) where status in ('prevista', 'marcada', 'remarcada') do nothing;
  elsif tg_op = 'UPDATE' and old.metodo_arke_status = 'ativo' and new.metodo_arke_status <> 'ativo' then
    update public.consultas_metodo
       set status = 'cancelada', updated_at = now()
     where aluno_id = new.id and status in ('prevista', 'marcada', 'remarcada');
  end if;
  return null;
end;
$$;

revoke execute on function public.agenda_na_passagem_do_metodo() from public, anon, authenticated;

create trigger trg_metodo_agenda_consultas
  after insert or update of metodo_arke_status on public.alunos
  for each row execute function public.agenda_na_passagem_do_metodo();

-- O mentor marca (ou remarca) a consulta: a data, a hora e o link da chamada.
-- O chamado passa a aguardar a consulta, com o prazo de registrar até o dia
-- seguinte.
create or replace function public.marcar_consulta_metodo(_consulta_id uuid, _quando timestamptz, _link text default null)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_c public.consultas_metodo%rowtype;
  v_link text := nullif(btrim(coalesce(_link, '')), '');
begin
  if not public.equipe_metodo() then
    raise exception 'Apenas a equipe do Método marca a consulta.' using errcode = '42501';
  end if;
  select * into v_c from public.consultas_metodo where id = _consulta_id for update;
  if v_c.id is null or not public.aluno_no_metodo(v_c.aluno_id) then
    raise exception 'Consulta não encontrada para um aluno do Método.' using errcode = '42501';
  end if;
  if v_c.status not in ('prevista', 'marcada', 'remarcada') then
    raise exception 'Esta consulta já foi registrada.' using errcode = 'P0001';
  end if;
  if _quando is null or _quando <= now() then
    raise exception 'Escolha uma data e hora futuras para a consulta.' using errcode = 'P0001';
  end if;
  if v_link is not null and (v_link !~ '^https://\S+$' or char_length(v_link) > 500) then
    raise exception 'O link da chamada precisa começar com https://.' using errcode = 'P0001';
  end if;

  update public.consultas_metodo
     set status = case when status = 'prevista' then 'marcada' else 'remarcada' end,
         marcada_para = _quando,
         link_chamada = v_link,
         -- A data nova pede o aviso D-3 de novo.
         aviso_d3_em = case when marcada_para::date is distinct from _quando::date then null else aviso_d3_em end,
         updated_at = now()
   where id = _consulta_id;

  perform public.abrir_chamado_da_consulta(_consulta_id, true);
  update public.tarefas
     set status = 'aguardando',
         data_agendada = _quando,
         sla_prazo = _quando + interval '1 day',
         responsavel_id = auth.uid(),
         motivo = 'Consulta marcada: ' || public.rotulo_consulta_metodo(v_c.tipo) || ' em '
                  || to_char(_quando, 'DD/MM "às" HH24"h"MI') || '. Registre o resumo depois da chamada.'
   where origem_evento = 'consulta:' || _consulta_id::text
     and organization_id = v_c.organization_id
     and status in ('aberta', 'em_andamento', 'aguardando');
end;
$$;

revoke execute on function public.marcar_consulta_metodo(uuid, timestamptz, text) from public, anon;
grant execute on function public.marcar_consulta_metodo(uuid, timestamptz, text) to authenticated;

-- O registro: feita (com o resumo) ou faltou. Fecha o chamado e agenda a
-- próxima: a feita, pela jornada; a falta, a mesma consulta em 2 dias.
create or replace function public.registrar_consulta_metodo(
  _consulta_id uuid,
  _desfecho text,
  _resumo text default null,
  _proximo_passo text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_c public.consultas_metodo%rowtype;
  v_resumo text := nullif(btrim(coalesce(_resumo, '')), '');
  v_passo text := nullif(btrim(coalesce(_proximo_passo, '')), '');
  v_dia date;
  v_primeira date;
  v_prox record;
  v_nova uuid;
begin
  if not public.equipe_metodo() then
    raise exception 'Apenas a equipe do Método registra a consulta.' using errcode = '42501';
  end if;
  if _desfecho not in ('feita', 'faltou') then
    raise exception 'O desfecho da consulta é feita ou faltou.' using errcode = 'P0001';
  end if;
  select * into v_c from public.consultas_metodo where id = _consulta_id for update;
  if v_c.id is null or not public.aluno_no_metodo(v_c.aluno_id) then
    raise exception 'Consulta não encontrada para um aluno do Método.' using errcode = '42501';
  end if;
  if v_c.status not in ('prevista', 'marcada', 'remarcada') then
    raise exception 'Esta consulta já foi registrada.' using errcode = 'P0001';
  end if;
  if _desfecho = 'feita' and v_resumo is null then
    raise exception 'Escreva o resumo da consulta: é o que fica no histórico do aluno.' using errcode = 'P0001';
  end if;
  if char_length(coalesce(v_resumo, '')) > 4000 or char_length(coalesce(v_passo, '')) > 1000 then
    raise exception 'O resumo vai até 4.000 caracteres e o próximo passo até 1.000.' using errcode = 'P0001';
  end if;

  v_dia := least(coalesce(v_c.marcada_para::date, current_date), current_date);
  update public.consultas_metodo
     set status = _desfecho, resumo = v_resumo, proximo_passo = v_passo,
         registrada_por = auth.uid(), registrada_em = now(), updated_at = now()
   where id = _consulta_id;

  update public.tarefas
     set status = 'concluida',
         acao = 'Consulta do Método registrada',
         desfecho_acao = case _desfecho
           when 'feita' then 'Consulta feita (' || public.rotulo_consulta_metodo(v_c.tipo) || '). ' || left(v_resumo, 500)
           else 'O aluno faltou à consulta (' || public.rotulo_consulta_metodo(v_c.tipo) || '); a mesma consulta ficou prevista para daqui a 2 dias.'
         end,
         responsavel_id = auth.uid()
   where origem_evento in ('consulta:' || _consulta_id::text, 'preconsulta:' || _consulta_id::text)
     and organization_id = v_c.organization_id
     and status in ('aberta', 'em_andamento', 'aguardando');

  if _desfecho = 'feita' then
    select least(coalesce(c.marcada_para::date, c.registrada_em::date), c.registrada_em::date) into v_primeira
      from public.consultas_metodo c
     where c.aluno_id = v_c.aluno_id and c.tipo = 'primeira' and c.status = 'feita'
     order by c.registrada_em
     limit 1;
    select * into v_prox
      from public.proxima_consulta_metodo(v_c.tipo, v_dia, v_primeira, public.plano_metodo_do_aluno(v_c.aluno_id));
    insert into public.consultas_metodo (organization_id, aluno_id, tipo, data_prevista)
    values (v_c.organization_id, v_c.aluno_id, v_prox.tipo, v_prox.data_prevista)
    on conflict (aluno_id) where status in ('prevista', 'marcada', 'remarcada') do nothing
    returning id into v_nova;
  else
    insert into public.consultas_metodo (organization_id, aluno_id, tipo, data_prevista)
    values (v_c.organization_id, v_c.aluno_id, v_c.tipo, current_date + 2)
    on conflict (aluno_id) where status in ('prevista', 'marcada', 'remarcada') do nothing
    returning id into v_nova;
  end if;
  return v_nova;
end;
$$;

revoke execute on function public.registrar_consulta_metodo(uuid, text, text, text) from public, anon;
grant execute on function public.registrar_consulta_metodo(uuid, text, text, text) to authenticated;

-- A pré-consulta está preenchida quando o questionário tem a pergunta do plano, a energia e o sono.
create or replace function public.preconsulta_preenchida(_consulta_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.preconsultas_metodo p
     where p.consulta_id = _consulta_id
       and p.como_esta is not null and p.energia is not null and p.sono is not null
  );
$$;

revoke execute on function public.preconsulta_preenchida(uuid) from public, anon, authenticated;
grant execute on function public.preconsulta_preenchida(uuid) to service_role;

-- ── 6. A pré-consulta do aluno ──────────────────────────────────────────────
-- A consulta marcada que já começou a contar (até 3 dias antes, e até a hora
-- dela). Só o próprio aluno, e nunca em perfil simulado.
create or replace function public.consulta_aberta_do_aluno(_consulta_id uuid)
returns public.consultas_metodo
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_c public.consultas_metodo%rowtype;
begin
  select c.* into v_c
    from public.consultas_metodo c
    join public.alunos a on a.id = c.aluno_id
   where c.id = _consulta_id and a.user_id = auth.uid();
  if v_c.id is null then
    raise exception 'Só o próprio aluno prepara a consulta.' using errcode = '42501';
  end if;
  if public.sessao_simulada() then
    raise exception 'Em perfil simulado, a pré-consulta fica para o próprio aluno.' using errcode = '42501';
  end if;
  if v_c.status not in ('marcada', 'remarcada') or v_c.marcada_para < now()
     or v_c.marcada_para::date > current_date + 3 then
    raise exception 'A pré-consulta abre 3 dias antes da consulta marcada.' using errcode = 'P0001';
  end if;
  return v_c;
end;
$$;

revoke execute on function public.consulta_aberta_do_aluno(uuid) from public, anon, authenticated;
grant execute on function public.consulta_aberta_do_aluno(uuid) to service_role;

create or replace function public.responder_preconsulta(
  _consulta_id uuid,
  _peso_kg numeric default null,
  _cintura_cm numeric default null,
  _como_esta text default null,
  _conquistas text default null,
  _dificuldades text default null,
  _energia integer default null,
  _sono integer default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_c public.consultas_metodo%rowtype;
  v_id uuid;
begin
  v_c := public.consulta_aberta_do_aluno(_consulta_id);
  if (_energia is not null and _energia not between 1 and 5) or (_sono is not null and _sono not between 1 and 5) then
    raise exception 'Energia e sono vão de 1 a 5.' using errcode = 'P0001';
  end if;
  if (_peso_kg is not null and _peso_kg not between 20 and 400) or (_cintura_cm is not null and _cintura_cm not between 30 and 300) then
    raise exception 'Confira o peso (20 a 400 kg) e a cintura (30 a 300 cm).' using errcode = 'P0001';
  end if;

  insert into public.preconsultas_metodo
    (organization_id, aluno_id, consulta_id, peso_kg, cintura_cm, como_esta, conquistas, dificuldades, energia, sono)
  values
    (v_c.organization_id, v_c.aluno_id, v_c.id, _peso_kg, _cintura_cm,
     left(nullif(btrim(coalesce(_como_esta, '')), ''), 1000),
     left(nullif(btrim(coalesce(_conquistas, '')), ''), 1000),
     left(nullif(btrim(coalesce(_dificuldades, '')), ''), 1000),
     _energia, _sono)
  on conflict (consulta_id) do update
     set peso_kg = excluded.peso_kg,
         cintura_cm = excluded.cintura_cm,
         como_esta = excluded.como_esta,
         conquistas = excluded.conquistas,
         dificuldades = excluded.dificuldades,
         energia = excluded.energia,
         sono = excluded.sono,
         updated_at = now()
  returning id into v_id;

  -- Preenchida, o chamado do D-1 fecha sozinho.
  if public.preconsulta_preenchida(v_c.id) then
    update public.tarefas
       set status = 'concluida', acao = 'Pré-consulta preenchida pelo aluno',
           desfecho_acao = 'O aluno preencheu a pré-consulta.'
     where origem_evento = 'preconsulta:' || v_c.id::text
       and organization_id = v_c.organization_id
       and status in ('aberta', 'em_andamento', 'aguardando');
  end if;

  perform public.gravar_score_do_aluno(v_c.aluno_id, current_date);
  return v_id;
end;
$$;

revoke execute on function public.responder_preconsulta(uuid, numeric, numeric, text, text, text, integer, integer) from public, anon;
grant execute on function public.responder_preconsulta(uuid, numeric, numeric, text, text, text, integer, integer) to authenticated;

-- A leitura postural refeita no celular do aluno: só os pontos, as medidas,
-- os achados e a silhueta (a foto nunca sai do aparelho), em
-- `leituras_posturais`, com o aluno como autor. O consentimento é o de
-- saúde, como na leitura feita pela equipe; o menor segue a trava do gatilho
-- (`carimbar_leitura_postural`).
create or replace function public.gravar_autoleitura_preconsulta(
  _consulta_id uuid,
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
  v_c public.consultas_metodo%rowtype;
  v_id uuid;
begin
  v_c := public.consulta_aberta_do_aluno(_consulta_id);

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
    (v_c.organization_id, v_c.aluno_id, auth.uid(), _versao_regra, _medidas, _achados, '[]'::jsonb, _pontos, _silhueta, false,
     'Autoleitura do aluno na pré-consulta.')
  returning id into v_id;

  insert into public.preconsultas_metodo (organization_id, aluno_id, consulta_id, leitura_postural_id)
  values (v_c.organization_id, v_c.aluno_id, v_c.id, v_id)
  on conflict (consulta_id) do update set leitura_postural_id = excluded.leitura_postural_id, updated_at = now();
  return v_id;
end;
$$;

revoke execute on function public.gravar_autoleitura_preconsulta(uuid, text, jsonb, jsonb, jsonb, jsonb) from public, anon;
grant execute on function public.gravar_autoleitura_preconsulta(uuid, text, jsonb, jsonb, jsonb, jsonb) to authenticated;

-- ── 7. O check-in semanal ───────────────────────────────────────────────────
-- O alerta (espelho de alertaDoCheckin, src/lib/checkinSemanal.ts): dor,
-- pedido de ajuda, ou sono ruim (1 ou 2) nesta semana e na anterior.
create or replace function public.alerta_do_checkin_semanal(_dor boolean, _precisa_ajuda boolean, _sono integer, _sono_anterior integer)
returns boolean
language sql
immutable
set search_path = public
as $$
  select coalesce(_dor, false) or coalesce(_precisa_ajuda, false)
         or (coalesce(_sono, 5) <= 2 and coalesce(_sono_anterior, 5) <= 2);
$$;

revoke execute on function public.alerta_do_checkin_semanal(boolean, boolean, integer, integer) from public, anon;
grant execute on function public.alerta_do_checkin_semanal(boolean, boolean, integer, integer) to authenticated, service_role;

create or replace function public.responder_checkin_semanal(
  _aluno_id uuid,
  _treinos_feitos integer,
  _alimentacao integer,
  _hidratacao integer,
  _sono integer,
  _energia integer,
  _humor integer,
  _estresse integer,
  _dor boolean default false,
  _precisa_ajuda boolean default false,
  _falta_justificada boolean default false,
  _comentario text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_a public.alunos%rowtype;
  v_semana date := public.domingo_da_semana(current_date);
  v_sono_anterior integer;
  v_alerta boolean;
  v_id uuid;
begin
  select * into v_a from public.alunos where id = _aluno_id;
  if v_a.id is null or v_a.user_id is distinct from auth.uid() then
    raise exception 'Só o próprio aluno responde o check-in semanal.' using errcode = '42501';
  end if;
  if public.sessao_simulada() then
    raise exception 'Em perfil simulado, o check-in fica para o próprio aluno.' using errcode = '42501';
  end if;
  if v_a.metodo_arke_status <> 'ativo' then
    raise exception 'O check-in semanal é do Método ARKE.' using errcode = 'P0001';
  end if;
  if _treinos_feitos is null or _treinos_feitos not between 0 and 14
     or least(_alimentacao, _hidratacao, _sono, _energia, _humor, _estresse) < 1
     or greatest(_alimentacao, _hidratacao, _sono, _energia, _humor, _estresse) > 5
     or num_nulls(_alimentacao, _hidratacao, _sono, _energia, _humor, _estresse) > 0 then
    raise exception 'Responda todas as perguntas do check-in (cada escala vai de 1 a 5).' using errcode = 'P0001';
  end if;

  select c.sono into v_sono_anterior from public.checkins_semanais c
   where c.aluno_id = _aluno_id and c.semana = v_semana - 7;
  v_alerta := public.alerta_do_checkin_semanal(_dor, _precisa_ajuda, _sono, v_sono_anterior);

  insert into public.checkins_semanais
    (organization_id, aluno_id, semana, treinos_feitos, meta_treinos, alimentacao, hidratacao, sono, energia, humor, estresse,
     dor, precisa_ajuda, falta_justificada, comentario, alerta)
  values
    (v_a.organization_id, _aluno_id, v_semana, _treinos_feitos, least(greatest(coalesce(v_a.meta_semanal_dias, 3), 1), 7),
     _alimentacao, _hidratacao, _sono, _energia, _humor, _estresse,
     coalesce(_dor, false), coalesce(_precisa_ajuda, false), coalesce(_falta_justificada, false),
     left(nullif(btrim(coalesce(_comentario, '')), ''), 500), v_alerta)
  on conflict (aluno_id, semana) do nothing
  returning id into v_id;
  if v_id is null then
    raise exception 'Você já respondeu o check-in desta semana.' using errcode = 'P0001';
  end if;

  -- O alerta abre o chamado amarelo. O motivo não diz o que o aluno respondeu:
  -- fica no check-in, que só o mentor e a equipe do Método leem.
  if v_alerta then
    insert into public.tarefas (organization_id, aluno_id, motivo, prioridade, sla_prazo, origem_evento, tipo, dono)
    values (v_a.organization_id, _aluno_id,
            'Check-in semanal com sinal de alerta: leia o check-in na ficha (aba Evolução) e responda pelo chat.',
            'media', now(), 'checkin_alerta:' || v_id::text, 'outro', 'arkefit')
    on conflict (organization_id, origem_evento) do nothing;
  end if;

  perform public.gravar_score_do_aluno(_aluno_id, current_date);
  return v_id;
end;
$$;

revoke execute on function public.responder_checkin_semanal(uuid, integer, integer, integer, integer, integer, integer, integer, boolean, boolean, boolean, text) from public, anon;
grant execute on function public.responder_checkin_semanal(uuid, integer, integer, integer, integer, integer, integer, integer, boolean, boolean, boolean, text) to authenticated;

create or replace function public.definir_dia_checkin_semanal(_aluno_id uuid, _dia integer)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_linhas integer;
begin
  if _dia is null or _dia not between 0 and 6 then
    raise exception 'Escolha um dia da semana.' using errcode = 'P0001';
  end if;
  update public.alunos set dia_checkin_semanal = _dia
   where id = _aluno_id and user_id = auth.uid();
  get diagnostics v_linhas = row_count;
  if v_linhas = 0 then
    raise exception 'Só o próprio aluno escolhe o dia do check-in.' using errcode = '42501';
  end if;
end;
$$;

revoke execute on function public.definir_dia_checkin_semanal(uuid, integer) from public, anon;
grant execute on function public.definir_dia_checkin_semanal(uuid, integer) to authenticated;

-- ── 8. O score ──────────────────────────────────────────────────────────────
-- O espelho de calcularScore (src/lib/scoreMetodo.ts, versão 1; os pesos e os
-- casos são conferidos por operacaoMentor.espelhos.test.ts):
--   * as semanas contadas: as 4 fechadas (domingo a sábado) antes da semana
--     da data, que começam no dia da entrada no Método ou depois. Sem nenhuma,
--     não há score;
--   * constância (50): média de min(dias de treino ÷ meta, 1); a semana com
--     dor, pedido de ajuda ou falta justificada no check-in sai da conta (não
--     tira ponto); todas fora, vale cheia;
--   * acompanhamento (30): (check-ins + pré-consultas preenchidas) ÷ (semanas
--     + pré-consultas devidas); o check-in da semana corrente soma só quando
--     existe (não pune a semana em andamento);
--   * hábitos (20): a média das metades que têm meta, água (média diária de
--     min(água ÷ meta, 1)) e dieta (dias com a dieta marcada); sem meta
--     nenhuma, vale cheia.
create or replace function public.calcular_score_metodo(_aluno_id uuid, _ref date)
returns table (score integer, constancia numeric, acompanhamento numeric, habitos numeric, versao integer)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_a public.alunos%rowtype;
  v_entrada date;
  v_atual date := public.domingo_da_semana(_ref);
  v_meta integer;
  v_semanas date[];
  v_ini date;
  v_c numeric;
  v_ac numeric;
  v_h numeric;
  v_itens integer;
  v_feitos integer;
  v_partes numeric[] := '{}';
  v_dias integer;
  v_agua numeric;
  v_dieta numeric;
begin
  select * into v_a from public.alunos where id = _aluno_id;
  if v_a.id is null then
    return;
  end if;
  v_entrada := coalesce((v_a.metodo_arke_ativado_em at time zone 'America/Sao_Paulo')::date, v_a.created_at::date);
  v_meta := greatest(coalesce(v_a.meta_semanal_dias, 3), 1);

  select array_agg(s.inicio order by s.inicio) into v_semanas
    from (select v_atual - 7 * n as inicio from generate_series(1, 4) n) s
   where s.inicio >= v_entrada;
  if v_semanas is null then
    return;
  end if;
  v_ini := v_semanas[1];

  -- Constância.
  with dias as (
    select r.data as dia from public.registro_treino r
     where r.aluno_id = _aluno_id and r.concluido and r.data >= v_ini and r.data < v_atual
    union
    select p.dia from public.presencas p
     where p.aluno_id = _aluno_id and p.dia >= v_ini and p.dia < v_atual
  ),
  por_semana as (
    select s.inicio,
           (select count(*) from dias d where d.dia >= s.inicio and d.dia < s.inicio + 7) as treinos,
           exists (select 1 from public.checkins_semanais k
                    where k.aluno_id = _aluno_id and k.semana = s.inicio
                      and (k.dor or k.precisa_ajuda or k.falta_justificada)) as fora
      from unnest(v_semanas) as s(inicio)
  )
  select coalesce(avg(least(ps.treinos::numeric / v_meta, 1)) filter (where not ps.fora), 1)
    into v_c
    from por_semana ps;

  -- Acompanhamento.
  select count(*) into v_feitos from public.checkins_semanais k
   where k.aluno_id = _aluno_id and k.semana = any (v_semanas);
  v_itens := cardinality(v_semanas);
  if exists (select 1 from public.checkins_semanais k where k.aluno_id = _aluno_id and k.semana = v_atual) then
    v_itens := v_itens + 1;
    v_feitos := v_feitos + 1;
  end if;
  select v_itens + count(*), v_feitos + count(*) filter (where public.preconsulta_preenchida(c.id))
    into v_itens, v_feitos
    from public.consultas_metodo c
   where c.aluno_id = _aluno_id
     and c.status in ('marcada', 'remarcada', 'feita', 'faltou')
     and c.marcada_para is not null
     and (c.marcada_para at time zone 'America/Sao_Paulo')::date >= v_ini
     and (c.marcada_para at time zone 'America/Sao_Paulo')::date <= _ref;
  v_ac := case when v_itens = 0 then 1 else v_feitos::numeric / v_itens end;

  -- Hábitos, nos dias das semanas contadas.
  v_dias := 7 * cardinality(v_semanas);
  if coalesce(v_a.meta_agua_ml, 0) > 0 then
    select coalesce(sum(least(h.agua_ml::numeric / v_a.meta_agua_ml, 1)), 0) / v_dias into v_agua
      from public.registro_habito h
     where h.aluno_id = _aluno_id and h.data >= v_ini and h.data < v_atual;
    v_partes := v_partes || v_agua;
  end if;
  if exists (select 1 from public.dietas d where d.aluno_id = _aluno_id and d.status = 'ativo') then
    select count(*)::numeric / v_dias into v_dieta
      from public.registro_habito h
     where h.aluno_id = _aluno_id and h.data >= v_ini and h.data < v_atual
       and (cardinality(h.refeicoes_concluidas) > 0
            or (jsonb_typeof(h.itens_consumidos) = 'object' and h.itens_consumidos <> '{}'::jsonb)
            or (jsonb_typeof(h.itens_consumidos) = 'array' and jsonb_array_length(h.itens_consumidos) > 0));
    v_partes := v_partes || v_dieta;
  end if;
  v_h := case when cardinality(v_partes) = 0 then 1
              else (select avg(p) from unnest(v_partes) p) end;

  return query select round(50 * v_c + 30 * v_ac + 20 * v_h)::integer,
                      round(50 * v_c, 2), round(30 * v_ac, 2), round(20 * v_h, 2), 1;
end;
$$;

revoke execute on function public.calcular_score_metodo(uuid, date) from public, anon, authenticated;
grant execute on function public.calcular_score_metodo(uuid, date) to service_role;

-- Grava (ou refaz) o score da semana da data. Sem semana contada, nada.
create or replace function public.gravar_score_do_aluno(_aluno_id uuid, _ref date)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_s record;
begin
  select * into v_s from public.calcular_score_metodo(_aluno_id, _ref);
  if v_s.score is null then
    return null;
  end if;
  insert into public.score_metodo_semanal (organization_id, aluno_id, semana, score, constancia, acompanhamento, habitos, versao)
  select a.organization_id, a.id, public.domingo_da_semana(_ref), v_s.score, v_s.constancia, v_s.acompanhamento, v_s.habitos, v_s.versao
    from public.alunos a where a.id = _aluno_id
  on conflict (aluno_id, semana) do update
     set score = excluded.score, constancia = excluded.constancia, acompanhamento = excluded.acompanhamento,
         habitos = excluded.habitos, versao = excluded.versao, calculado_em = now();
  return v_s.score;
end;
$$;

revoke execute on function public.gravar_score_do_aluno(uuid, date) from public, anon, authenticated;
grant execute on function public.gravar_score_do_aluno(uuid, date) to service_role;

-- O painel do score: o histórico e a semana corrente (os treinos contra a
-- meta, o check-in e o dia dele), para o aluno e para o mentor.
create or replace function public.painel_score_metodo(_aluno_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_a public.alunos%rowtype;
  v_atual date := public.domingo_da_semana(current_date);
begin
  select * into v_a from public.alunos where id = _aluno_id;
  if v_a.id is null
     or not (v_a.user_id = auth.uid() or (public.equipe_metodo() and public.aluno_no_metodo(_aluno_id))) then
    raise exception 'Sem acesso a este score.' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'historico', coalesce((
      select jsonb_agg(jsonb_build_object('semana', s.semana, 'score', s.score, 'constancia', s.constancia,
                                          'acompanhamento', s.acompanhamento, 'habitos', s.habitos) order by s.semana)
        from (select * from public.score_metodo_semanal x where x.aluno_id = _aluno_id order by x.semana desc limit 8) s
    ), '[]'::jsonb),
    'semana', jsonb_build_object(
      'inicio', v_atual,
      'treinos', (select count(*) from (
                    select r.data from public.registro_treino r where r.aluno_id = _aluno_id and r.concluido and r.data >= v_atual
                    union
                    select p.dia from public.presencas p where p.aluno_id = _aluno_id and p.dia >= v_atual) d),
      'meta', greatest(coalesce(v_a.meta_semanal_dias, 3), 1),
      'checkin', exists (select 1 from public.checkins_semanais k where k.aluno_id = _aluno_id and k.semana = v_atual),
      'dia_checkin', v_a.dia_checkin_semanal
    )
  );
end;
$$;

revoke execute on function public.painel_score_metodo(uuid) from public, anon;
grant execute on function public.painel_score_metodo(uuid) to authenticated;

-- ── 9. O chat com o prazo do nível ──────────────────────────────────────────
-- A mensagem do aluno do Método sem chamado de chat aberto abre um; a
-- resposta do mentor fecha os do aluno. O prazo é o do nível, pelo gatilho de
-- horas de expediente abaixo.
create or replace function public.chamado_do_chat_do_mentor()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.remetente_tipo = 'aluno' then
    if public.aluno_no_metodo(new.aluno_id) and not exists (
      select 1 from public.tarefas t
       where t.aluno_id = new.aluno_id and t.dono = 'arkefit'
         and t.origem_evento like 'chat:%' and t.status in ('aberta', 'em_andamento', 'aguardando')
    ) then
      insert into public.tarefas (organization_id, aluno_id, motivo, prioridade, sla_prazo, origem_evento, tipo, dono)
      values (new.organization_id, new.aluno_id, 'Mensagem do aluno esperando resposta no chat do mentor.',
              'media', now(), 'chat:' || new.aluno_id::text || ':' || new.id::text, 'outro', 'arkefit')
      on conflict (organization_id, origem_evento) do nothing;
    end if;
  else
    update public.tarefas
       set status = 'concluida', acao = 'Resposta no chat do mentor', desfecho_acao = 'Respondido pelo chat.',
           responsavel_id = new.remetente_id
     where aluno_id = new.aluno_id and dono = 'arkefit'
       and origem_evento like 'chat:%' and status in ('aberta', 'em_andamento', 'aguardando');
  end if;
  return null;
end;
$$;

revoke execute on function public.chamado_do_chat_do_mentor() from public, anon, authenticated;

create trigger trg_chamado_do_chat_do_mentor
  after insert on public.mensagens_mentor
  for each row execute function public.chamado_do_chat_do_mentor();

-- O gatilho do SLA (20261230010000), agora com o prazo do chat pelo nível. O
-- nome `trg_ultimo_sla_util_mentor` continua: ele tem de ser o último dos
-- `before insert` de `tarefas` (ordemGatilhosTarefas.guarda).
create or replace function public.aplicar_sla_util_mentor()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_horas numeric;
  v_chat numeric;
begin
  if new.dono = 'arkefit' then
    v_horas := public.sla_mentor_horas(new.prioridade);
    if new.origem_evento like 'chat:%' and new.aluno_id is not null then
      select c.chat_horas into v_chat
        from public.alunos a
        cross join lateral public.cadencia_do_nivel(public.plano_do_aluno(a.metodo_arke_status, a.nivel_atacado)) c
       where a.id = new.aluno_id;
      v_horas := coalesce(v_chat, v_horas);
    end if;
    new.sla_prazo := public.prazo_util(coalesce(new.created_at, now()), v_horas);
  end if;
  return new;
end;
$$;

revoke execute on function public.aplicar_sla_util_mentor() from public, anon, authenticated;

-- ── 10. A revisão do plano ──────────────────────────────────────────────────
-- O ciclo do nível (o fim da janela: 6 semanas no Integrado, 2 no Elite)
-- venceu sem versão nova do treino ou da dieta: nasce o chamado, um por
-- versão. A versão nova fecha o chamado.
create or replace function public.abrir_chamados_revisao_plano()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_n integer := 0;
  v_m integer;
begin
  with alvo as (
    select a.id, a.organization_id, c.ajuste_semanas_max as semanas,
           public.plano_do_aluno(a.metodo_arke_status, a.nivel_atacado) as plano,
           (select max(t.created_at)::date from public.treinos t where t.aluno_id = a.id) as treino,
           (select max(d.created_at)::date from public.dietas d where d.aluno_id = a.id) as dieta
      from public.alunos a
      cross join lateral public.cadencia_do_nivel(public.plano_do_aluno(a.metodo_arke_status, a.nivel_atacado)) c
     where a.metodo_arke_status = 'ativo' and a.anonimizado_em is null
  ),
  itens as (
    select id, organization_id, semanas, plano, 'treino' as modulo, treino as ultima from alvo where treino is not null
    union all
    select id, organization_id, semanas, plano, 'dieta', dieta from alvo where dieta is not null
  ),
  novos as (
    insert into public.tarefas (organization_id, aluno_id, motivo, prioridade, sla_prazo, origem_evento, tipo, dono)
    select i.organization_id, i.id,
           'Revisão do plano: ' || case i.modulo when 'treino' then 'o treino' else 'a dieta' end
             || ' está sem versão nova desde ' || to_char(i.ultima, 'DD/MM') || ' (no '
             || case i.plano when 'elite' then 'Elite, a cada 2 semanas' else 'Integrado, a cada 4 a 6 semanas' end || ').',
           'media', now(), 'revisao_plano:' || i.modulo || ':' || i.id::text || ':' || i.ultima::text, 'ajuste_plano', 'arkefit'
      from itens i
     where i.ultima <= current_date - 7 * i.semanas
    on conflict (organization_id, origem_evento) do nothing
    returning 1
  )
  select count(*) into v_m from novos;
  v_n := v_n + v_m;
  return v_n;
end;
$$;

revoke execute on function public.abrir_chamados_revisao_plano() from public, anon, authenticated;
grant execute on function public.abrir_chamados_revisao_plano() to service_role;

create or replace function public.fechar_revisao_do_plano()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.aluno_id is null then
    return null;
  end if;
  update public.tarefas
     set status = 'concluida', acao = 'Versão nova publicada',
         desfecho_acao = case tg_table_name when 'treinos' then 'Treino novo publicado.' else 'Dieta nova publicada.' end
   where aluno_id = new.aluno_id and dono = 'arkefit'
     and origem_evento like 'revisao_plano:' || case tg_table_name when 'treinos' then 'treino' else 'dieta' end || ':%'
     and status in ('aberta', 'em_andamento', 'aguardando');
  return null;
end;
$$;

revoke execute on function public.fechar_revisao_do_plano() from public, anon, authenticated;

create trigger trg_fechar_revisao_do_plano
  after insert on public.treinos
  for each row execute function public.fechar_revisao_do_plano();
create trigger trg_fechar_revisao_do_plano
  after insert on public.dietas
  for each row execute function public.fechar_revisao_do_plano();

-- ── 11. As rotinas (agendadas em 20261492010000) ────────────────────────────
-- Faltando 1 dia para a consulta marcada, sem a pré-consulta preenchida: o
-- chamado amarelo.
create or replace function public.abrir_chamados_preconsulta_d1()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_n integer;
begin
  with novos as (
    insert into public.tarefas (organization_id, aluno_id, motivo, prioridade, sla_prazo, origem_evento, tipo, dono)
    select c.organization_id, c.aluno_id,
           'Pré-consulta pendente: a ' || public.rotulo_consulta_metodo(c.tipo) || ' é amanhã e o aluno ainda não preparou. Lembre pelo chat.',
           'media', now(), 'preconsulta:' || c.id::text, 'outro', 'arkefit'
      from public.consultas_metodo c
     where c.status in ('marcada', 'remarcada')
       and (c.marcada_para at time zone 'America/Sao_Paulo')::date = current_date + 1
       and public.aluno_no_metodo(c.aluno_id)
       and not public.preconsulta_preenchida(c.id)
    on conflict (organization_id, origem_evento) do nothing
    returning 1
  )
  select count(*) into v_n from novos;
  return v_n;
end;
$$;

revoke execute on function public.abrir_chamados_preconsulta_d1() from public, anon, authenticated;
grant execute on function public.abrir_chamados_preconsulta_d1() to service_role;

create or replace function public.abrir_chamados_da_agenda()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_c record;
  v_n integer := 0;
begin
  for v_c in
    select c.id from public.consultas_metodo c
     where c.status = 'prevista' and c.data_prevista <= current_date + 7
       and not exists (select 1 from public.tarefas t
                        where t.organization_id = c.organization_id and t.origem_evento = 'consulta:' || c.id::text)
  loop
    perform public.abrir_chamado_da_consulta(v_c.id);
    v_n := v_n + 1;
  end loop;
  return v_n;
end;
$$;

revoke execute on function public.abrir_chamados_da_agenda() from public, anon, authenticated;
grant execute on function public.abrir_chamados_da_agenda() to service_role;

-- A semana: o score de cada aluno do Método, a queda de 15 pontos ou mais em
-- 2 semanas (vermelho) e o check-in faltando nas 2 semanas fechadas (amarelo).
create or replace function public.gravar_scores_da_semana(_ref date default current_date)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_a record;
  v_atual date := public.domingo_da_semana(_ref);
  v_score integer;
  v_antes integer;
  v_n integer := 0;
begin
  for v_a in
    select a.id, a.organization_id,
           coalesce((a.metodo_arke_ativado_em at time zone 'America/Sao_Paulo')::date, a.created_at::date) as entrada
      from public.alunos a
     where a.metodo_arke_status = 'ativo' and a.anonimizado_em is null
  loop
    v_score := public.gravar_score_do_aluno(v_a.id, _ref);
    if v_score is not null then
      v_n := v_n + 1;
      select s.score into v_antes from public.score_metodo_semanal s
       where s.aluno_id = v_a.id and s.semana = v_atual - 14;
      if v_antes is not null and v_antes - v_score >= 15 then
        insert into public.tarefas (organization_id, aluno_id, motivo, prioridade, sla_prazo, origem_evento, tipo, dono)
        values (v_a.organization_id, v_a.id,
                'Score em queda: de ' || v_antes || ' para ' || v_score || ' em 2 semanas. Risco de evasão: fale com o aluno.',
                'alta', now(), 'score_queda:' || v_a.id::text || ':' || v_atual::text, 'outro', 'arkefit')
        on conflict (organization_id, origem_evento) do nothing;
      end if;
    end if;
    if v_atual - 14 >= v_a.entrada
       and not exists (select 1 from public.checkins_semanais k
                        where k.aluno_id = v_a.id and k.semana in (v_atual - 7, v_atual - 14)) then
      insert into public.tarefas (organization_id, aluno_id, motivo, prioridade, sla_prazo, origem_evento, tipo, dono)
      values (v_a.organization_id, v_a.id,
              'Check-in semanal faltando há 2 semanas. Pergunte pelo chat como está sendo seguir o plano.',
              'media', now(), 'checkin_falta:' || v_a.id::text || ':' || v_atual::text, 'outro', 'arkefit')
      on conflict (organization_id, origem_evento) do nothing;
    end if;
  end loop;
  return v_n;
end;
$$;

revoke execute on function public.gravar_scores_da_semana(date) from public, anon, authenticated;
grant execute on function public.gravar_scores_da_semana(date) to service_role;

-- O que o cron chama. Sem bloco de exceção: se algo falha, o cron marca a
-- falha e o alerta de rotinas vê; o registro só sai quando tudo rodou.
create or replace function public.rodar_operacao_mentor_diaria()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.abrir_chamados_da_agenda();
  perform public.abrir_chamados_preconsulta_d1();
  perform public.abrir_chamados_revisao_plano();
  perform public.registrar_execucao_agendada('arke-operacao-mentor-diaria', true);
end;
$$;

revoke all on function public.rodar_operacao_mentor_diaria() from public, anon, authenticated;

create or replace function public.rodar_operacao_mentor_semanal()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.gravar_scores_da_semana(current_date);
  perform public.registrar_execucao_agendada('arke-operacao-mentor-semanal', true);
end;
$$;

revoke all on function public.rodar_operacao_mentor_semanal() from public, anon, authenticated;

-- O aviso D-3 (edge function `aviso-preconsulta`): a consulta marcada que
-- começa em até 3 dias e ainda não teve o aviso. A academia fictícia (a
-- demonstração) fica de fora: não há pessoa do outro lado.
create or replace function public.alunos_para_aviso_preconsulta()
returns table (consulta_id uuid, aluno_id uuid, user_id uuid, email text, nome text, tipo text, marcada_para timestamptz)
language sql
stable
security definer
set search_path = public
as $$
  select c.id, a.id, a.user_id, u.email::text, coalesce(pf.full_name, ''), c.tipo, c.marcada_para
    from public.consultas_metodo c
    join public.alunos a on a.id = c.aluno_id
    join public.organizations o on o.id = c.organization_id
    left join auth.users u on u.id = a.user_id
    left join public.profiles pf on pf.user_id = a.user_id
   where c.status in ('marcada', 'remarcada')
     and c.aviso_d3_em is null
     and c.marcada_para > now()
     and (c.marcada_para at time zone 'America/Sao_Paulo')::date <= current_date + 3
     and a.metodo_arke_status = 'ativo'
     and a.anonimizado_em is null
     and not coalesce(o.ficticia, false)
   order by c.id;
$$;

revoke execute on function public.alunos_para_aviso_preconsulta() from public, anon, authenticated;
grant execute on function public.alunos_para_aviso_preconsulta() to service_role;

-- A reserva antes do envio: duas rodadas ao mesmo tempo não mandam duas vezes.
create or replace function public.reservar_aviso_preconsulta(_consulta_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_linhas integer;
begin
  update public.consultas_metodo set aviso_d3_em = now()
   where id = _consulta_id and aviso_d3_em is null;
  get diagnostics v_linhas = row_count;
  return v_linhas > 0;
end;
$$;

revoke execute on function public.reservar_aviso_preconsulta(uuid) from public, anon, authenticated;
grant execute on function public.reservar_aviso_preconsulta(uuid) to service_role;

-- ── 12. As leituras da Visão Master ─────────────────────────────────────────
-- A fila (20261423010000) com a origem (o semáforo), a data agendada, a
-- consulta do chamado e o score com o de 2 semanas antes (a tendência).
drop function if exists public.get_fila_mentor(integer);
create or replace function public.get_fila_mentor(_limite integer default 200)
 returns table(tarefa_id uuid, aluno_id uuid, aluno_nome text, organizacao_id uuid, organizacao_nome text, tipo tarefa_tipo, motivo text,
               prioridade tarefa_prioridade, status tarefa_status, sla_prazo timestamp with time zone, atrasada boolean, fase fase_jornada,
               dias_inativo integer, constancia numeric, nivel text, nao_lidas bigint, total_fila bigint, total_atrasadas bigint,
               origem_evento text, data_agendada timestamp with time zone, consulta jsonb, score integer, score_anterior integer)
 language plpgsql
 stable security definer
 set search_path to 'public'
as $function$
declare
  v_socio boolean;
begin
  if not public.acesso_arkefit('mentoria') then
    raise exception 'Apenas a equipe da ArkeFit acessa a fila do Mentor.' using errcode = '42501';
  end if;
  v_socio := public.acesso_arkefit('socio');

  return query
  with fila as (
    select t.id, t.aluno_id, t.organization_id, t.tipo, t.motivo, t.prioridade, t.status, t.sla_prazo,
           t.origem_evento, t.data_agendada,
           (t.sla_prazo is not null and t.sla_prazo < now()) as atrasada,
           count(*) over () as total_fila,
           count(*) filter (where t.sla_prazo is not null and t.sla_prazo < now()) over () as total_atrasadas
      from public.tarefas t
     where t.dono = 'arkefit'
       and t.status in ('aberta', 'em_andamento', 'aguardando')
       and t.aluno_id is not null
       and (v_socio or exists (select 1 from public.alunos am where am.id = t.aluno_id and am.metodo_arke_status = 'ativo'))
     -- Vencida primeiro, depois prioridade, depois o prazo mais apertado: é a
     -- ordem em que a célula deve pegar, não a ordem de chegada. O semáforo é
     -- a cor e o filtro; a ordem não muda.
     order by (t.sla_prazo is not null and t.sla_prazo < now()) desc, t.prioridade desc, t.sla_prazo nulls last
     limit greatest(1, least(coalesce(_limite, 200), 1000))
  )
  select f.id,
         a.id,
         coalesce(p.full_name, 'Aluno'),
         o.id,
         o.nome,
         f.tipo,
         f.motivo,
         f.prioridade,
         f.status,
         f.sla_prazo,
         f.atrasada,
         a.fase_jornada,
         public.aluno_dias_inativo(a.id),
         public.aluno_constancia(a.id, 4),
         a.nivel_atacado::text,
         (select count(*) from public.mensagens_mentor m
           where m.aluno_id = a.id and m.remetente_tipo = 'aluno' and not m.lida),
         f.total_fila,
         f.total_atrasadas,
         f.origem_evento,
         f.data_agendada,
         (select jsonb_build_object('id', c.id, 'tipo', c.tipo, 'status', c.status, 'data_prevista', c.data_prevista,
                                    'marcada_para', c.marcada_para, 'link_chamada', c.link_chamada,
                                    'preconsulta_preenchida', public.preconsulta_preenchida(c.id))
            from public.consultas_metodo c
           where f.origem_evento ~ '^(pre)?consulta:'
             and c.id::text = split_part(f.origem_evento, ':', 2)),
         s.score::integer,
         (select s2.score::integer from public.score_metodo_semanal s2
           where s2.aluno_id = a.id and s2.semana = s.semana - 14)
    from fila f
    join public.alunos a on a.id = f.aluno_id
    join public.organizations o on o.id = f.organization_id
    left join public.profiles p on p.user_id = a.user_id
    left join lateral (select x.score, x.semana from public.score_metodo_semanal x
                        where x.aluno_id = a.id order by x.semana desc limit 1) s on true
   order by f.atrasada desc, f.prioridade desc, f.sla_prazo nulls last;
end;
$function$;

revoke execute on function public.get_fila_mentor(integer) from public, anon;
grant execute on function public.get_fila_mentor(integer) to authenticated;

-- "Reconheça": o aluno do Método com score de 80 ou mais nas 3 últimas
-- semanas seguidas (a mais recente, desta semana ou da anterior). Não é
-- chamado: é a lista do topo da fila. Em ordem de nome, sem ranking.
create or replace function public.get_reconheca_mentor()
returns table (aluno_id uuid, aluno_nome text, organizacao_id uuid, organizacao_nome text, telefone text, score integer, mentor_id uuid)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_atual date := public.domingo_da_semana(current_date);
begin
  if not public.acesso_arkefit('mentoria') then
    raise exception 'Apenas a equipe da ArkeFit acessa a fila do Mentor.' using errcode = '42501';
  end if;
  return query
  select a.id, coalesce(p.full_name, 'Aluno'), o.id, o.nome, p.phone, s0.score::integer, a.mentor_id
    from public.alunos a
    join public.organizations o on o.id = a.organization_id
    left join public.profiles p on p.user_id = a.user_id
    join lateral (select x.semana, x.score from public.score_metodo_semanal x
                   where x.aluno_id = a.id order by x.semana desc limit 1) s0 on true
   where a.metodo_arke_status = 'ativo' and a.anonimizado_em is null
     and s0.semana >= v_atual - 7
     and s0.score >= 80
     and (select count(*) from public.score_metodo_semanal y
           where y.aluno_id = a.id and y.semana in (s0.semana - 7, s0.semana - 14) and y.score >= 80) = 2
   order by 2;
end;
$$;

revoke execute on function public.get_reconheca_mentor() from public, anon;
grant execute on function public.get_reconheca_mentor() to authenticated;

-- A capacidade em alunos equivalentes (um Elite pesa como três Integrados,
-- pela referência da cadência) e o teto de cada mentor (120, o máximo do
-- Integrado; 40 Elite dão o mesmo). O aluno sem mentor vem numa linha só.
create or replace function public.get_capacidade_mentores()
returns table (mentor_id uuid, mentor_nome text, integrados bigint, elites bigint, equivalentes numeric, teto numeric)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.acesso_arkefit('socio') then
    raise exception 'Apenas o Sócio vê a capacidade da célula.' using errcode = '42501';
  end if;
  return query
  with base as (
    select a.mentor_id as mid,
           public.plano_do_aluno(a.metodo_arke_status, a.nivel_atacado) as plano
      from public.alunos a
     where a.metodo_arke_status = 'ativo' and a.anonimizado_em is null
  )
  select b.mid,
         case when b.mid is null then 'Sem mentor' else coalesce(p.full_name, 'Mentor') end,
         count(*) filter (where b.plano = 'integrado'),
         count(*) filter (where b.plano = 'elite'),
         coalesce(sum(c.peso_equivalente), 0),
         (select c2.capacidade_max * c2.peso_equivalente from public.cadencia_do_nivel('integrado') c2)
    from base b
    left join lateral public.cadencia_do_nivel(b.plano) c on true
    left join public.profiles p on p.user_id = b.mid
   group by b.mid, p.full_name
   order by 5 desc;
end;
$$;

revoke execute on function public.get_capacidade_mentores() from public, anon;
grant execute on function public.get_capacidade_mentores() to authenticated;

-- ── 13. A saída do aluno alcança as tabelas novas ───────────────────────────
-- A função de 20261477010000, com o acompanhamento do Método (a agenda, a
-- pré-consulta, o check-in semanal e o score) saindo junto da saúde.
create or replace function public.anonimizar_dados_do_aluno(_aluno_id uuid, _ator uuid)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  a public.alunos%rowtype;
  v_org_nome text;
  v_cpf text;
  v_outros boolean;
  v_avatar text;
  v_imagens text[];
begin
  select * into a from public.alunos where id = _aluno_id for update;
  if a.id is null then
    raise exception 'Aluno não encontrado.' using errcode = 'P0002';
  end if;
  if a.anonimizado_em is not null then
    raise exception 'Este aluno já foi anonimizado.' using errcode = 'P0001';
  end if;

  select o.nome into v_org_nome from public.organizations o where o.id = a.organization_id;
  select p.cpf, p.avatar_url into v_cpf, v_avatar from public.profiles p where p.user_id = a.user_id;
  v_outros := public.pessoa_tem_outro_vinculo(_aluno_id);

  -- 1. A marca primeiro: o gatilho tira a digital e o rosto dos equipamentos
  --    e limpa o número da catraca. Depois, o que identifica na ficha.
  update public.alunos
     set anonimizado_em = now(),
         objetivo = null,
         observacoes = null,
         data_nascimento = null,
         altura_cm = null,
         peso_kg = null,
         situacao_academia_motivo = null
   where id = _aluno_id;

  -- 2. Autorizações: revogadas. A revogação da IA apaga o que a IA gerou; o
  --    termo da digital fica como prova.
  update public.aluno_consentimento_ia
     set revogado_em = now(), revogado_por = _ator
   where aluno_id = _aluno_id and revogado_em is null;
  update public.aluno_consentimento_biometrico
     set revogado_em = now(), revogado_por = _ator
   where aluno_id = _aluno_id and revogado_em is null;
  -- As fotos da avaliação postural (20261470010000): a autorização fica como prova.
  update public.aluno_consentimento_fotos_postural
     set revogado_em = now(), revogado_por = _ator
   where aluno_id = _aluno_id and revogado_em is null;

  -- 3. Saúde e acompanhamento: o conteúdo sai. Da anamnese fica só a prova
  --    do consentimento (quando e qual versão).
  update public.anamnese_acolhimento
     set rotina_diaria = null, objetivo_principal = null, experiencias_exercicio = null,
         dores_lesoes = null, medicamentos = null, tempo_disponivel = null, estilo_treino = null,
         alimentos_gosta = null, alimentos_nao_gosta = null, alimentacao_rotina = null,
         expectativas = null, qualidade_sono = null, nivel_estresse = null,
         frequencia_semanal_desejada = null
   where aluno_id = _aluno_id;
  delete from public.aluno_parq where aluno_id = _aluno_id;
  -- O acompanhamento do Método (20261491010000): a pré-consulta antes da
  -- leitura postural a que ela aponta, e a agenda depois da pré-consulta.
  delete from public.preconsultas_metodo where aluno_id = _aluno_id;
  delete from public.checkins_semanais where aluno_id = _aluno_id;
  delete from public.score_metodo_semanal where aluno_id = _aluno_id;
  delete from public.consultas_metodo where aluno_id = _aluno_id;
  -- A Leitura Postural (20261470010000), antes da avaliação a que ela aponta.
  delete from public.leituras_posturais where aluno_id = _aluno_id;
  -- O Mapa ARKE (20261472010000): as respostas e as conversas saem; a ficha
  -- fica sem o lead, sem o navegador e sem o caminho; a indicação perde o vínculo.
  delete from public.mapa_check_rota where mapa_id in (select m.id from public.mapas m where m.aluno_id = _aluno_id);
  delete from public.mapa_respostas where mapa_id in (select m.id from public.mapas m where m.aluno_id = _aluno_id);
  update public.mapas
     set lead_id = null, aceite_user_agent = null, caminho = null, primeira_conquista = null, faixa_idade = null
   where aluno_id = _aluno_id;
  update public.leads
     set indicado_por_aluno_id = null, relacao = null
   where indicado_por_aluno_id = _aluno_id;
  delete from public.avaliacoes_fisicas where aluno_id = _aluno_id;
  delete from public.aluno_objetivos where aluno_id = _aluno_id;
  delete from public.aluno_observacoes where aluno_id = _aluno_id;
  delete from public.aluno_valores where aluno_id = _aluno_id;
  delete from public.aluno_rotina_semanal where aluno_id = _aluno_id;
  delete from public.aluno_fase_historico where aluno_id = _aluno_id;
  -- A progressão suspensa por dor (20261452010000).
  delete from public.aluno_progressao_bloqueada where aluno_id = _aluno_id;
  delete from public.checkins where aluno_id = _aluno_id;
  delete from public.compromisso_semanal where aluno_id = _aluno_id;
  delete from public.metricas_customizadas where aluno_id = _aluno_id;
  delete from public.sentinela_anamnese where aluno_id = _aluno_id;
  -- A sugestão ao mentor perde o texto e fica: ela mede o trabalho do mentor,
  -- que é outra pessoa (a mesma regra da revogação, migration 20261231).
  update public.sentinela_sugestoes
     set sugestao = '[removido a pedido do aluno]'
   where aluno_id = _aluno_id and sugestao <> '[removido a pedido do aluno]';
  -- A nota da pesquisa de satisfação fica no NPS, sem o comentário (20261450010000).
  update public.pesquisa_satisfacao
     set comentario = null
   where aluno_id = _aluno_id and comentario is not null;
  delete from public.fotos_rosto_pendentes where aluno_id = _aluno_id;
  delete from public.registro_treino where aluno_id = _aluno_id;
  delete from public.registro_habito where aluno_id = _aluno_id;
  delete from public.treino_calendario where aluno_id = _aluno_id;
  delete from public.treinos where aluno_id = _aluno_id;
  delete from public.dieta_adesao where aluno_id = _aluno_id;
  delete from public.dietas where aluno_id = _aluno_id;
  delete from public.agendamentos where aluno_id = _aluno_id;
  delete from public.desafio_progresso where aluno_id = _aluno_id;
  delete from public.desafio_participantes where aluno_id = _aluno_id;
  delete from public.competicao_participantes where aluno_id = _aluno_id;

  -- A Ronda Diária (20261469010000): o item do dia sai; o contato fica como
  -- registro do trabalho da equipe, sem o texto, como a sugestão ao mentor.
  delete from public.ronda_itens where aluno_id = _aluno_id;
  update public.ronda_contatos
     set comentario = '[removido a pedido do aluno]',
         objecao = case when objecao is not null then '[removido a pedido do aluno]' end
   where aluno_id = _aluno_id and comentario <> '[removido a pedido do aluno]';

  -- A Ronda da ArkeFit (20261477010000): o item do aluno do Método direto sai;
  -- o contato fica como registro do trabalho da equipe, sem o texto.
  delete from public.ronda_arkefit_itens where aluno_id = _aluno_id;
  update public.contatos_comerciais
     set comentario = '[removido a pedido do aluno]',
         objecao = case when objecao is not null then '[removido a pedido do aluno]' end
   where aluno_id = _aluno_id and comentario <> '[removido a pedido do aluno]';

  -- 4. As conversas, dos dois lados.
  delete from public.mensagens_treino where aluno_id = _aluno_id;
  delete from public.mensagens_dieta where aluno_id = _aluno_id;
  delete from public.mensagens_mentor where aluno_id = _aluno_id;

  -- 5. O que identifica em registro que fica.
  update public.aluno_assinaturas_contrato
     set nome_digitado = 'Aluno anonimizado', user_agent = null
   where aluno_id = _aluno_id;
  update public.acessos_catraca_logs
     set cpf_consultado = null
   where aluno_id = _aluno_id and cpf_consultado is not null;
  if v_cpf is not null and length(regexp_replace(v_cpf, '\D', '', 'g')) = 11 then
    update public.importacoes_alunos_linhas
       set dados = jsonb_build_object('anonimizado', true), mensagem = null
     where organization_id = a.organization_id
       and (user_id_criado = a.user_id
            or regexp_replace(coalesce(dados ->> 'cpf', ''), '\D', '', 'g') = regexp_replace(v_cpf, '\D', '', 'g'));
  else
    update public.importacoes_alunos_linhas
       set dados = jsonb_build_object('anonimizado', true), mensagem = null
     where organization_id = a.organization_id and user_id_criado = a.user_id;
  end if;

  -- 6. O feed desta academia. As fotos ficam num bucket público: a edge
  --    function apaga os arquivos pela lista devolvida.
  select coalesce(array_agg(fp.image_url) filter (where fp.image_url is not null), '{}')
    into v_imagens
    from public.feed_posts fp
   where fp.user_id = a.user_id and fp.organization_id = a.organization_id;
  delete from public.feed_comments where user_id = a.user_id and organization_id = a.organization_id;
  delete from public.feed_likes where user_id = a.user_id and organization_id = a.organization_id;
  delete from public.feed_posts where user_id = a.user_id and organization_id = a.organization_id;

  -- 7. O vínculo desta academia. Com o vínculo inativo, a equipe daqui deixa
  --    de enxergar o perfil da pessoa (regra de leitura de `profiles`).
  update public.organization_members
     set status = 'inactive'
   where user_id = a.user_id and organization_id = a.organization_id and role = 'aluno';

  -- 8. O perfil é da pessoa. Só é anonimizado quando ela não tem vínculo vivo
  --    em outro lugar; senão, a outra academia perderia o cadastro dela.
  if not v_outros then
    update public.profiles
       set full_name = 'Pessoa anonimizada', cpf = null, phone = null, avatar_url = null,
           cep = null, logradouro = null, endereco_numero = null, complemento = null,
           bairro = null, cidade = null, uf = null, status = 'inactive'
     where user_id = a.user_id;
  end if;

  perform public.registrar_auditoria(
    _ator, 'aluno.anonimizado', 'aluno', _aluno_id, v_org_nome,
    jsonb_build_object('outros_vinculos', v_outros));

  return jsonb_build_object(
    'user_id', a.user_id,
    'organization_id', a.organization_id,
    'outros_vinculos', v_outros,
    'avatar_url', case when v_outros then null else v_avatar end,
    'imagens_feed', to_jsonb(v_imagens));
end;
$$;

revoke execute on function public.anonimizar_dados_do_aluno(uuid, uuid) from public, anon, authenticated;
grant execute on function public.anonimizar_dados_do_aluno(uuid, uuid) to service_role;

-- ── 14. Quem já está no Método ganha a agenda ───────────────────────────────
-- Quem entrou há 30 dias ou menos começa pela 1ª consulta; quem está há mais
-- tempo, pela periódica (90 dias depois da entrada, nunca antes de 7 dias).
insert into public.consultas_metodo (organization_id, aluno_id, tipo, data_prevista)
select a.organization_id, a.id,
       case when coalesce(a.metodo_arke_ativado_em, a.created_at) >= now() - interval '30 days' then 'primeira' else 'periodica' end,
       case when coalesce(a.metodo_arke_ativado_em, a.created_at) >= now() - interval '30 days' then current_date + 2
            else greatest(current_date + 7, (coalesce(a.metodo_arke_ativado_em, a.created_at) at time zone 'America/Sao_Paulo')::date + 90) end
  from public.alunos a
 where a.metodo_arke_status = 'ativo' and a.anonimizado_em is null
on conflict (aluno_id) where status in ('prevista', 'marcada', 'remarcada') do nothing;
