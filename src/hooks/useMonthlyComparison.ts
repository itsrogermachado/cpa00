import { useMemo } from 'react';
import { format, subMonths } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Operation } from './useOperations';
import { Expense, isExpenseEffective } from './useExpenses';

export interface MonthlyData {
  month: string;
  displayMonth: string;
  operationsCount: number;
  totalInvested: number;
  totalReturn: number;
  profit: number;
  totalExpenses: number;
  netBalance: number;
  profitVariation: number | null;
}

export function useMonthlyComparison(
  operations: Operation[],
  expenses: Expense[],
  monthsCount: number = 6
) {
  const monthlyData = useMemo(() => {
    const months: MonthlyData[] = [];
    const now = new Date();

    const byMonth = new Map<string, { count: number; invested: number; returned: number; expenses: number }>();
    const monthGroup = (key: string) => {
      let group = byMonth.get(key);
      if (!group) {
        group = { count: 0, invested: 0, returned: 0, expenses: 0 };
        byMonth.set(key, group);
      }
      return group;
    };
    for (const op of operations) {
      const group = monthGroup(op.operation_date.slice(0, 7));
      group.count++;
      group.invested += Number(op.invested_amount);
      group.returned += Number(op.return_amount);
    }
    for (const expense of expenses) {
      if (isExpenseEffective(expense)) monthGroup(expense.expense_date.slice(0, 7)).expenses += Number(expense.amount);
    }
    for (let i = monthsCount - 1; i >= 0; i--) {
      const monthDate = subMonths(now, i);
      const monthKey = format(monthDate, 'yyyy-MM');
      const displayMonth = format(monthDate, 'MMM/yy', { locale: ptBR });
      const group = monthGroup(monthKey);
      const totalInvested = group.invested;
      const totalReturn = group.returned;
      const profit = totalReturn - totalInvested;
      const totalExpenses = group.expenses;
      const netBalance = profit - totalExpenses;

      months.push({
        month: monthKey,
        displayMonth,
        operationsCount: group.count,
        totalInvested,
        totalReturn,
        profit,
        totalExpenses,
        netBalance,
        profitVariation: null,
      });
    }

    // Calculate variations
    for (let i = 1; i < months.length; i++) {
      const prevProfit = months[i - 1].profit;
      const currProfit = months[i].profit;
      if (prevProfit !== 0) {
        months[i].profitVariation = ((currProfit - prevProfit) / Math.abs(prevProfit)) * 100;
      } else if (currProfit !== 0) {
        months[i].profitVariation = 100;
      }
    }

    return months;
  }, [operations, expenses, monthsCount]);

  const summary = useMemo(() => {
    if (monthlyData.length === 0) {
      return {
        avgProfit: 0,
        totalProfit: 0,
        bestMonth: null as MonthlyData | null,
        worstMonth: null as MonthlyData | null,
        trend: 'stable' as 'up' | 'down' | 'stable',
      };
    }

    const totalProfit = monthlyData.reduce((sum, m) => sum + m.netBalance, 0);
    const avgProfit = totalProfit / monthlyData.length;

    const sortedByProfit = [...monthlyData].sort((a, b) => b.netBalance - a.netBalance);
    const bestMonth = sortedByProfit[0];
    const worstMonth = sortedByProfit[sortedByProfit.length - 1];

    // Calculate trend using last 3 months
    const recentMonths = monthlyData.slice(-3);
    let trend: 'up' | 'down' | 'stable' = 'stable';
    if (recentMonths.length >= 2) {
      const firstHalf = recentMonths.slice(0, Math.ceil(recentMonths.length / 2));
      const secondHalf = recentMonths.slice(Math.ceil(recentMonths.length / 2));
      const firstAvg = firstHalf.reduce((s, m) => s + m.netBalance, 0) / firstHalf.length;
      const secondAvg = secondHalf.reduce((s, m) => s + m.netBalance, 0) / secondHalf.length;
      
      if (secondAvg > firstAvg * 1.1) trend = 'up';
      else if (secondAvg < firstAvg * 0.9) trend = 'down';
    }

    return { avgProfit, totalProfit, bestMonth, worstMonth, trend };
  }, [monthlyData]);

  return { monthlyData, summary };
}

