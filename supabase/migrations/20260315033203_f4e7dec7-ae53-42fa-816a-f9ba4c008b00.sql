
-- Add category_id to operational_expenses
ALTER TABLE public.operational_expenses
  ADD COLUMN category_id UUID REFERENCES public.expense_categories(id) ON DELETE SET NULL;
