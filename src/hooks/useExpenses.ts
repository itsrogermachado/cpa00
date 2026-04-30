import { useState, useEffect, useMemo } from 'react';
import { format } from 'date-fns';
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
  const today = format(new Date(), 'yyyy-MM-dd');
  return expense.expense_date <= today;
}

export function useExpenses(dateRange?: { start: Date; end: Date }, userId?: string, showAll?: boolean) {
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [upcomingExpenses, setUpcomingExpenses] = useState<Expense[]>([]);
  const [categories, setCategories] = useState<ExpenseCategory[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const { user, isAdmin, isLoading: authLoading } = useAuth();

  const fetchCategories = async () => {
    if (!user) return;
    const { data, error } = await supabase
      .from('expense_categories')
      .select('*')
      .eq('user_id', user.id)
      .order('name');
    
    if (!error && data) {
      setCategories(data);
    }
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

  // Backend queries default to a max of 1000 rows. We page results to avoid
  // incorrect totals in Global/Admin views.
  const PAGE_SIZE = 1000;

  const fetchExpenses = async () => {
    // If showAll is requested but auth is still loading, wait
    if (showAll && authLoading) {
      return;
    }
    
    const buildQuery = () => {
      let query = supabase
        .from('expenses')
        .select(`
          *,
          category:expense_categories(id, name, color)
        `)
        // Deterministic ordering prevents page drift when using .range()
        .order('expense_date', { ascending: false })
        .order('created_at', { ascending: false })
        .order('id', { ascending: false });

      // If showAll is true and user is admin, don't filter (global view)
      if (showAll && isAdmin) {
        // No user_id filter - admin sees all expenses
      } else if (userId && isAdmin) {
        // Admin viewing specific user
        query = query.eq('user_id', userId);
      } else if (user) {
        // Any user (including admin) viewing their own data
        query = query.eq('user_id', user.id);
      }

      if (dateRange) {
        query = query
          .gte('expense_date', format(dateRange.start, 'yyyy-MM-dd'))
          .lte('expense_date', format(dateRange.end, 'yyyy-MM-dd'));
      }

      return query;
    };

    setIsLoading(true);

    const all: Expense[] = [];
    let from = 0;
    let hadError = false;

    while (true) {
      const { data, error } = await buildQuery().range(from, from + PAGE_SIZE - 1);
      if (error) {
        hadError = true;
        break;
      }

      const page = (data ?? []) as Expense[];
      all.push(...page);

      if (page.length < PAGE_SIZE) break;
      from += PAGE_SIZE;
    }

    // If there was an error, keep the previous state to avoid blank UI.
    if (!hadError) setExpenses(all);
    
    setIsLoading(false);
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
      fetchExpenses();
    }

    return { error };
  };

  const updateExpense = async (id: string, expense: Partial<Expense>) => {
    const { error } = await supabase
      .from('expenses')
      .update(expense)
      .eq('id', id);

    if (!error) {
      fetchExpenses();
    }

    return { error };
  };

  const deleteExpense = async (id: string) => {
    const { error } = await supabase
      .from('expenses')
      .delete()
      .eq('id', id);

    if (!error) {
      fetchExpenses();
    }

    return { error };
  };

  const fetchUpcomingExpenses = async () => {
    if (!user) return;
    
    const today = format(new Date(), 'yyyy-MM-dd');
    
    const { data, error } = await supabase
      .from('expenses')
      .select(`*, category:expense_categories(id, name, color)`)
      .eq('user_id', user.id)
      .gt('expense_date', today)
      .order('expense_date', { ascending: true });

    if (!error && data) {
      setUpcomingExpenses(data);
    }
  };

  useEffect(() => {
    if (user) fetchCategories();
  }, [user]);

  useEffect(() => {
    if (user && (!showAll || !authLoading)) {
      fetchExpenses();
      fetchUpcomingExpenses();
    }
  }, [user, dateRange, userId, isAdmin, showAll, authLoading]);

  useEffect(() => {
    if (!user || (showAll && authLoading)) return;

    let refreshTimer: ReturnType<typeof setTimeout> | null = null;

    const scheduleRefetch = (changedUserId?: string) => {
      if (showAll && isAdmin) {
        // admin-global: always refresh
      } else if (userId && isAdmin) {
        if (changedUserId && changedUserId !== userId) return;
      } else if (changedUserId && changedUserId !== user.id) {
        return;
      }

      if (refreshTimer) clearTimeout(refreshTimer);
      refreshTimer = setTimeout(() => {
        fetchExpenses();
        fetchUpcomingExpenses();
      }, 250);
    };

    const channel = supabase
      .channel(`expenses-realtime:${showAll && isAdmin ? 'all' : userId ?? user.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'expenses' }, (payload) => {
        const newUserId = (payload.new as { user_id?: string } | null)?.user_id;
        const oldUserId = (payload.old as { user_id?: string } | null)?.user_id;
        scheduleRefetch(newUserId ?? oldUserId);
      })
      .subscribe();

    return () => {
      if (refreshTimer) clearTimeout(refreshTimer);
      supabase.removeChannel(channel);
    };
  }, [user, isAdmin, showAll, userId, authLoading]);

  // Filter only effective expenses (date <= today) for calculations
  const effectiveExpenses = useMemo(() => 
    expenses.filter(isExpenseEffective), 
    [expenses]
  );

  return {
    expenses,
    effectiveExpenses,
    upcomingExpenses,
    categories,
    isLoading,
    createExpense,
    updateExpense,
    deleteExpense,
    createCategory,
    updateCategory,
    deleteCategory,
    refetch: fetchExpenses,
  };
}
