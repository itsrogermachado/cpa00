BEGIN;
SET LOCAL lock_timeout = '3s';
CREATE OR REPLACE FUNCTION public.record_goal_push_completion()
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
    edited_goal := NEW.id;
    IF TG_OP = 'UPDATE' THEN
      IF NEW.target_amount >= OLD.target_amount THEN RETURN NULL; END IF;
      previous_target := OLD.target_amount;
    END IF;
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
             ELSE TG_OP = 'INSERT' OR current_result < previous_target END) THEN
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

CREATE TRIGGER goal_push_created AFTER INSERT ON public.goals
FOR EACH ROW EXECUTE FUNCTION public.record_goal_push_completion();
COMMIT;
