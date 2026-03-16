
-- Allow managers to view their team operators' cooperations
CREATE POLICY "Managers can view team cooperations"
ON public.cooperations
FOR SELECT
TO public
USING (is_manager_of(auth.uid(), user_id));

-- Allow managers to view their team operators' cooperation_changes
CREATE POLICY "Managers can view team cooperation changes"
ON public.cooperation_changes
FOR SELECT
TO public
USING (is_manager_of(auth.uid(), user_id));
