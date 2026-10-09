-- =====================================================================
-- RESUMO DIÁRIO DO TIME (08/10/2026)
--
-- Liga o agendador do banco (pg_cron) e marca uma tarefa para todo dia
-- às 23h de Brasília. A tarefa chama a função do servidor team-daily-summary,
-- levando a senha do cofre, e ela manda o resumo do dia para cada gestor.
--
-- Horário: o pg_cron usa o horário universal (UTC). 23h em Brasília = 02h UTC.
-- O Brasil não tem horário de verão desde 2019; se voltar a ter, mudar para '0 1 * * *' no verão.
-- Este arquivo pode rodar mais de uma vez sem estragar nada.
-- =====================================================================

CREATE EXTENSION IF NOT EXISTS pg_cron;

-- Se a tarefa já existir, tira e cria de novo com o horário certo.
SELECT cron.unschedule(jobid) FROM cron.job WHERE jobname = 'resumo-diario-time';

SELECT cron.schedule(
  'resumo-diario-time',
  '0 2 * * *',
  $$SELECT public.chamar_funcao_notificacao('team-daily-summary', '{}'::jsonb)$$
);
