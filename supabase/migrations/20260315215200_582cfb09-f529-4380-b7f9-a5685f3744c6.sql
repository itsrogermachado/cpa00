
-- Drop the view first (depends on store_products)
DROP VIEW IF EXISTS public.store_products_public;

-- Drop store tables (CASCADE handles any remaining FK constraints)
DROP TABLE IF EXISTS public.store_orders CASCADE;
DROP TABLE IF EXISTS public.store_coupons CASCADE;
DROP TABLE IF EXISTS public.store_products CASCADE;
DROP TABLE IF EXISTS public.store_categories CASCADE;
