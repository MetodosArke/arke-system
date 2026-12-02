set lock_timeout = '5s';

-- O Sentinela passa a ler o Mapa ARKE de quem entrou por ele (02/12/2026,
-- correção autorizada pelo responsável com o Sentinela congelado).
--
-- Desde 01/12/2026 o acolhimento do Método é o Mapa Completo, e não há mais
-- anamnese de texto para quem entra por ele: o resumo do Sentinela sumia da
-- ficha do mentor. O Mapa Completo é a anamnese do Método, então o
-- consentimento "anamnese" (que autoriza a IA a ler a anamnese para resumir
-- o histórico que exige cuidado no treino) é o mesmo, sem versão nova.
--
-- Esta função entrega as respostas do último Mapa do aluno (os índices das
-- opções), com a mesma trava de `anamnese_para_auditoria`: sem consentimento
-- vigente, recusa; conferir e obter são a mesma operação. Quem monta o texto,
-- só com as perguntas que servem ao resumo (objetivo, experiência, dor,
-- condição de saúde, remédio e movimento evitado), é a função
-- `sentinela-anamnese`, pelo conteúdo do Mapa que ela já tem espelhado.
-- A anamnese de texto, quando existe, continua tendo a preferência.

create or replace function public.mapa_para_auditoria(_aluno_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path to 'public'
as $$
declare
  _r jsonb;
begin
  if not public.aluno_consentiu_ia(_aluno_id, 'anamnese') then
    raise exception 'Este aluno não autorizou a análise da anamnese por inteligência artificial.'
      using errcode = '42501';
  end if;

  select mr.respostas
    into _r
    from public.mapas m
    join public.mapa_respostas mr on mr.mapa_id = m.id
   where m.aluno_id = _aluno_id
   order by m.respondido_em desc
   limit 1;

  return _r;
end;
$$;

comment on function public.mapa_para_auditoria(uuid) is
  'As respostas do último Mapa ARKE do aluno para o Sentinela, só com o consentimento vigente de IA para a anamnese. Só a service_role.';

revoke execute on function public.mapa_para_auditoria(uuid) from public, anon, authenticated;
grant execute on function public.mapa_para_auditoria(uuid) to service_role;
