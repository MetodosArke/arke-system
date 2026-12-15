-- Prova do razão: rode DEPOIS da migration 20261509020000, na mesma chamada, numa
-- transação só. O raise final desfaz tudo e devolve o resultado na mensagem.
do $$
declare
  m record; v_id uuid; v_b2b uuid; res jsonb; v_imut text := 'não recusou';
begin
  select a.id mat, a.aluno_id, a.organization_id org, a.conta_asaas into m
    from aluno_matriculas_academia a join organizations o on o.id = a.organization_id
   where o.slug = 'ponto-alto' limit 1;
  if m.mat is null then raise exception 'sem matrícula'; end if;

  insert into mensalidades (aluno_id, matricula_id, organization_id, competencia, vencimento, valor, valor_liquido_academia, valor_repasse_arke, status, asaas_payment_id)
  values (m.aluno_id, m.mat, m.org, date_trunc('month', current_date)::date, current_date, 150, 150, 0, 'pendente', 'pay_teste_razao')
  returning id into v_id;
  update mensalidades set status = 'confirmado', data_pagamento = current_date where id = v_id;        -- confirma sem taxa
  update mensalidades set taxa_gateway = 2.99 where id = v_id;                                         -- taxa chega depois
  update mensalidades set status = 'confirmado', data_pagamento = current_date where id = v_id;        -- webhook repetido
  update mensalidades set status = 'estornado' where id = v_id;                                        -- estorno

  insert into cobrancas_b2b (organization_id, descricao, forma_pagamento, valor, vencimento, status, taxa_gateway)
  values (m.org, 'teste razão', 'PIX', 397, current_date, 'confirmado', 1.99) returning id into v_b2b; -- nasce paga

  set constraints all immediate;

  begin
    update razao_lancamentos set valor_centavos = 1 where origem_id = v_id;
  exception when others then v_imut := 'recusou';
  end;

  select jsonb_build_object(
    'conta_matricula', m.conta_asaas,
    'eventos_mens', (select jsonb_agg(distinct evento) from razao_lancamentos where origem_id = v_id),
    'pernas_mens', (select count(*) from razao_lancamentos where origem_id = v_id),
    'saldo_final_por_conta_mens', (select jsonb_object_agg(k.tipo||':'||coalesce(k.organization_id::text,'arke')::text, s) from (select conta_id, sum(valor_centavos) s from razao_lancamentos where origem_id = v_id group by 1) x join razao_contas k on k.id = x.conta_id),
    'b2b', (select jsonb_object_agg(k.tipo, l.valor_centavos) from razao_lancamentos l join razao_contas k on k.id = l.conta_id where l.origem_id = v_b2b),
    'transacoes_que_nao_somam_zero', (select count(*) from (select transacao_id from razao_lancamentos group by 1 having sum(valor_centavos) <> 0) z),
    'falhas', (select coalesce(jsonb_agg(sqlstate), '[]') from razao_falhas),
    'imutavel', v_imut
  ) into res;
  raise exception 'RESULTADO %', res;
end $$;
