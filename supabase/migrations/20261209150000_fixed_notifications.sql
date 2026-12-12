BEGIN;
SET LOCAL lock_timeout = '3s';

ALTER TABLE public.team_activity ADD COLUMN notification_details jsonb;
ALTER TABLE public.team_activity DROP CONSTRAINT team_activity_kind_check;
ALTER TABLE public.team_activity ADD CONSTRAINT team_activity_kind_check CHECK (kind IN (
  'op_create', 'op_update', 'op_delete', 'coop_create', 'coop_update', 'coop_delete',
  'expense_create', 'expense_update', 'op_expense_create', 'op_expense_update',
  'goal_create', 'goal_update'
));

CREATE INDEX IF NOT EXISTS idx_operations_user_operation_date ON public.operations(user_id, operation_date);
CREATE TABLE public.goal_push_completions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  goal_id uuid NOT NULL REFERENCES public.goals(id) ON DELETE CASCADE,
  operator_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  period_start date NOT NULL,
  goal_name text NOT NULL,
  result numeric NOT NULL,
  attempts integer NOT NULL DEFAULT 0,
  next_attempt timestamptz DEFAULT now(),
  delivered_devices uuid[] NOT NULL DEFAULT '{}',
  processed_at timestamptz,
  UNIQUE (goal_id, period_start)
);
ALTER TABLE public.goal_push_completions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.goal_push_completions FROM PUBLIC, anon, authenticated;
GRANT SELECT, UPDATE(delivered_devices, processed_at) ON public.goal_push_completions TO service_role;
CREATE INDEX goal_push_pending ON public.goal_push_completions(next_attempt)
WHERE processed_at IS NULL AND attempts < 4;

-- Acknowledge only after the Edge Function has processed the devices.
CREATE FUNCTION public.dispatch_goal_push(completion uuid DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  pending uuid;
BEGIN
  FOR pending IN
    SELECT id FROM public.goal_push_completions
    WHERE processed_at IS NULL AND attempts < 4 AND next_attempt <= now()
      AND (completion IS NULL OR id = completion)
    ORDER BY next_attempt LIMIT 20 FOR UPDATE SKIP LOCKED
  LOOP
    UPDATE public.goal_push_completions SET
      next_attempt = now() + interval '2 minutes' * (attempts + 1),
      attempts = attempts + 1 WHERE id = pending;
    BEGIN
      PERFORM public.chamar_funcao_notificacao('notify-team-manager', jsonb_build_object('goal_completion_id', pending));
    EXCEPTION WHEN OTHERS THEN
      RAISE WARNING 'dispatch_goal_push: %', SQLSTATE;
    END;
  END LOOP;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.dispatch_goal_push(uuid) FROM PUBLIC, anon, authenticated;
SELECT cron.schedule('cpa-goal-push-retry','*/2 * * * *','SELECT public.dispatch_goal_push()');

CREATE FUNCTION public.record_team_notification()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  row_data jsonb := CASE WHEN TG_OP = 'DELETE' THEN to_jsonb(OLD) ELSE to_jsonb(NEW) END;
  old_data jsonb := to_jsonb(OLD);
  actor_id uuid := (row_data->>'user_id')::uuid;
  event_kind text;
  event_action text;
  record_name text;
  record_type text;
  accounts integer;
  value numeric;
  delta numeric;
  previous_value numeric;
  detail_text text;
BEGIN
  IF TG_OP = 'UPDATE' AND row_data - ARRAY['updated_at', 'previous_total'] = old_data - ARRAY['updated_at', 'previous_total'] THEN
    RETURN NULL;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM team_members WHERE operator_id = actor_id) THEN RETURN NULL; END IF;

  CASE TG_TABLE_NAME
  WHEN 'operations' THEN
    event_kind := 'op';
    SELECT name INTO record_name FROM operation_methods WHERE id = (row_data->>'method_id')::uuid;
    record_name := coalesce(record_name, 'Operação');
    value := (row_data->>'return_amount')::numeric - (row_data->>'invested_amount')::numeric;
    IF TG_OP = 'UPDATE' THEN
      previous_value := (old_data->>'return_amount')::numeric - (old_data->>'invested_amount')::numeric;
    END IF;
  WHEN 'cooperations' THEN
    event_kind := 'coop';
    record_type := coalesce(row_data->>'type', 'coop');
    record_name := coalesce(nullif(row_data->>'name', ''), CASE WHEN record_type = 'cpa' THEN 'CPA' ELSE 'Cooperação' END);
    value := (row_data->>'total')::numeric;
    IF jsonb_typeof(row_data->'child_accounts') = 'array' THEN
      SELECT count(*) INTO accounts
      FROM jsonb_array_elements(row_data->'child_accounts') AS account
      WHERE nullif(btrim(account->>'name'), '') IS NOT NULL
        OR coalesce(account->>'deposit', '0') !~ '^[+-]?0+([.]0+)?$'
        OR coalesce(account->>'withdrawal', '0') !~ '^[+-]?0+([.]0+)?$';
    END IF;
    IF TG_OP = 'UPDATE' THEN delta := value - (old_data->>'total')::numeric; END IF;
  WHEN 'goals' THEN
    event_kind := 'goal';
    record_name := coalesce(nullif(row_data->>'title', ''), 'Meta');
    value := (row_data->>'target_amount')::numeric;
  ELSE
    event_kind := CASE WHEN TG_TABLE_NAME = 'operational_expenses' THEN 'op_expense' ELSE 'expense' END;
    record_name := coalesce(nullif(row_data->>'description', ''), CASE WHEN event_kind = 'expense' THEN 'Despesa' ELSE 'Despesa operacional' END);
    value := (row_data->>'amount')::numeric;
  END CASE;

  event_action := CASE event_kind
    WHEN 'op' THEN 'Operação'
    WHEN 'coop' THEN CASE WHEN record_type = 'cpa' THEN 'CPA' ELSE 'Cooperação' END
    WHEN 'expense' THEN 'Despesa'
    WHEN 'op_expense' THEN 'Despesa operacional'
    ELSE 'Meta'
  END || CASE TG_OP
    WHEN 'INSERT' THEN CASE WHEN record_type = 'cpa' THEN ' registrado' WHEN event_kind = 'goal' THEN ' criada' ELSE ' registrada' END
    WHEN 'UPDATE' THEN CASE WHEN record_type = 'cpa' THEN ' atualizado' ELSE ' atualizada' END
    ELSE CASE WHEN record_type = 'cpa' THEN ' excluído' ELSE ' excluída' END
  END;
  detail_text := CASE event_kind
    WHEN 'goal' THEN 'Objetivo: ' || fmt_brl(value)
    WHEN 'expense' THEN fmt_brl(value)
    WHEN 'op_expense' THEN fmt_brl(value)
    ELSE 'Resultado: ' || CASE WHEN value = 0 THEN fmt_brl(0) ELSE fmt_brl_sinal(value) END
  END;

  INSERT INTO team_activity (
    manager_id, operator_id, kind, source_id, amount, previous_amount,
    operator_name, method_name, title, body, notification_details
  )
  SELECT DISTINCT ON (tm.manager_id)
    tm.manager_id, actor_id,
    event_kind || CASE TG_OP WHEN 'INSERT' THEN '_create' WHEN 'UPDATE' THEN '_update' ELSE '_delete' END,
    (row_data->>'id')::uuid, coalesce(delta, value, 0), previous_value, actor.name, record_name,
    actor.name || ' • ' || record_name, event_action || ' · ' || detail_text,
    jsonb_build_object('action', event_action, 'result', value, 'accounts', accounts)
  FROM team_members tm
  LEFT JOIN profiles p ON p.id = actor_id
  CROSS JOIN LATERAL (SELECT coalesce(nullif(tm.nickname, ''), nullif(p.full_name, ''), 'Operador') AS name) actor
  WHERE tm.operator_id = actor_id AND tm.manager_id <> actor_id
  ORDER BY tm.manager_id, tm.id;
  RETURN NULL;
EXCEPTION WHEN OTHERS THEN
  -- A falha de um aviso não impede a gravação principal.
  RAISE WARNING 'record_team_notification: %', SQLSTATE;
  RETURN NULL;
END;
$$;

CREATE FUNCTION public.record_goal_push_completion()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  actor_id uuid := NEW.user_id;
  today date := (now() AT TIME ZONE 'America/Sao_Paulo')::date;
  current_goal record;
  start_on date;
  end_on date;
  change_amount numeric;
  current_result numeric;
  event_id uuid;
  edited_goal uuid;
  previous_target numeric;
BEGIN
  IF TG_TABLE_NAME = 'goals' THEN
    IF NEW.target_amount >= OLD.target_amount THEN RETURN NULL; END IF;
    edited_goal := NEW.id;
    previous_target := OLD.target_amount;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM goals WHERE user_id = actor_id) THEN RETURN NULL; END IF;
  -- Serialize completion checks for this account within the saving transaction.
  PERFORM pg_advisory_xact_lock(hashtextextended(actor_id::text, 826222));
  FOR current_goal IN SELECT id, title, target_amount, goal_type FROM goals WHERE user_id = actor_id AND (edited_goal IS NULL OR id = edited_goal)
  LOOP
    start_on := CASE current_goal.goal_type
      WHEN 'daily' THEN today
      WHEN 'weekly' THEN today - extract(dow FROM today)::integer
      ELSE date_trunc('month', today)::date
    END;
    end_on := CASE WHEN current_goal.goal_type = 'monthly'
      THEN (start_on + interval '1 month - 1 day')::date ELSE today END;

    IF EXISTS (SELECT 1 FROM goal_push_completions WHERE goal_id = current_goal.id AND period_start = start_on) THEN
      CONTINUE;
    END IF;
    IF edited_goal IS NOT NULL THEN
      change_amount := 0;
    ELSIF TG_TABLE_NAME = 'operations' THEN
      change_amount := CASE WHEN NEW.operation_date BETWEEN start_on AND end_on
        THEN NEW.return_amount - NEW.invested_amount ELSE 0 END;
      IF TG_OP = 'UPDATE' AND OLD.operation_date BETWEEN start_on AND end_on THEN
        change_amount := change_amount - (OLD.return_amount - OLD.invested_amount);
      END IF;
    ELSE
      change_amount := CASE WHEN (NEW.created_at AT TIME ZONE 'America/Sao_Paulo')::date BETWEEN start_on AND end_on
        THEN NEW.delta ELSE 0 END;
    END IF;
    IF edited_goal IS NULL AND coalesce(change_amount, 0) <= 0 THEN CONTINUE; END IF;

    SELECT
      coalesce((SELECT sum(o.return_amount - o.invested_amount) FROM operations o
        WHERE o.user_id = actor_id AND o.operation_date BETWEEN start_on AND end_on), 0) +
      coalesce((SELECT sum(c.delta) FROM cooperation_changes c
        WHERE c.user_id = actor_id AND c.created_at >= (start_on::timestamp AT TIME ZONE 'America/Sao_Paulo')
          AND c.created_at < ((end_on + 1)::timestamp AT TIME ZONE 'America/Sao_Paulo')), 0)
    INTO current_result;
    IF current_result >= current_goal.target_amount AND
       (CASE WHEN edited_goal IS NULL THEN current_result - change_amount < current_goal.target_amount
             ELSE current_result < previous_target END) THEN
      INSERT INTO goal_push_completions (goal_id, operator_id, period_start, goal_name, result)
      VALUES (current_goal.id, actor_id, start_on, current_goal.title, current_result)
      ON CONFLICT (goal_id, period_start) DO NOTHING
      RETURNING id INTO event_id;
      IF event_id IS NOT NULL THEN
        PERFORM public.dispatch_goal_push(event_id);
      END IF;
    END IF;
  END LOOP;
  RETURN NULL;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'record_goal_push_completion: %', SQLSTATE;
  RETURN NULL;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.record_team_notification() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.record_goal_push_completion() FROM PUBLIC, anon, authenticated;

DROP TRIGGER team_activity_operations ON public.operations;
DROP TRIGGER team_activity_coop_changes ON public.cooperation_changes;
DROP TRIGGER team_activity_coop_delete ON public.cooperations;

CREATE TRIGGER team_activity_operations AFTER INSERT OR UPDATE OR DELETE ON public.operations
FOR EACH ROW EXECUTE FUNCTION public.record_team_notification();
CREATE TRIGGER team_activity_cooperations AFTER INSERT OR UPDATE OR DELETE ON public.cooperations
FOR EACH ROW EXECUTE FUNCTION public.record_team_notification();
CREATE TRIGGER team_activity_expenses AFTER INSERT OR UPDATE ON public.expenses
FOR EACH ROW EXECUTE FUNCTION public.record_team_notification();
CREATE TRIGGER team_activity_operational_expenses AFTER INSERT OR UPDATE ON public.operational_expenses
FOR EACH ROW EXECUTE FUNCTION public.record_team_notification();
CREATE TRIGGER team_activity_goals AFTER INSERT OR UPDATE ON public.goals
FOR EACH ROW EXECUTE FUNCTION public.record_team_notification();

CREATE TRIGGER goal_push_target AFTER UPDATE OF target_amount ON public.goals
FOR EACH ROW EXECUTE FUNCTION public.record_goal_push_completion();
CREATE TRIGGER goal_push_operation AFTER INSERT OR UPDATE ON public.operations
FOR EACH ROW EXECUTE FUNCTION public.record_goal_push_completion();
CREATE TRIGGER goal_push_cooperation AFTER INSERT ON public.cooperation_changes
FOR EACH ROW EXECUTE FUNCTION public.record_goal_push_completion();

COMMIT;
