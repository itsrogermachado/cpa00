
-- Allow admins to view ALL cooperation_changes (needed for Global/Individual admin tabs)
CREATE POLICY "Admins can view all cooperation changes"
ON public.cooperation_changes
FOR SELECT
TO public
USING (has_role(auth.uid(), 'admin'::app_role));

-- Allow admins to view ALL cooperations (if missing)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE tablename = 'cooperations' 
    AND policyname = 'Admins can view all cooperations'
  ) THEN
    CREATE POLICY "Admins can view all cooperations"
    ON public.cooperations
    FOR SELECT
    TO public
    USING (has_role(auth.uid(), 'admin'::app_role));
  END IF;
END $$;
