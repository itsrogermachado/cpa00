ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS notification_settings JSONB DEFAULT '{
  "show_profit": true,
  "show_daily_total": true,
  "show_streak": true,
  "show_method_name": true,
  "silent_on_loss": true
}'::jsonb;
