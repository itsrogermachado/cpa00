-- =====================================================================
-- ESTATÍSTICAS DO TIME (08/10/2026)
--
-- Calcula, para cada operador de um gestor, os números de um período.
-- Usa EXATAMENTE a mesma fórmula do painel (src/pages/Dashboard.tsx,
-- bloco "FINANCIAL FORMULAS"). Se mudar a fórmula lá, mudar aqui também.
--
--   Investido     = investido das operações + depósitos das contas filhas
--                   das cooperações que tiveram movimento no período
--   Lucro Bruto   = (retorno - investido das operações) + soma das alterações de cooperação
--   Gastos        = gastos + gastos operacionais, só os que já venceram (data <= hoje)
--   Lucro Líquido = Lucro Bruto - Gastos
--
-- Antes, o navegador fazia 3 buscas por operador e usava outra fórmula,
-- então o número do time não batia com o painel de cada operador.
--
-- Datas: o dia é contado no horário de Brasília.
-- Segurança: roda com a permissão de quem chama (SECURITY INVOKER), então
-- um gestor só enxerga o próprio time. Pedir o time de outro gestor devolve vazio.
-- Este arquivo pode rodar mais de uma vez sem estragar nada.
-- =====================================================================

CREATE OR REPLACE FUNCTION public.get_team_stats(p_manager uuid, p_start date, p_end date)
RETURNS TABLE (
  operator_id uuid,
  nickname text,
  full_name text,
  email text,
  avatar_url text,
  total_operations bigint,
  total_invested numeric,
  total_return numeric,
  total_profit numeric,
  total_expenses numeric,
  net_profit numeric
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  WITH
  -- "Hoje" no horário de Brasília, para saber quais gastos já venceram.
  hoje AS (SELECT (now() AT TIME ZONE 'America/Sao_Paulo')::date AS d),
  -- Os operadores do gestor.
  membros AS (
    SELECT tm.operator_id, tm.nickname, tm.created_at
    FROM team_members tm
    WHERE tm.manager_id = p_manager
  ),
  -- Somas das operações no período.
  ops AS (
    SELECT o.user_id,
           count(*) AS qtd,
           sum(o.invested_amount) AS investido,
           sum(o.return_amount) AS retorno
    FROM operations o
    WHERE o.user_id IN (SELECT m.operator_id FROM membros m)
      AND o.operation_date BETWEEN p_start AND p_end
    GROUP BY o.user_id
  ),
  -- Alterações de cooperação no período, somadas por cooperação.
  coop_por_coop AS (
    SELECT c.user_id, c.cooperation_id, sum(c.delta) AS liquido
    FROM cooperation_changes c
    WHERE c.user_id IN (SELECT m.operator_id FROM membros m)
      AND (c.created_at AT TIME ZONE 'America/Sao_Paulo')::date BETWEEN p_start AND p_end
    GROUP BY c.user_id, c.cooperation_id
  ),
  -- Lucro de cooperação por operador.
  coop AS (
    SELECT user_id, sum(liquido) AS lucro FROM coop_por_coop GROUP BY user_id
  ),
  -- Depósitos das contas filhas, só das cooperações com movimento líquido diferente de zero.
  depositos AS (
    SELECT cp.user_id,
           -- Só soma quando o depósito é um número; qualquer outra coisa conta como 0
           -- (igual ao painel, que faz Number(deposit) || 0).
           sum(CASE WHEN jsonb_typeof(conta->'deposit') = 'number'
                    THEN (conta->>'deposit')::numeric ELSE 0 END) AS total
    FROM coop_por_coop cp
    JOIN cooperations co ON co.id = cp.cooperation_id
    -- Se child_accounts não for uma lista, trata como lista vazia em vez de dar erro.
    CROSS JOIN LATERAL jsonb_array_elements(
      CASE WHEN jsonb_typeof(co.child_accounts) = 'array' THEN co.child_accounts ELSE '[]'::jsonb END
    ) AS conta
    WHERE cp.liquido <> 0
    GROUP BY cp.user_id
  ),
  -- Gastos comuns que já venceram.
  gastos AS (
    SELECT e.user_id, sum(e.amount) AS total
    FROM expenses e, hoje
    WHERE e.user_id IN (SELECT m.operator_id FROM membros m)
      AND e.expense_date BETWEEN p_start AND p_end
      AND e.expense_date <= hoje.d
    GROUP BY e.user_id
  ),
  -- Gastos operacionais que já venceram.
  gastos_op AS (
    SELECT e.user_id, sum(e.amount) AS total
    FROM operational_expenses e, hoje
    WHERE e.user_id IN (SELECT m.operator_id FROM membros m)
      AND e.expense_date BETWEEN p_start AND p_end
      AND e.expense_date <= hoje.d
    GROUP BY e.user_id
  )
  SELECT
    m.operator_id,
    m.nickname,
    p.full_name,
    p.email,
    p.avatar_url,
    COALESCE(ops.qtd, 0),
    COALESCE(ops.investido, 0) + COALESCE(depositos.total, 0),
    COALESCE(ops.retorno, 0),
    COALESCE(ops.retorno, 0) - COALESCE(ops.investido, 0) + COALESCE(coop.lucro, 0),
    COALESCE(gastos.total, 0) + COALESCE(gastos_op.total, 0),
    COALESCE(ops.retorno, 0) - COALESCE(ops.investido, 0) + COALESCE(coop.lucro, 0)
      - COALESCE(gastos.total, 0) - COALESCE(gastos_op.total, 0)
  FROM membros m
  LEFT JOIN profiles p ON p.id = m.operator_id
  LEFT JOIN ops ON ops.user_id = m.operator_id
  LEFT JOIN coop ON coop.user_id = m.operator_id
  LEFT JOIN depositos ON depositos.user_id = m.operator_id
  LEFT JOIN gastos ON gastos.user_id = m.operator_id
  LEFT JOIN gastos_op ON gastos_op.user_id = m.operator_id
  ORDER BY m.created_at DESC
$$;

REVOKE EXECUTE ON FUNCTION public.get_team_stats(uuid, date, date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_team_stats(uuid, date, date) TO authenticated, service_role;
