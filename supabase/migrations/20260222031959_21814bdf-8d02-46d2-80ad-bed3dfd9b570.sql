-- Allow anonymous users to view active, non-hidden products (needed for landing page store)
CREATE POLICY "Anyone can view active non-hidden products"
ON public.store_products
FOR SELECT
USING (status = 'active' AND is_hidden IS NOT TRUE);