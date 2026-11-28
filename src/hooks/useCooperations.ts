import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { fetchAllPages } from '@/lib/fetchAllPages';
import type { Tables } from '@/integrations/supabase/types';

const EMPTY_COOPERATIONS: Tables<'cooperations'>[] = [];

export function useCooperations() {
  const { user, isLoading: authLoading } = useAuth();
  const query = useQuery({
    queryKey: ['cooperations', user?.id],
    enabled: !!user && !authLoading,
    queryFn: ({ signal }) => fetchAllPages((from, to) => supabase
      .from('cooperations')
      .select('*')
      .eq('user_id', user!.id)
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
      .range(from, to)
      .abortSignal(signal)),
  });
  return { ...query, data: query.data ?? EMPTY_COOPERATIONS };
}
