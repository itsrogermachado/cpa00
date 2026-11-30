import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { fetchAllPages } from '@/lib/fetchAllPages';
import type { Tables } from '@/integrations/supabase/types';
import { FinancialPeriod, periodBounds } from '@/lib/financialPeriod';

const EMPTY_LEDGER: Tables<'cooperation_changes'>[] = [];

export function useCooperationLedger(period?: FinancialPeriod) {
  const { user, isLoading: authLoading } = useAuth();
  const actorId = user?.id;
  const { start, end } = periodBounds(period);
  const query = useQuery({
    queryKey: ['cooperation-changes', actorId, start, end],
    enabled: !!user && !authLoading,
    queryFn: ({ signal }) => fetchAllPages((from, to) => {
      if (!actorId) return Promise.resolve({ data: [], error: null });
      let request = supabase.from('cooperation_changes').select('*')
        .eq('user_id', actorId).order('created_at', { ascending: false }).order('id', { ascending: false });
      // O dia financeiro usa São Paulo (UTC−3), inclusive nas bordas do período.
      if (start) request = request.gte('created_at', `${start}T00:00:00-03:00`);
      if (end) request = request.lte('created_at', `${end}T23:59:59.999999-03:00`);
      return request.range(from, to).abortSignal(signal);
    }),
  });
  return { ...query, data: query.data ?? EMPTY_LEDGER };
}
