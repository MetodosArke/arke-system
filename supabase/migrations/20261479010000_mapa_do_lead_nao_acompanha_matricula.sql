set lock_timeout = '5s';

-- O Mapa do lead é só isca de venda (decisão do responsável, 01/12/2026).
--
-- O Mapa que o interessado responde pelo link ou no balcão fica no lead
-- (`lead_id`), para o Funil e a Ronda. Ele não acompanha a matrícula: o aluno
-- faz o Mapa dele pelo app, no tamanho da academia (ou o Completo, no Método).
-- O botão "Ligar a este aluno" saiu da ficha, e a função que ligava sai do
-- banco. O Mapa já ligado antes desta migration continua com o aluno.

drop function if exists public.ligar_mapa_ao_aluno(uuid, uuid);
