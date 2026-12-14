set lock_timeout = '5s';

-- Motor de pagamentos, degrau 2 (Task 10): o provedor de cada academia.
-- Hoje só há o Asaas, e a trava aceita só ele. A função do Super Admin que muda
-- o provedor (com auditoria) nasce junto com o segundo provedor: antes disso,
-- não há para onde trocar. NÃO APLICADA: branch razao-pagamentos, nada sobe.
alter table public.organizations
  add column if not exists provedor_pagamento text not null default 'asaas'
  check (provedor_pagamento in ('asaas'));

comment on column public.organizations.provedor_pagamento is
  'Provedor de pagamento da academia. Só muda por função do Super Admin, com auditoria (degrau 2).';
