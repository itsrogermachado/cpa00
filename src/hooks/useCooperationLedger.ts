import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { fetchAllPages } from '@/lib/fetchAllPages';
import type { Tables } from '@/integrations/supabase/types';

const EMPTY_LEDGER: Tables<'cooperation_changes'>[] = [];

export function useCooperationLedger() {
  const { user, isLoading: authLoading } = useAuth();
  const query = useQuery({
    queryKey: ['cooperation-changes', user?.id],
    enabled: !!user && !authLoading,
    queryFn: ({ signal }) => fetchAllPages((from, to) => supabase
      .from('cooperation_changes')
      .select('*')
      .eq('user_id', user!.id)
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
      .range(from, to)
      .abortSignal(signal)),
  });
  return { ...query, data: query.data ?? EMPTY_LEDGER };
}
