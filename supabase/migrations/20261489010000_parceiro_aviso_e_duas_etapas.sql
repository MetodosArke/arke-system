set lock_timeout = '5s';

-- Módulo Parceiro: dois ajustes que as guardas do CI pegaram (01/12/2026).
--
-- 1. O aviso de transferência do Asaas (o repasse da parceira) era gravado sem
--    o `transfer`, porque a redução do aviso (`minimizar_aviso_asaas`, 20261375)
--    guardava só o `payment`. O webhook lê o id e o motivo da falha da
--    transferência, e o reprocessamento depende do que ficou gravado
--    (`avisoAsaas.guarda`). Guarda agora o mínimo da transferência: id, status,
--    valor, referência, data e o motivo da falha; nunca a conta ou a chave PIX
--    de destino.
-- 2. `comissoes_parceira` tem `aluno_id` e ganha a regra restritiva das duas
--    etapas, como toda tabela com dado de aluno (`duasEtapasNoBanco.guarda`).
--    Ela continua sem regra permissiva: só o servidor lê e grava.

create or replace function public.minimizar_aviso_asaas(_payload jsonb)
returns jsonb
language sql
immutable
set search_path to 'public'
as $$
  select case
    when jsonb_typeof(_payload) is distinct from 'object' then _payload
    else jsonb_strip_nulls(jsonb_build_object(
      'id', _payload -> 'id',
      'event', _payload -> 'event',
      'dateCreated', _payload -> 'dateCreated',
      'resumido_em', _payload -> 'resumido_em',
      'payment', case when jsonb_typeof(p) = 'object' then jsonb_build_object(
        'id', p -> 'id',
        'customer', p -> 'customer',
        'subscription', p -> 'subscription',
        'externalReference', p -> 'externalReference',
        'status', p -> 'status',
        'billingType', p -> 'billingType',
        'value', p -> 'value',
        'netValue', p -> 'netValue',
        'description', p -> 'description',
        'dueDate', p -> 'dueDate',
        'paymentDate', p -> 'paymentDate',
        'clientPaymentDate', p -> 'clientPaymentDate',
        'confirmedDate', p -> 'confirmedDate',
        'invoiceUrl', p -> 'invoiceUrl',
        'deleted', p -> 'deleted',
        -- Do cartão, só o que a Política promete guardar: os 4 últimos
        -- dígitos e a bandeira. O token fica de fora.
        'creditCard', case when jsonb_typeof(p -> 'creditCard') = 'object' then jsonb_build_object(
          'creditCardNumber', to_jsonb(right(p -> 'creditCard' ->> 'creditCardNumber', 4)),
          'creditCardBrand', p -> 'creditCard' -> 'creditCardBrand') end) end,
      -- A transfer�ncia do repasse da parceira (M�dulo Parceiro): s� o que o
      -- webhook l�, sem a conta nem a chave PIX de destino.
      'transfer', case when jsonb_typeof(_payload -> 'transfer') = 'object' then jsonb_build_object(
        'id', _payload -> 'transfer' -> 'id',
        'status', _payload -> 'transfer' -> 'status',
        'value', _payload -> 'transfer' -> 'value',
        'externalReference', _payload -> 'transfer' -> 'externalReference',
        'dateCreated', _payload -> 'transfer' -> 'dateCreated',
        'failReason', _payload -> 'transfer' -> 'failReason') end))
  end
  from (select _payload -> 'payment' as p) as aviso;
$$;


create policy "duas etapas" on public.comissoes_parceira as restrictive for all to authenticated
  using ((select public.sessao_verificada()))
  with check ((select public.sessao_verificada()));
