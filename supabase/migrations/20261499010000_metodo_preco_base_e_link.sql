-- Sem esperar trava: se a tabela estiver ocupada, a migration falha e é rodada de novo.
set lock_timeout = '5s';

-- O preço base do Método ARKE (decidido pelo André em 08/12/2026): R$ 97 o
-- Integrado e R$ 129 o Elite. É a sugestão de varejo de cada nível, que toda
-- academia nova recebe e pode mudar na negociação (Organização → Precificação).
-- O link público de assinatura (`/metodo`, função `metodo-assinar`) cobra o preço
-- da organização do Método direto, lido no servidor, nunca o que a tela mandar.
update public.planos_atacado set valor_sugerido_varejo = 97.00 where id = 'integrado';
update public.planos_atacado set valor_sugerido_varejo = 129.00 where id = 'elite';

-- Quem ainda está no preço base antigo (119 e 199, nunca negociado) passa para o
-- novo. Preço negociado fica como está; assinatura viva não muda, porque o valor
-- dela mora em `aluno_assinaturas` e no Asaas.
update public.organization_planos_precificacao set valor_varejo = 97.00, updated_at = now()
 where nivel_atacado = 'integrado' and valor_varejo = 119.00;
update public.organization_planos_precificacao set valor_varejo = 129.00, updated_at = now()
 where nivel_atacado = 'elite' and valor_varejo = 199.00;
