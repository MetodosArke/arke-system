set lock_timeout = '5s';

-- A cobrança avulsa nunca é recebida por fora do provedor (15/12/2026).
-- Achado na prova da publicação, pelo webhook de verdade. A função inteira é a de
-- 20261509020000, com duas linhas mudadas: v_fora e a conta da avulsa.
create or replace function public.razao_lancar(p_tabela text, p_id uuid, p_evento text) returns void
language plpgsql security definer set search_path = public as $$
declare
  c record;
  v_conta text;
  v_fora boolean;
  v_confirmada_antes boolean;
  v_transacao uuid := gen_random_uuid();
  v_competencia date;
  v_liquidado timestamptz;
  v_ficticia boolean;
  v_trial boolean;
  p record;
begin
  if p_tabela not in ('mensalidades', 'cobrancas_avulsas', 'pagamentos', 'cobrancas_b2b') then
    raise exception 'origem do razão desconhecida: %', p_tabela using errcode = 'P0001';
  end if;

  begin
    -- A mesma ação nunca lança duas vezes (webhook repetido, reprocessamento).
    if exists (select 1 from public.razao_lancamentos where origem_tabela = p_tabela and origem_id = p_id and evento = p_evento) then
      return;
    end if;
    -- Depois de desfeita (estorno ou cancelamento), a cobrança não lança mais nada.
    if exists (select 1 from public.razao_lancamentos where origem_tabela = p_tabela and origem_id = p_id and evento in ('estornada', 'cancelada')) then
      return;
    end if;

    if p_tabela = 'mensalidades' then
      select m.organization_id, m.valor, m.taxa_gateway as taxa, m.valor_liquido_academia as liquido, m.valor_repasse_arke as repasse,
             m.asaas_payment_id, m.vencimento, m.data_pagamento, coalesce(a.conta_asaas, 'arkefit') as conta
        into c
        from public.mensalidades m left join public.aluno_matriculas_academia a on a.id = m.matricula_id
       where m.id = p_id;
    elsif p_tabela = 'cobrancas_avulsas' then
      select organization_id, valor, taxa_gateway as taxa, valor_liquido_academia as liquido, valor_repasse_arke as repasse,
             asaas_payment_id, vencimento, data_pagamento, coalesce(conta_asaas, 'arkefit') as conta
        into c from public.cobrancas_avulsas where id = p_id;
    elsif p_tabela = 'pagamentos' then
      select organization_id, valor, taxa_gateway as taxa, valor_liquido_academia as liquido, valor_repasse_arke as repasse,
             asaas_payment_id, vencimento, data_pagamento, 'arkefit'::text as conta
        into c from public.pagamentos where id = p_id;
    else
      select organization_id, valor, taxa_gateway as taxa, 0::numeric as liquido, 0::numeric as repasse,
             asaas_payment_id, vencimento, data_pagamento, 'arkefit'::text as conta
        into c from public.cobrancas_b2b where id = p_id;
    end if;
    if not found then return; end if;

    -- Em homologação (trial) a cobrança é do sandbox: não é dinheiro, e não entra. Na fictícia,
    -- só o lado da academia, para a demonstração ter extrato; a receita da ArkeFit nunca a conta.
    select o.ficticia, o.status = 'trial' into v_ficticia, v_trial from public.organizations o where o.id = c.organization_id;
    if v_trial and not v_ficticia then return; end if;

    -- Por fora do provedor, só a mensalidade recebida na academia. A avulsa sempre passa pelo Asaas,
    -- mas nasce sem o id, que chega segundos depois: olhar só o id a tomava por recebida por fora,
    -- e a receita entrava duas vezes ao pagar.
    v_fora := p_tabela in ('mensalidades', 'pagamentos') and c.asaas_payment_id is null;
    v_confirmada_antes := exists (select 1 from public.razao_lancamentos where origem_tabela = p_tabela and origem_id = p_id and evento = 'confirmada');

    -- taxa_ajuste só quando a confirmada lançou sem taxa.
    if p_evento = 'taxa_ajuste' then
      if not v_confirmada_antes or exists (
        select 1 from public.razao_lancamentos l join public.razao_contas k on k.id = l.conta_id
         where l.origem_tabela = p_tabela and l.origem_id = p_id and l.evento = 'confirmada' and k.tipo = 'taxas_provedor'
      ) then
        return;
      end if;
    end if;

    -- Cada evento entra no mês em que aconteceu: a receita emitida, no vencimento; o dinheiro,
    -- no dia do pagamento; o estorno e o cancelamento, hoje (o cancelamento de cobrança que ainda
    -- vai vencer desfaz a receita no mês dela). Antes tudo ia para o mês do vencimento, e o estorno
    -- de janeiro mudava o dezembro já entregue ao contador.
    -- ponytail: na carga inicial, o estorno e o cancelamento antigos entram no dia da carga.
    v_competencia := case p_evento
      when 'emitida' then coalesce(c.vencimento, current_date)
      when 'cancelada' then case when v_confirmada_antes then current_date else greatest(c.vencimento, current_date) end
      when 'estornada' then current_date
      else coalesce(c.data_pagamento::date, current_date) end;
    v_liquidado := case when p_evento in ('confirmada', 'taxa_ajuste') then coalesce(c.data_pagamento::timestamptz, now()) end;

    -- Confere a soma antes de gravar: a trava adiada roda no commit, fora deste bloco,
    -- e derrubaria a cobrança junto. Aqui o erro vai para razao_falhas.
    if (select coalesce(sum(x.centavos), 0) from public.razao_pernas(p_tabela, p_evento, c.valor, c.taxa, c.liquido, c.repasse, c.conta, v_fora, v_confirmada_antes) x) <> 0 then
      raise exception 'pernas não somam zero' using errcode = 'P0001';
    end if;

    -- Uma linha por conta: o estorno desfaz a emitida e a confirmada juntas, e as duas passam por
    -- a_receber. Sem somar, a segunda batia no unique e o estorno inteiro ia para razao_falhas.
    for p in
      select x.dono, x.tipo, sum(x.centavos)::bigint as centavos
        from public.razao_pernas(p_tabela, p_evento, c.valor, c.taxa, c.liquido, c.repasse, c.conta, v_fora, v_confirmada_antes) x
       where not (coalesce(v_ficticia, false) and x.dono = 'arkefit')
       group by x.dono, x.tipo having sum(x.centavos) <> 0
    loop
      insert into public.razao_lancamentos (transacao_id, conta_id, valor_centavos, competencia, liquidado_em, origem_tabela, origem_id, evento, provedor_ref)
      values (v_transacao, public.razao_conta(case when p.dono = 'arkefit' then null else c.organization_id end, p.tipo),
              p.centavos, v_competencia, v_liquidado, p_tabela, p_id, p_evento, c.asaas_payment_id);
    end loop;
  exception when others then
    -- O razão é espelho: perder o lançamento é melhor que perder o pagamento.
    -- Sem a mensagem crua (logsSemDadoPessoal): só o sqlstate.
    insert into public.razao_falhas (origem_tabela, origem_id, evento, sqlstate) values (p_tabela, p_id, p_evento, sqlstate);
  end;
end $$;
