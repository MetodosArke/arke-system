-- O fim da taxa de processamento (15/12/2026). PÓS-DEPLOY: a tela publicada e
-- as funções antigas ainda chamam `arke_taxa_processamento*`; aplicar só depois
-- do deploy das quatro funções de cobrança e da tela.
--
-- O contrato BaaS com o Asaas (cl. 6.1) proíbe a ArkeFit de cobrar do cliente
-- final pelo serviço financeiro. A mensalidade e a avulsa saem só da conta da
-- academia, pelo valor inteiro, e o Método não soma taxa: o repasse negociado
-- é a parte da ArkeFit, e a tarifa do Asaas sai dela. As três chaves já
-- estavam em zero desde 01/12/2026, então nenhum valor muda.
set lock_timeout = '5s';

create or replace function public.repasse_arke(_organization_id uuid, _valor_cobrado numeric, _nivel_atacado text default null)
returns numeric
language sql
stable
security definer
set search_path = public
as $$
  with escolhido as (
    select o.metodo_direto as direto,
           coalesce(pp.repasse_tipo, o.repasse_tipo) as tipo,
           coalesce(pp.repasse_valor, o.repasse_valor) as valor
      from public.organizations o
      left join public.organization_planos_precificacao pp
        on pp.organization_id = o.id
       and _nivel_atacado is not null
       and pp.nivel_atacado::text = _nivel_atacado
       and pp.repasse_valor is not null
     where o.id = _organization_id
  )
  select case
           when e.direto then round(coalesce(_valor_cobrado, 0), 2)
           when e.valor is null then null
           when e.tipo = 'percentual' then round(coalesce(_valor_cobrado, 0) * e.valor / 100, 2)
           else round(e.valor, 2)
         end
    from escolhido e;
$$;

drop function if exists public.arke_taxa_processamento_config();
drop function if exists public.arke_taxa_processamento(numeric);

delete from public.plataforma_config
 where chave in ('taxa_processamento_percentual', 'taxa_processamento_fixa', 'taxa_processamento_minima');

alter policy "leitura" on public.plataforma_config
  using (
    (select public.acesso_arkefit('socio'))
    or (chave in ('taxa_implantacao_referencia') and (select public.acesso_arkefit('financeiro')))
    or (chave in ('agente_comercial_ativo', 'agente_comercial_ia', 'agente_comercial_outras_origens') and (select public.acesso_arkefit('comercial')))
  );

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
      -- Dinheiro: taxa de implantação em reais.
      ('taxa_implantacao_referencia', 0, 100000, false),
      -- O dia do mês em que a rotina cria o repasse das parceiras (Módulo Parceiro).
      ('dia_repasse_parceira', 1, 28, true)
    ) as f(chave, minimo, maximo, inteiro)
   where f.chave = _chave;
$$;
