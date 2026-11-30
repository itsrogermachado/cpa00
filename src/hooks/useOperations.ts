import { useEffect, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { FinancialPeriod, filterByPeriod, periodBounds } from '@/lib/financialPeriod';
import { fetchAllPages } from '@/lib/fetchAllPages';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

export interface Operation {
  id: string;
  user_id: string;
  method_id: string | null;
  invested_amount: number;
  return_amount: number;
  operation_date: string;
  notes: string | null;
  created_at: string;
  method?: {
    id: string;
    name: string;
    color: string;
  };
}

export interface OperationMethod {
  id: string;
  name: string;
  color: string;
  created_by?: string | null;
}

const EMPTY_OPERATIONS: Operation[] = [];
const EMPTY_METHODS: OperationMethod[] = [];

export function useOperations(dateRange?: FinancialPeriod, userId?: string, showAll?: boolean) {
  const { user, isAdmin, isLoading: authLoading } = useAuth();
  const queryClient = useQueryClient();
  const actorId = user?.id;
  const scope = showAll && isAdmin ? 'all' : (isAdmin && userId ? userId : actorId);
  const enabled = !!actorId && !authLoading;
  const { start, end } = periodBounds(dateRange);

  const methodsQuery = useQuery({
    queryKey: ['operation-methods', actorId],
    enabled,
    queryFn: async ({ signal }) => {
      const { data, error } = await supabase.from('operation_methods').select('*')
        .or(`created_by.eq.${actorId},created_by.is.null`)
        .order('name').abortSignal(signal);
      if (error) throw error;
      return data ?? [];
    },
  });

  const operationsQuery = useQuery({
    queryKey: ['operations', actorId, scope, start, end],
    enabled,
    refetchOnWindowFocus: true,
    queryFn: ({ signal }) => fetchAllPages((from, to) => {
      let query = supabase.from('operations')
        .select('*, method:operation_methods(id, name, color)')
        .order('operation_date', { ascending: false })
        .order('created_at', { ascending: false })
        .order('id', { ascending: false });
      if (scope !== 'all') {
        if (!scope) return Promise.resolve({ data: [], error: null });
        query = query.eq('user_id', scope);
      }
      if (start) query = query.gte('operation_date', start);
      if (end) query = query.lte('operation_date', end);
      return query.range(from, to).abortSignal(signal);
    }),
  });

  const invalidateOperations = () => {
    void queryClient.invalidateQueries({ queryKey: ['operations', actorId] });
    void queryClient.invalidateQueries({ queryKey: ['financial-summary', actorId] });
  };
  const fetchMethods = () => {
    void queryClient.invalidateQueries({ queryKey: ['operation-methods', actorId] });
    invalidateOperations();
  };

  const createOperation = async (operation: {
    method_id: string;
    invested_amount: number;
    return_amount: number;
    operation_date: string;
    notes?: string;
  }) => {
    if (!user) return { error: new Error('Usuário não autenticado') };

    const { error } = await supabase
      .from('operations')
      .insert({
        ...operation,
        user_id: user.id,
      });

    if (!error) {
      invalidateOperations();
    }

    return { error };
  };

  const updateOperation = async (id: string, operation: Partial<Operation>) => {
    const { error } = await supabase
      .from('operations')
      .update(operation)
      .eq('id', id);

    if (!error) {
      invalidateOperations();
    }

    return { error };
  };

  const deleteOperation = async (id: string) => {
    const { error } = await supabase
      .from('operations')
      .delete()
      .eq('id', id);

    if (!error) {
      invalidateOperations();
    }

    return { error };
  };

  const createMethod = async (method: { name: string; color: string }) => {
    if (!user) return { error: new Error('Usuário não autenticado') };

    const { error } = await supabase
      .from('operation_methods')
      .insert({
        ...method,
        created_by: user.id,
      });

    if (!error) {
      fetchMethods();
    }

    return { error };
  };

  const deleteMethod = async (methodId: string) => {
    if (!user) return { error: new Error('Usuário não autenticado') };

    const { error } = await supabase
      .from('operation_methods')
      .delete()
      .eq('id', methodId)
      .eq('created_by', user.id);

    if (!error) {
      fetchMethods();
    }

    return { error };
  };

  useEffect(() => {
    if (!actorId || !scope || !enabled) return;
    let refreshTimer: ReturnType<typeof setTimeout> | null = null;
    const channel = supabase.channel(`operations-realtime:${actorId}:${scope}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'operations' }, payload => {
        const changed = (payload.new as { user_id?: string })?.user_id ?? (payload.old as { user_id?: string })?.user_id;
        // The backend may omit non-key data for DELETE events. Refresh if the owner is unknown.
        if (scope !== 'all' && changed && changed !== scope) return;
        if (refreshTimer) clearTimeout(refreshTimer);
        refreshTimer = setTimeout(() => {
          void queryClient.invalidateQueries({ queryKey: ['operations', actorId] });
          void queryClient.invalidateQueries({ queryKey: ['financial-summary', actorId] });
        }, 250);
      }).subscribe();
    return () => {
      if (refreshTimer) clearTimeout(refreshTimer);
      void supabase.removeChannel(channel);
    };
  }, [actorId, scope, enabled, queryClient]);

  const allOperations = (operationsQuery.data ?? EMPTY_OPERATIONS) as Operation[];
  const operations = useMemo(() => filterByPeriod(allOperations, op => op.operation_date, dateRange), [allOperations, dateRange]);

  return {
    operations,
    allOperations,
    methods: methodsQuery.data ?? EMPTY_METHODS,
    isLoading: authLoading || operationsQuery.isLoading,
    isFetching: operationsQuery.isFetching,
    isError: operationsQuery.isError,
    methodsError: methodsQuery.isError,
    createOperation,
    updateOperation,
    deleteOperation,
    createMethod,
    deleteMethod,
    refetch: operationsQuery.refetch,
  };
}

