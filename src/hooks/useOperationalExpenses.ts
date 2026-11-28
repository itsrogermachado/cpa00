import { useState, useEffect, useMemo, useRef } from 'react';
import { format } from 'date-fns';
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
  const today = format(new Date(), 'yyyy-MM-dd');
  return expense.expense_date <= today;
}

export function useOperationalExpenses(dateRange?: { start: Date; end: Date }) {
  const [expenses, setExpenses] = useState<OperationalExpense[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const { user } = useAuth();
  const requestId = useRef(0);

  const fetchExpenses = async () => {
    if (!user) return;
    const currentRequest = ++requestId.current;
    setIsLoading(true);

    try {
      const all = await fetchAllPages((from, to) => {
        let query = supabase
          .from('operational_expenses')
          .select('*, category:expense_categories(id, name, color)')
          .eq('user_id', user.id)
          .order('expense_date', { ascending: false })
          .order('created_at', { ascending: false })
          .order('id', { ascending: false });

        if (dateRange) {
          query = query
            .gte('expense_date', format(dateRange.start, 'yyyy-MM-dd'))
            .lte('expense_date', format(dateRange.end, 'yyyy-MM-dd'));
        }
        return query.range(from, to);
      });
      if (currentRequest === requestId.current) setExpenses(all as OperationalExpense[]);
    } catch (error) {
      console.error('Error fetching operational expenses:', error);
    } finally {
      if (currentRequest === requestId.current) setIsLoading(false);
    }
  };

  const createExpense = async (expense: { category_id: string; description: string; amount: number; expense_date: string }) => {
    if (!user) return { error: new Error('Não autenticado') };
    const { error } = await supabase
      .from('operational_expenses')
      .insert({ ...expense, user_id: user.id });
    if (!error) fetchExpenses();
    return { error };
  };

  const updateExpense = async (id: string, expense: Partial<OperationalExpense>) => {
    const { error } = await supabase
      .from('operational_expenses')
      .update(expense)
      .eq('id', id);
    if (!error) fetchExpenses();
    return { error };
  };

  const deleteExpense = async (id: string) => {
    const { error } = await supabase
      .from('operational_expenses')
      .delete()
      .eq('id', id);
    if (!error) fetchExpenses();
    return { error };
  };

  useEffect(() => {
    if (user) fetchExpenses();
    return () => { requestId.current += 1; };
  }, [user, dateRange]);

  const effectiveExpenses = useMemo(() => {
    const today = format(new Date(), 'yyyy-MM-dd');
    return expenses.filter(e => e.expense_date <= today);
  }, [expenses]);

  const total = useMemo(() => effectiveExpenses.reduce((s, e) => s + Number(e.amount), 0), [effectiveExpenses]);

  return { expenses, effectiveExpenses, total, isLoading, createExpense, updateExpense, deleteExpense, refetch: fetchExpenses };
}
