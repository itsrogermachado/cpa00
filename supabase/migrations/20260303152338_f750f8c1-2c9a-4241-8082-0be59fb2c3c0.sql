-- Add user_id to expense_categories to make them per-user
ALTER TABLE public.expense_categories 
ADD COLUMN user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE;

-- Drop existing RLS policy
DROP POLICY IF EXISTS "Authenticated users can view categories" ON public.expense_categories;

-- Create new RLS policies for per-user categories
CREATE POLICY "Users can view their own categories"
ON public.expense_categories
FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own categories"
ON public.expense_categories
FOR INSERT
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own categories"
ON public.expense_categories
FOR UPDATE
USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own categories"
ON public.expense_categories
FOR DELETE
USING (auth.uid() = user_id);

-- Admins can also view all categories (for admin tabs)
CREATE POLICY "Admins can view all categories"
ON public.expense_categories
FOR SELECT
USING (has_role(auth.uid(), 'admin'::app_role));