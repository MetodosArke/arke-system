set lock_timeout = '5s';

-- O Mapa que a pessoa fez como lead preenche o Mapa dela no app (14/12/2026).
--
-- Desde 01/12 o Mapa do lead não acompanha a matrícula (20261479010000): ele
-- é do Funil. Isso fazia quem respondeu pelo link responder tudo de novo no
-- app (no acolhimento do Método, as 40 perguntas). Agora o app pergunta ao
-- banco pelo Mapa de lead DA PRÓPRIA PESSOA e começa com essas respostas:
-- ela confere, responde só o que falta e envia como aluna, com o aceite do
-- app (responder_mapa). Nada é copiado por trás nem ligado ao aluno; o Mapa
-- do lead continua no Funil como estava.
--
-- Quem é "a própria pessoa", por dois caminhos seguros:
--   1. o lead comercial que virou este aluno (leads_comerciais.aluno_id, que
--      a venda do Método grava): o link do Método direto e o dia do parceiro;
--   2. o lead com o mesmo e-mail da conta, só com o e-mail confirmado.
-- Telefone não serve: qualquer um digita o telefone de outra pessoa num link
-- público, e o Mapa do link pede nome e telefone, não e-mail. Por isso o lead
-- do Funil da academia só é achado quando tem o e-mail da pessoa.
-- Só Mapas de até 90 dias (o ciclo do Check de Rota) e ainda sem aluno.

create or replace function public.respostas_do_meu_mapa_de_lead()
returns table (respostas jsonb, respondido_em timestamptz)
language sql
stable
security definer
set search_path = public
as $$
  with eu as (
    select case when u.email_confirmed_at is not null then lower(btrim(u.email)) end as email
      from auth.users u
     where u.id = auth.uid()
  )
  select r.respostas, m.respondido_em
    from public.mapas m
    join public.mapa_respostas r on r.mapa_id = m.id
    cross join eu
   where m.aluno_id is null
     and m.respondido_em >= now() - interval '90 days'
     and (
       exists (select 1 from public.leads_comerciais c join public.alunos a on a.id = c.aluno_id
                where c.id = m.lead_comercial_id and a.user_id = auth.uid() and a.anonimizado_em is null)
       or exists (select 1 from public.leads l where l.id = m.lead_id and lower(btrim(l.email)) = eu.email)
       or exists (select 1 from public.leads_comerciais c where c.id = m.lead_comercial_id and lower(btrim(c.email)) = eu.email)
     )
   order by m.respondido_em desc
   limit 1
$$;
revoke all on function public.respostas_do_meu_mapa_de_lead() from public, anon;
grant execute on function public.respostas_do_meu_mapa_de_lead() to authenticated;
