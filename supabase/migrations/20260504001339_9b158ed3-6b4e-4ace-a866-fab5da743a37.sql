CREATE OR REPLACE FUNCTION public.notify_on_record_change()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  payload jsonb;
  target_url text;
  v_manager_id uuid;
BEGIN
  -- 1. Identify the manager (team owner) for this operator
  -- We look into team_members to find the manager_id associated with the user_id who created the record
  SELECT manager_id INTO v_manager_id
  FROM public.team_members
  WHERE operator_id = NEW.user_id
  LIMIT 1;

  -- 2. If no manager is found, we might want to notify the user themselves or skip
  -- For now, if no manager is found, we won't have anyone specific to notify via team logic
  IF v_manager_id IS NULL THEN
    RETURN NEW;
  END IF;

  -- Get the function URL dynamically (using the project ref)
  target_url := 'https://jcwpzgbaoytqulffkicc.supabase.co/functions/v1/push-notification';
  
  -- 3. Build the payload with the manager_id target
  payload := jsonb_build_object(
    'type', CASE WHEN TG_TABLE_NAME = 'operations' THEN 'new_operation' ELSE 'new_cooperation' END,
    'record', row_to_json(NEW),
    'table', TG_TABLE_NAME,
    'manager_id', v_manager_id
  );

  -- 4. Execute the post request
  -- We use net.http_post to trigger the Edge Function asynchronously
  PERFORM net.http_post(
    url := target_url,
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || current_setting('app.settings.service_role_key', true)
    ),
    body := payload
  );

  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  -- Fallback: If anything fails, don't block the record creation
  RAISE WARNING 'Notification trigger failed: %', SQLERRM;
  RETURN NEW;
END;
$function$
;