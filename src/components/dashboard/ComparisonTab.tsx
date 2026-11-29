import { useState, useMemo } from 'react';
import type { Operation } from '@/hooks/useOperations';
import type { Expense } from '@/hooks/useExpenses';
import type { OperationalExpense } from '@/hooks/useOperationalExpenses';
import { useFinancialSummary } from '@/hooks/useFinancialSummary';
import { businessDate, FinancialPeriod } from '@/lib/financialPeriod';
import { useMonthlyComparison } from '@/hooks/useMonthlyComparison';
import { MonthlyComparisonChart } from './MonthlyComparisonChart';
import { TrendLineChart } from './TrendLineChart';
import { MonthlyStatsTable } from './MonthlyStatsTable';
import { StatsCard } from './StatsCard';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { TrendingUp, Calendar, Trophy, BarChart3 } from 'lucide-react';

interface ComparisonTabProps {
  operations: Operation[];
  expenses: Expense[];
  operationalExpenses: OperationalExpense[];
  coopChanges: { delta: number; created_at: string }[];
  isLoading: boolean;
  isError: boolean;
}

export function ComparisonTab({ operations, expenses, operationalExpenses, coopChanges, isLoading, isError }: ComparisonTabProps) {
  const [monthsCount, setMonthsCount] = useState(0); // 0 = total

  const totalPeriod: FinancialPeriod = {
    start: new Date(1900, 0, 1),
    end: new Date(),
    allTime: true,
  };
  const allTimeSummary = useFinancialSummary(totalPeriod, false, monthsCount === 0);

  // When monthsCount is 0 (Total), calculate actual months span from earliest data
  const effectiveMonths = useMemo(() => {
    if (monthsCount > 0) return monthsCount;
    const allDates = [
      ...operations.map(op => op.operation_date),
      ...expenses.map(exp => exp.expense_date),
      ...operationalExpenses.map(exp => exp.expense_date),
      ...coopChanges.map(ch => businessDate(new Date(ch.created_at))),
    ];
    if (allDates.length === 0) return 6;
    const earliest = allDates.sort()[0];
    const [year, month] = earliest.split('-').map(Number);
    const earliestDate = new Date(year, month - 1, 1);
    const now = new Date();
    const diff = (now.getFullYear() - earliestDate.getFullYear()) * 12 + (now.getMonth() - earliestDate.getMonth()) + 1;
    return Math.max(diff, 1);
  }, [monthsCount, operations, expenses, operationalExpenses, coopChanges]);

  const { monthlyData, summary } = useMonthlyComparison(operations, expenses, effectiveMonths, coopChanges, operationalExpenses);

  const formatCurrency = (value: number) =>
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);

  if (isError) return <p className="text-sm text-muted-foreground">O comparativo depende do carregamento completo do histórico.</p>;
  if (isLoading) return <p className="text-sm text-muted-foreground">Carregando comparativo…</p>;
  const totalSummary = monthsCount === 0 && !allTimeSummary.isError ? allTimeSummary.data?.[0] : undefined;
  const totalValue = monthsCount === 0
    ? (totalSummary ? formatCurrency(totalSummary.net_profit) : '—')
    : formatCurrency(summary.totalProfit);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-foreground">Comparativo de Períodos</h2>
        <Select value={String(monthsCount)} onValueChange={(v) => setMonthsCount(Number(v))}>
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="Período" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="3">Últimos 3 meses</SelectItem>
            <SelectItem value="6">Últimos 6 meses</SelectItem>
            <SelectItem value="12">Últimos 12 meses</SelectItem>
            <SelectItem value="24">Últimos 24 meses</SelectItem>
            <SelectItem value="0">Total</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatsCard
          title="Média Mensal"
          value={formatCurrency(summary.avgProfit)}
          icon={<BarChart3 className="h-5 w-5 text-muted-foreground" />}
          trend={summary.avgProfit >= 0 ? 'up' : 'down'}
        />
        <StatsCard
          title="Total Acumulado"
          value={totalValue}
          icon={<TrendingUp className="h-5 w-5 text-muted-foreground" />}
          trend={(totalSummary?.net_profit ?? summary.totalProfit) >= 0 ? 'up' : 'down'}
        />
        <StatsCard
          title="Melhor Mês"
          value={summary.bestMonth ? formatCurrency(summary.bestMonth.netBalance) : '-'}
          subtitle={summary.bestMonth?.displayMonth}
          icon={<Trophy className="h-5 w-5 text-warning" />}
        />
        <StatsCard
          title="Meses Analisados"
          value={String(monthlyData.length)}
          icon={<Calendar className="h-5 w-5 text-muted-foreground" />}
        />
      </div>

      {monthsCount === 0 && allTimeSummary.isError && <p role="alert" className="text-sm text-destructive">Não foi possível carregar o total atual. <button type="button" className="underline" onClick={() => void allTimeSummary.refetch()}>Tentar novamente</button></p>}
      {monthsCount === 0 && (totalSummary?.history_mismatches ?? 0) > 0 && (
        <p className="text-xs text-muted-foreground">O total atual usa os registros salvos. Os gráficos mensais refletem os movimentos registrados no histórico.</p>
      )}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <MonthlyComparisonChart data={monthlyData} />
        <TrendLineChart data={monthlyData} trend={summary.trend} />
      </div>

      <MonthlyStatsTable data={monthlyData} />
    </div>
  );
}

