-- Update push_subscriptions table if it exists, or create it
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'push_subscriptions') THEN
        CREATE TABLE public.push_subscriptions (
            id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
            user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
            endpoint TEXT NOT NULL UNIQUE,
            p256dh TEXT NOT NULL,
            auth TEXT NOT NULL,
            user_agent TEXT,
            created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
        );
    ELSE
        -- Rename columns if they match the old schema
        IF EXISTS (SELECT FROM information_schema.columns WHERE table_name = 'push_subscriptions' AND column_name = 'p256dh_key') THEN
            ALTER TABLE public.push_subscriptions RENAME COLUMN p256dh_key TO p256dh;
        END IF;
        IF EXISTS (SELECT FROM information_schema.columns WHERE table_name = 'push_subscriptions' AND column_name = 'auth_key') THEN
            ALTER TABLE public.push_subscriptions RENAME COLUMN auth_key TO auth;
        END IF;
        -- Add user_agent if missing
        IF NOT EXISTS (SELECT FROM information_schema.columns WHERE table_name = 'push_subscriptions' AND column_name = 'user_agent') THEN
            ALTER TABLE public.push_subscriptions ADD COLUMN user_agent TEXT;
        END IF;
    END IF;
END $$;

-- Enable RLS
ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;

-- Create policies
CREATE POLICY "Users can manage their own subscriptions"
ON public.push_subscriptions
FOR ALL
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

-- Only allow service role to see all
CREATE POLICY "Service role can see all subscriptions"
ON public.push_subscriptions
FOR ALL
TO service_role
USING (true)
WITH CHECK (true);
