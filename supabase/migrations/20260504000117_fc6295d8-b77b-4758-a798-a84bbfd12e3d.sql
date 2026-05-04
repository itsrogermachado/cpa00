-- Enable pg_net extension
CREATE EXTENSION IF NOT EXISTS pg_net;

-- Function to notify on operation or cooperation
CREATE OR REPLACE FUNCTION public.notify_on_record_change()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  payload jsonb;
  target_url text;
BEGIN
  -- Get the function URL dynamically
  target_url := 'https://jcwpzgbaoytqulffkicc.supabase.co/functions/v1/push-notification';
  
  -- Determine the type and build the payload
  payload := jsonb_build_object(
    'type', CASE WHEN TG_TABLE_NAME = 'operations' THEN 'new_operation' ELSE 'new_cooperation' END,
    'record', row_to_json(NEW),
    'table', TG_TABLE_NAME
  );

  -- Execute the post request
  -- We use a try-catch style approach or simply ensure pg_net is working
  -- If it fails, we don't want to block the transaction in a real production env, 
  -- but for debugging we let it flow. 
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
  -- Fallback: If pg_net or the call fails, don't block the record creation
  RAISE WARNING 'Notification failed: %', SQLERRM;
  RETURN NEW;
END;
$function$;

-- Update trigger for operations (replace old one)
DROP TRIGGER IF EXISTS on_operation_created ON public.operations;
CREATE TRIGGER on_operation_created
AFTER INSERT ON public.operations
FOR EACH ROW
EXECUTE FUNCTION public.notify_on_record_change();

-- Add trigger for cooperations
DROP TRIGGER IF EXISTS on_cooperation_created ON public.cooperations;
CREATE TRIGGER on_cooperation_created
AFTER INSERT ON public.cooperations
FOR EACH ROW
EXECUTE FUNCTION public.notify_on_record_change();
