import { useEffect, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { businessDate, FinancialPeriod, filterByPeriod, periodBounds } from '@/lib/financialPeriod';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { fetchAllPages } from '@/lib/fetchAllPages';

export interface OperationalExpense {
  id: string;
  user_id: string;
  category_id: string | null;
  description: string;
  amount: number;
  expense_date: string;
  created_at: string;
  category?: {
    id: string;
    name: string;
    color: string;
  };
}

export function isOpExpenseEffective(expense: OperationalExpense): boolean {
  const today = businessDate();
  return expense.expense_date <= today;
}

const EMPTY_EXPENSES: OperationalExpense[] = [];

export function useOperationalExpenses(dateRange?: FinancialPeriod) {
  const { user, isLoading: authLoading } = useAuth();
  const actorId = user?.id;
  const queryClient = useQueryClient();
  const today = businessDate();
  const { start, end } = periodBounds(dateRange);
  const expensesQuery = useQuery({
    queryKey: ['operational-expenses', actorId, start, end],
    enabled: !!actorId && !authLoading,
    refetchOnWindowFocus: true,
    queryFn: ({ signal }) => fetchAllPages((from, to) => {
      if (!actorId) return Promise.resolve({ data: [], error: null });
      let query = supabase.from('operational_expenses')
        .select('*, category:expense_categories(id, name, color)')
        .eq('user_id', actorId)
        .order('expense_date', { ascending: false })
        .order('created_at', { ascending: false })
        .order('id', { ascending: false });
      if (start) query = query.gte('expense_date', start);
      if (end) query = query.lte('expense_date', end);
      return query.range(from, to).abortSignal(signal);
    }),
  });
  const allExpenses = (expensesQuery.data ?? EMPTY_EXPENSES) as OperationalExpense[];
  const expenses = useMemo(() => filterByPeriod(allExpenses, exp => exp.expense_date, dateRange), [allExpenses, dateRange]);
  const invalidateExpenses = () => {
    void queryClient.invalidateQueries({ queryKey: ['operational-expenses', actorId] });
    void queryClient.invalidateQueries({ queryKey: ['financial-summary', actorId] });
  };

  const createExpense = async (expense: { category_id: string; description: string; amount: number; expense_date: string }) => {
    if (!user) return { error: new Error('Não autenticado') };
    const { error } = await supabase
      .from('operational_expenses')
      .insert({ ...expense, user_id: user.id });
    if (!error) invalidateExpenses();
    return { error };
  };

  const updateExpense = async (id: string, expense: Partial<OperationalExpense>) => {
    const { error } = await supabase
      .from('operational_expenses')
      .update(expense)
      .eq('id', id);
    if (!error) invalidateExpenses();
    return { error };
  };

  const deleteExpense = async (id: string) => {
    const { error } = await supabase
      .from('operational_expenses')
      .delete()
      .eq('id', id);
    if (!error) invalidateExpenses();
    return { error };
  };

  useEffect(() => {
    if (!actorId || authLoading) return;
    let refreshTimer: ReturnType<typeof setTimeout> | null = null;
    const channel = supabase.channel(`operational-expenses-realtime:${actorId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'operational_expenses' }, payload => {
        const changed = (payload.new as { user_id?: string })?.user_id ?? (payload.old as { user_id?: string })?.user_id;
        if (changed && changed !== actorId) return;
        if (refreshTimer) clearTimeout(refreshTimer);
        refreshTimer = setTimeout(() => {
          void queryClient.invalidateQueries({ queryKey: ['operational-expenses', actorId] });
          void queryClient.invalidateQueries({ queryKey: ['financial-summary', actorId] });
        }, 250);
      }).subscribe();
    return () => {
      if (refreshTimer) clearTimeout(refreshTimer);
      void supabase.removeChannel(channel);
    };
  }, [actorId, authLoading, queryClient]);

  const effectiveExpenses = useMemo(() => {
    return expenses.filter(e => e.expense_date <= today);
  }, [expenses, today]);

  const total = useMemo(() => effectiveExpenses.reduce((s, e) => s + Number(e.amount), 0), [effectiveExpenses]);

  return { expenses, allExpenses, effectiveExpenses, total, isLoading: authLoading || expensesQuery.isLoading, isFetching: expensesQuery.isFetching, isError: expensesQuery.isError, createExpense, updateExpense, deleteExpense, refetch: expensesQuery.refetch };
}

