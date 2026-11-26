set lock_timeout = '5s';

-- Mapa ARKE (especificação de 25/11/2026): o tipo de tarefa do Check de Rota
-- com nota baixa. Sozinho nesta migration: valor novo de enum não pode ser
-- usado na mesma transação em que nasce, e as funções de 20261473010000 o usam.
-- Não é tarefa de saúde: o motivo é neutro, e as notas ficam em
-- mapa_check_rota, que só quem atende a saúde lê.
alter type public.tarefa_tipo add value if not exists 'ajuste_plano';
