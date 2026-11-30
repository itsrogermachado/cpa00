import { useQuery } from '@tanstack/react-query';
import { format, subDays } from 'date-fns';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { fetchAllPages } from '@/lib/fetchAllPages';

const EMPTY_ACTIVITY: Array<{ operation_date: string; invested_amount: number; return_amount: number }> = [];

export function useOperationActivity() {
  const { user, isLoading } = useAuth();
  const actorId = user?.id;
  const today = format(new Date(), 'yyyy-MM-dd');
  const start = format(subDays(new Date(), 364), 'yyyy-MM-dd');
  const activity = useQuery({
    queryKey: ['operations', actorId, 'activity', start, today],
    enabled: !!actorId && !isLoading,
    queryFn: ({ signal }) => {
      if (!actorId) return EMPTY_ACTIVITY;
      return fetchAllPages((from, to) => supabase.from('operations')
        .select('operation_date, invested_amount, return_amount')
        .eq('user_id', actorId).gte('operation_date', start).lte('operation_date', today)
        .order('operation_date', { ascending: false }).order('id')
        .range(from, to).abortSignal(signal));
    },
  });
  const existence = useQuery({
    queryKey: ['operations', actorId, 'exists'],
    enabled: !!actorId && !isLoading,
    queryFn: async ({ signal }) => {
      if (!actorId) return false;
      const { data, error } = await supabase.from('operations').select('id')
        .eq('user_id', actorId).limit(1).abortSignal(signal);
      if (error) throw error;
      return (data?.length ?? 0) > 0;
    },
  });
  return { operations: activity.data ?? EMPTY_ACTIVITY, isNewUser: existence.data === false };
}