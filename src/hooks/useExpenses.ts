import { useEffect, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { businessDate, FinancialPeriod, filterByPeriod, periodBounds } from '@/lib/financialPeriod';
import { fetchAllPages } from '@/lib/fetchAllPages';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

export interface Expense {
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

export interface ExpenseCategory {
  id: string;
  name: string;
  color: string;
}

// Helper function to check if an expense is effective (date <= today)
export function isExpenseEffective(expense: Expense): boolean {
  const today = businessDate();
  return expense.expense_date <= today;
}

const EMPTY_EXPENSES: Expense[] = [];
const EMPTY_CATEGORIES: ExpenseCategory[] = [];

export function useExpenses(dateRange?: FinancialPeriod, userId?: string, showAll?: boolean) {
  const { user, isAdmin, isLoading: authLoading } = useAuth();
  const queryClient = useQueryClient();
  const actorId = user?.id;
  const scope = showAll && isAdmin ? 'all' : (isAdmin && userId ? userId : actorId);
  const today = businessDate();
  const enabled = !!actorId && !authLoading;
  const { start, end } = periodBounds(dateRange);

  const categoriesQuery = useQuery({
    queryKey: ['expense-categories', actorId],
    enabled,
    queryFn: async ({ signal }) => {
      if (!actorId) return [];
      const { data, error } = await supabase.from('expense_categories').select('*')
        .eq('user_id', actorId).order('name').abortSignal(signal);
      if (error) throw error;
      return data ?? [];
    },
  });

  const expensesQuery = useQuery({
    queryKey: ['expenses', actorId, scope, start, end],
    enabled,
    refetchOnWindowFocus: true,
    queryFn: ({ signal }) => fetchAllPages((from, to) => {
      let query = supabase.from('expenses')
        .select('*, category:expense_categories(id, name, color)')
        .order('expense_date', { ascending: false })
        .order('created_at', { ascending: false })
        .order('id', { ascending: false });
      if (scope !== 'all') {
        if (!scope) return Promise.resolve({ data: [], error: null });
        query = query.eq('user_id', scope);
      }
      if (start) query = query.gte('expense_date', start);
      if (end) query = query.lte('expense_date', end);
      return query.range(from, to).abortSignal(signal);
    }),
  });

  // When the complete personal history is already loaded, derive upcoming
  // expenses from it and avoid making a second request.
  const deriveUpcoming = scope === actorId && !start && !end;
  const upcomingQuery = useQuery({
    queryKey: ['upcoming-expenses', actorId, today],
    enabled: enabled && !deriveUpcoming && !showAll,
    queryFn: ({ signal }) => {
      if (!actorId) return [];
      return fetchAllPages((from, to) => supabase.from('expenses')
      .select('*, category:expense_categories(id, name, color)')
      .eq('user_id', actorId).gt('expense_date', today)
      .order('expense_date').order('id').range(from,to).abortSignal(signal));
    },
  });

  const fetchCategories = () => {
    void queryClient.invalidateQueries({ queryKey: ['expense-categories', actorId] });
    void queryClient.invalidateQueries({ queryKey: ['expenses', actorId] });
    void queryClient.invalidateQueries({ queryKey: ['financial-summary', actorId] });
    void queryClient.invalidateQueries({ queryKey: ['upcoming-expenses', actorId] });
    void queryClient.invalidateQueries({ queryKey: ['operational-expenses', actorId] });
  };
  const invalidateExpenses = () => {
    void queryClient.invalidateQueries({ queryKey: ['expenses', actorId] });
    void queryClient.invalidateQueries({ queryKey: ['financial-summary', actorId] });
    void queryClient.invalidateQueries({ queryKey: ['upcoming-expenses', actorId] });
  };

  const createCategory = async (name: string, color: string) => {
    if (!user) return { error: new Error('Não autenticado') };
    const { error } = await supabase
      .from('expense_categories')
      .insert({ name, color, user_id: user.id });
    if (!error) fetchCategories();
    return { error };
  };

  const updateCategory = async (id: string, name: string, color: string) => {
    const { error } = await supabase
      .from('expense_categories')
      .update({ name, color })
      .eq('id', id);
    if (!error) fetchCategories();
    return { error };
  };

  const deleteCategory = async (id: string) => {
    const { error } = await supabase
      .from('expense_categories')
      .delete()
      .eq('id', id);
    if (!error) fetchCategories();
    return { error };
  };

  const createExpense = async (expense: {
    category_id: string;
    description: string;
    amount: number;
    expense_date: string;
  }) => {
    if (!user) return { error: new Error('Usuário não autenticado') };

    const { error } = await supabase
      .from('expenses')
      .insert({
        ...expense,
        user_id: user.id,
      });

    if (!error) {
      invalidateExpenses();
    }

    return { error };
  };

  const updateExpense = async (id: string, expense: Partial<Expense>) => {
    const { error } = await supabase
      .from('expenses')
      .update(expense)
      .eq('id', id);

    if (!error) {
      invalidateExpenses();
    }

    return { error };
  };

  const deleteExpense = async (id: string) => {
    const { error } = await supabase
      .from('expenses')
      .delete()
      .eq('id', id);

    if (!error) {
      invalidateExpenses();
    }

    return { error };
  };

  useEffect(() => {
    if (!actorId || !scope || !enabled) return;
    let refreshTimer: ReturnType<typeof setTimeout> | null = null;
    const channel = supabase.channel(`expenses-realtime:${actorId}:${scope}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'expenses' }, payload => {
        const changed = (payload.new as { user_id?: string })?.user_id ?? (payload.old as { user_id?: string })?.user_id;
        if (scope !== 'all' && changed && changed !== scope) return;
        if (refreshTimer) clearTimeout(refreshTimer);
        refreshTimer = setTimeout(() => {
          void queryClient.invalidateQueries({ queryKey: ['expenses', actorId] });
          void queryClient.invalidateQueries({ queryKey: ['financial-summary', actorId] });
          void queryClient.invalidateQueries({ queryKey: ['upcoming-expenses', actorId] });
        }, 250);
      }).subscribe();
    return () => {
      if (refreshTimer) clearTimeout(refreshTimer);
      void supabase.removeChannel(channel);
    };
  }, [actorId, scope, enabled, queryClient]);

  const allExpenses = (expensesQuery.data ?? EMPTY_EXPENSES) as Expense[];
  const expenses = useMemo(() => filterByPeriod(allExpenses, exp => exp.expense_date, dateRange), [allExpenses, dateRange]);
  const upcomingExpenses = useMemo(() => deriveUpcoming
    ? allExpenses.filter(e => e.expense_date > today).sort((a,b) => a.expense_date.localeCompare(b.expense_date))
    : (upcomingQuery.data ?? EMPTY_EXPENSES) as Expense[],
  [deriveUpcoming, allExpenses, today, upcomingQuery.data]);

  // Filter only effective expenses (date <= today) for calculations
  const effectiveExpenses = useMemo(() => 
    expenses.filter(isExpenseEffective), 
    [expenses, today]
  );

  return {
    expenses,
    allExpenses,
    effectiveExpenses,
    upcomingExpenses,
    categories: categoriesQuery.data ?? EMPTY_CATEGORIES,
    isLoading: authLoading || expensesQuery.isLoading,
    isFetching: expensesQuery.isFetching,
    isError: expensesQuery.isError,
    categoriesError: categoriesQuery.isError,
    createExpense,
    updateExpense,
    deleteExpense,
    createCategory,
    updateCategory,
    deleteCategory,
    refetch: expensesQuery.refetch,
  };
}

