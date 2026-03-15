-- Add type column to cooperations table (default 'coop' for existing records)
ALTER TABLE public.cooperations 
ADD COLUMN type text NOT NULL DEFAULT 'coop';

-- Add comment for clarity
COMMENT ON COLUMN public.cooperations.type IS 'Type of record: coop or cpa';