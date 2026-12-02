set lock_timeout = '5s';

-- A estimativa da composição corporal por foto, fase B (02/12/2026): o
-- interruptor que mostra a estimativa para a pessoa e a calibração com o erro
-- médio. Especificação 2026-12-02-composicao-corporal-por-foto-design.md, seção 5.
--
--   1. `estimativa_corporal_visivel` em plataforma_config (0 ou 1, com faixa),
--      nascendo desligado: ligar é do responsável, depois da calibração.
--   2. A conferência guarda também o que a tela estimou quando a fita foi
--      lançada (a conta é no aparelho e não fica gravada em outro lugar): é o
--      que permite medir o erro no banco.
--   3. `calibracao_composicao_corporal()`: o erro médio por medida e do %
--      contra a bioimpedância, por versão da regra, sem nome de ninguém.

-- ── 1. O interruptor ────────────────────────────────────────────────────────
-- O texto de 20261487010000, com a chave nova.
create or replace function public.faixa_plataforma_config(_chave text)
returns table (minimo numeric, maximo numeric, inteiro boolean)
language sql
immutable
set search_path = public
as $$
  select f.minimo, f.maximo, f.inteiro
    from (values
      -- Interruptores: 0 desligado, 1 ligado.
      ('agente_comercial_ativo', 0::numeric, 1::numeric, true),
      ('agente_comercial_ia', 0, 1, true),
      ('agente_comercial_outras_origens', 0, 1, true),
      ('agente_implantacao_ativo', 0, 1, true),
      ('assistente_ativo', 0, 1, true),
      ('assistente_ia', 0, 1, true),
      ('asaas_subcontas_baas', 0, 1, true),
      ('exigir_registro_metodo', 0, 1, true),
      ('vigia_ativo', 0, 1, true),
      -- A estimativa da composição corporal aparece para a pessoa (depois da calibração).
      ('estimativa_corporal_visivel', 0, 1, true),
      -- Janela e prazo do aviso de catraca fora do ar (horas de Brasília, minutos).
      ('alerta_catraca_hora_inicio', 0, 23, true),
      ('alerta_catraca_hora_fim', 1, 24, true),
      ('alerta_catraca_minutos', 2, 240, true),
      -- Disco do banco contratado, em MB.
      ('limite_banco_mb', 100, 10000000, true),
      -- Dinheiro: taxa de implantação em reais; taxa do gateway em % e em reais.
      ('taxa_implantacao_referencia', 0, 100000, false),
      ('taxa_processamento_percentual', 0, 15, false),
      ('taxa_processamento_fixa', 0, 10, false),
      ('taxa_processamento_minima', 0, 20, false),
      -- O dia do mês em que a rotina cria o repasse das parceiras (Módulo Parceiro).
      ('dia_repasse_parceira', 1, 28, true)
    ) as f(chave, minimo, maximo, inteiro)
   where f.chave = _chave;
$$;

insert into public.plataforma_config (chave, valor, descricao)
values ('estimativa_corporal_visivel', 0, 'Mostra à pessoa a estimativa da composição corporal por foto (prévia do Mapa, relatório e app). Ligar só depois da calibração (Visão Master → Calibração).')
on conflict (chave) do nothing;

create or replace function public.estimativa_corporal_visivel()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((select valor = 1 from public.plataforma_config where chave = 'estimativa_corporal_visivel'), false);
$$;
revoke execute on function public.estimativa_corporal_visivel() from public, anon;
grant execute on function public.estimativa_corporal_visivel() to authenticated, service_role;

-- ── 2. O que a tela estimou ─────────────────────────────────────────────────
alter table public.conferencias_corporais
  add column estimada_pescoco_cm numeric(5,1),
  add column estimada_cintura_cm numeric(5,1),
  add column estimada_quadril_cm numeric(5,1),
  add column estimada_gordura_pct numeric(4,1);
comment on column public.conferencias_corporais.estimada_cintura_cm is
  'O que a tela estimou quando a fita foi lançada (a conta é no aparelho). Com a fita ao lado, dá o erro da regra.';

-- ── 3. A calibração ─────────────────────────────────────────────────────────
create or replace function public.calibracao_composicao_corporal()
returns table (
  versao_regra text, conferencias integer,
  com_cintura integer, erro_cintura_cm numeric,
  com_quadril integer, erro_quadril_cm numeric,
  com_pescoco integer, erro_pescoco_cm numeric,
  com_bio integer, erro_gordura_pct numeric
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.acesso_arkefit('mentoria') then
    raise exception 'Só a equipe técnica da ArkeFit vê a calibração da estimativa.' using errcode = '42501';
  end if;
  return query
    select c.versao_regra, count(*)::int,
           count(*) filter (where c.cintura_cm is not null and c.estimada_cintura_cm is not null)::int,
           round(avg(abs(c.estimada_cintura_cm - c.cintura_cm)), 1),
           count(*) filter (where c.quadril_cm is not null and c.estimada_quadril_cm is not null)::int,
           round(avg(abs(c.estimada_quadril_cm - c.quadril_cm)), 1),
           count(*) filter (where c.pescoco_cm is not null and c.estimada_pescoco_cm is not null)::int,
           round(avg(abs(c.estimada_pescoco_cm - c.pescoco_cm)), 1),
           count(*) filter (where c.gordura_bio_pct is not null and c.estimada_gordura_pct is not null)::int,
           round(avg(abs(c.estimada_gordura_pct - c.gordura_bio_pct)), 1)
      from public.conferencias_corporais c
     group by c.versao_regra
     order by c.versao_regra desc;
end;
$$;
revoke execute on function public.calibracao_composicao_corporal() from public, anon;
grant execute on function public.calibracao_composicao_corporal() to authenticated;
