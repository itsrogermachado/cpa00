import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { fetchAllPages } from '@/lib/fetchAllPages';
import { FinancialPeriod, filterTimestampPeriod } from '@/lib/financialPeriod';

interface CooperationChange {
  user_id: string;
  delta: number;
  created_at: string;
}
const EMPTY_CHANGES: CooperationChange[] = [];

export function useAdminCooperationChanges(period: FinancialPeriod) {
  const { user, isAdmin, isLoading: authLoading } = useAuth();
  const query = useQuery({
    queryKey: ['admin-cooperation-changes', user?.id],
    enabled: !!user && isAdmin && !authLoading,
    queryFn: ({ signal }) => fetchAllPages((from, to) => supabase
      .from('cooperation_changes')
      .select('user_id, delta, created_at')
      .order('id')
      .range(from, to)
      .abortSignal(signal)),
  });
  const allChanges = query.data ?? EMPTY_CHANGES;
  const data = useMemo(() => filterTimestampPeriod(allChanges, change => change.created_at, period), [allChanges, period]);
  return { ...query, data };
}
