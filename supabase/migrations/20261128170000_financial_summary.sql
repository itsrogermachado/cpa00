-- Centralize financial totals using the caller's existing row-level access.
-- A null start means the complete history up to the selected end date.
CREATE OR REPLACE FUNCTION public.get_financial_summary(
  p_start date,
  p_end date,
  p_user uuid DEFAULT NULL
)
RETURNS TABLE (
  user_id uuid,
  operations_count bigint,
  operations_invested numeric,
  total_return numeric,
  cooperation_invested numeric,
  cooperation_profit numeric,
  cpa_profit numeric,
  coop_records bigint,
  cpa_records bigint,
  total_invested numeric,
  gross_profit numeric,
  expenses numeric,
  operational_expenses numeric,
  net_profit numeric,
  history_mismatches bigint
)
LANGUAGE sql STABLE SECURITY INVOKER
SET search_path TO 'public'
AS $function$
  WITH bounds AS (
    SELECT (p_start::timestamp AT TIME ZONE 'America/Sao_Paulo') AS start_at,
           ((p_end + 1)::timestamp AT TIME ZONE 'America/Sao_Paulo') AS end_at,
           (now() AT TIME ZONE 'America/Sao_Paulo')::date AS today
  ),
  visible_users AS (
    SELECT p.id AS uid FROM public.profiles p
    WHERE (auth.uid() IS NOT NULL OR current_user = 'service_role')
      AND (p_user IS NULL OR p.id = p_user)
  ),
  ops AS (
    SELECT o.user_id AS uid, count(*) AS quantity,
      sum(o.invested_amount) AS invested, sum(o.return_amount) AS returned
    FROM public.operations o JOIN visible_users u ON u.uid = o.user_id
    WHERE (p_start IS NULL OR o.operation_date >= p_start) AND o.operation_date <= p_end
    GROUP BY o.user_id
  ),
  changes AS (
    SELECT ch.user_id AS uid, ch.cooperation_id, sum(ch.delta) AS profit, count(*) AS quantity
    FROM public.cooperation_changes ch
    JOIN visible_users u ON u.uid = ch.user_id
    CROSS JOIN bounds b
    WHERE (p_start IS NULL OR ch.created_at >= b.start_at) AND ch.created_at < b.end_at
    GROUP BY ch.user_id, ch.cooperation_id
  ),
  selected_coops AS (
    SELECT c.user_id AS uid, c.id, coalesce(c.type, 'coop') AS kind,
      CASE WHEN p_start IS NULL THEN c.total ELSE coalesce(ch.profit, 0) END AS profit,
      CASE WHEN p_start IS NULL AND (ch.quantity IS NULL OR abs(c.total - ch.profit) > 0.009)
           THEN 1 ELSE 0 END AS mismatch,
      coalesce((
        SELECT sum(CASE
          WHEN jsonb_typeof(a->'deposit') = 'number' THEN (a->>'deposit')::numeric
          WHEN jsonb_typeof(a->'deposit') = 'string'
            AND (a->>'deposit') ~ '^[+-]?[0-9]+([.][0-9]+)?$' THEN (a->>'deposit')::numeric
          ELSE 0 END)
        FROM jsonb_array_elements(CASE WHEN jsonb_typeof(c.child_accounts) = 'array'
            THEN c.child_accounts ELSE '[]'::jsonb END) a
      ), 0) AS invested
    FROM public.cooperations c
    JOIN visible_users u ON u.uid = c.user_id
    LEFT JOIN changes ch ON ch.uid = c.user_id AND ch.cooperation_id = c.id
    CROSS JOIN bounds b
    WHERE c.created_at < b.end_at
      AND (p_start IS NULL OR ch.quantity IS NOT NULL OR c.created_at >= b.start_at)
  ),
  coop AS (
    SELECT uid,
      sum(invested) AS invested,
      sum(profit) FILTER (WHERE kind <> 'cpa') AS cooperation_profit,
      sum(profit) FILTER (WHERE kind = 'cpa') AS cpa_profit,
      count(*) FILTER (WHERE kind <> 'cpa') AS coop_records,
      count(*) FILTER (WHERE kind = 'cpa') AS cpa_records,
      sum(mismatch)::bigint AS mismatches
    FROM selected_coops GROUP BY uid
  ),
  spending AS (
    SELECT e.user_id AS uid, sum(e.amount) AS total
    FROM public.expenses e JOIN visible_users u ON u.uid = e.user_id
    CROSS JOIN bounds b
    WHERE (p_start IS NULL OR e.expense_date >= p_start)
      AND e.expense_date <= least(p_end, b.today)
    GROUP BY e.user_id
  ),
  operational AS (
    SELECT e.user_id AS uid, sum(e.amount) AS total
    FROM public.operational_expenses e JOIN visible_users u ON u.uid = e.user_id
    CROSS JOIN bounds b
    WHERE (p_start IS NULL OR e.expense_date >= p_start)
      AND e.expense_date <= least(p_end, b.today)
    GROUP BY e.user_id
  ),
  totals AS (
    SELECT u.uid,
      coalesce(o.quantity, 0) AS quantity,
      coalesce(o.invested, 0) AS operations_invested,
      coalesce(o.returned, 0) AS returned,
      coalesce(c.invested, 0) AS cooperation_invested,
      coalesce(c.cooperation_profit, 0) AS cooperation_profit,
      coalesce(c.cpa_profit, 0) AS cpa_profit,
      coalesce(c.coop_records, 0) AS coop_records,
      coalesce(c.cpa_records, 0) AS cpa_records,
      coalesce(s.total, 0) AS spending,
      coalesce(e.total, 0) AS operational,
      coalesce(c.mismatches, 0) AS mismatches
    FROM visible_users u
    LEFT JOIN ops o ON o.uid = u.uid
    LEFT JOIN coop c ON c.uid = u.uid
    LEFT JOIN spending s ON s.uid = u.uid
    LEFT JOIN operational e ON e.uid = u.uid
  )
  SELECT t.uid, t.quantity, t.operations_invested, t.returned, t.cooperation_invested,
    t.cooperation_profit, t.cpa_profit, t.coop_records, t.cpa_records,
    t.operations_invested + t.cooperation_invested,
    t.returned - t.operations_invested + t.cooperation_profit + t.cpa_profit,
    t.spending, t.operational,
    t.returned - t.operations_invested + t.cooperation_profit + t.cpa_profit - t.spending - t.operational,
    t.mismatches
  FROM totals t;
$function$;

-- Store the record and its history together. An incomplete write must never
-- leave a cooperation updated without its corresponding financial movement.
CREATE OR REPLACE FUNCTION public.save_cooperation_record(
  p_id uuid,
  p_name text,
  p_type text,
  p_child_accounts jsonb,
  p_treasure numeric,
  p_salary numeric
)
RETURNS TABLE(created boolean, delta numeric, total numeric)
LANGUAGE plpgsql SECURITY INVOKER SET search_path TO 'public'
AS $function$
DECLARE
  v_user uuid := auth.uid();
  v_id uuid := p_id;
  v_previous numeric := 0;
  v_total numeric;
  v_delta numeric;
  v_salary numeric := CASE WHEN p_type = 'cpa' THEN 0 ELSE coalesce(p_salary, 0) END;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'Usuário não autenticado'; END IF;
  IF p_type NOT IN ('coop', 'cpa') OR p_type IS NULL THEN RAISE EXCEPTION 'Tipo inválido'; END IF;
  IF jsonb_typeof(p_child_accounts) IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'Contas inválidas'; END IF;
  SELECT coalesce(sum(coalesce((a->>'withdrawal')::numeric, 0) -
                      coalesce((a->>'deposit')::numeric, 0)), 0)
      + coalesce(p_treasure, 0) + v_salary
    INTO v_total FROM jsonb_array_elements(p_child_accounts) a;

  IF p_id IS NULL THEN
    INSERT INTO public.cooperations (user_id, name, type, child_accounts, treasure, salary, total, previous_total)
    VALUES (v_user, p_name, p_type, p_child_accounts, coalesce(p_treasure,0), v_salary, v_total, 0)
    RETURNING id INTO v_id;
  ELSE
    SELECT c.total INTO v_previous FROM public.cooperations c
      WHERE c.id = p_id AND c.user_id = v_user FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Registro indisponível'; END IF;
    UPDATE public.cooperations SET name=p_name, type=p_type, child_accounts=p_child_accounts,
      treasure=coalesce(p_treasure,0), salary=v_salary, total=v_total, previous_total=v_previous
      WHERE id=p_id AND user_id=v_user;
    IF NOT FOUND THEN RAISE EXCEPTION 'Registro indisponível'; END IF;
  END IF;
  v_delta := v_total - v_previous;
  IF p_id IS NULL OR v_delta <> 0 THEN
    INSERT INTO public.cooperation_changes(cooperation_id, user_id, delta, new_total, description)
    VALUES(v_id, v_user, v_delta, v_total,
      (CASE WHEN p_id IS NULL THEN 'Criação' ELSE 'Atualização' END)
      || ' [' || CASE WHEN p_type='cpa' THEN 'CPA' ELSE 'Coop' END || ']: '
      || coalesce(nullif(p_name,''),'Sem nome'));
  END IF;
  RETURN QUERY SELECT p_id IS NULL, v_delta, v_total;
END;
$function$;

REVOKE ALL ON FUNCTION public.save_cooperation_record(uuid, text, text, jsonb, numeric, numeric) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_cooperation_record(uuid, text, text, jsonb, numeric, numeric) TO authenticated;

REVOKE ALL ON FUNCTION public.get_financial_summary(date, date, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_financial_summary(date, date, uuid) TO authenticated, service_role;

-- Keep the existing signature, members and caller-RLS semantics for the team.
CREATE OR REPLACE FUNCTION public.get_team_stats(p_manager uuid, p_start date, p_end date)
RETURNS TABLE(operator_id uuid, nickname text, full_name text, email text, avatar_url text,
  total_operations bigint, total_invested numeric, total_return numeric, total_profit numeric,
  total_expenses numeric, net_profit numeric)
LANGUAGE sql STABLE SECURITY INVOKER
SET search_path TO 'public'
AS $function$
  SELECT tm.operator_id, tm.nickname, p.full_name, p.email, p.avatar_url,
    coalesce(s.operations_count, 0),
    coalesce(s.total_invested, 0),
    coalesce(s.total_return, 0),
    coalesce(s.gross_profit, 0),
    coalesce(s.expenses, 0) + coalesce(s.operational_expenses, 0),
    coalesce(s.net_profit, 0)
  FROM public.team_members tm
  LEFT JOIN public.profiles p ON p.id = tm.operator_id
  LEFT JOIN LATERAL public.get_financial_summary(p_start, p_end, tm.operator_id) s ON true
  WHERE tm.manager_id = p_manager
  ORDER BY tm.created_at DESC;
$function$;
