import { useMemo, useState } from 'react';
import {
  startOfMonth,
  endOfMonth,
  eachDayOfInterval,
  format,
  getDay,
  subMonths,
  addMonths,
  isSameMonth,
  isToday,
} from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { ChevronLeft, ChevronRight, CalendarDays } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { Operation } from '@/hooks/useOperations';
import { Expense } from '@/hooks/useExpenses';
import type { OperationalExpense } from '@/hooks/useOperationalExpenses';
import { businessDate } from '@/lib/financialPeriod';

interface ResultsHeatmapProps {
  month?: Date;
  onMonthChange?: (month: Date) => void;
  isLoading?: boolean;
  isError?: boolean;
  onRetry?: () => void;
  operations: Operation[];
  coopChanges?: Array<{ delta: number; created_at: string }>;
  expenses?: Expense[];
  operationalExpenses?: OperationalExpense[];
}

const weekDays = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];

export function ResultsHeatmap({ month, onMonthChange, isLoading, isError, onRetry, operations, coopChanges = [], expenses = [], operationalExpenses = [] }: ResultsHeatmapProps) {
  const [localMonth, setLocalMonth] = useState(new Date());
  const currentMonth = month ?? localMonth;
  const changeMonth = (next: Date) => {
    setSelectedDay(null);
    if (onMonthChange) onMonthChange(next);
    else setLocalMonth(next);
  };
  const [selectedDay, setSelectedDay] = useState<string | null>(null);

  const formatCurrency = (value: number) =>
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);

  // Group profit by date
  const profitByDate = useMemo(() => {
    const map: Record<string, { profit: number; ops: number; invested: number }> = {};
    
    // 1. Regular operations
    operations.forEach((op) => {
      const d = op.operation_date;
      if (!map[d]) map[d] = { profit: 0, ops: 0, invested: 0 };
      map[d].profit += Number(op.return_amount) - Number(op.invested_amount);
      map[d].ops += 1;
      map[d].invested += Number(op.invested_amount);
    });

    // 2. Cooperation changes (Coop + CPA)
    coopChanges.forEach((change) => {
      const d = businessDate(new Date(change.created_at));
      if (!map[d]) map[d] = { profit: 0, ops: 0, invested: 0 };
      map[d].profit += Number(change.delta);
      // We count a coop change as an "operation" in the heatmap summary
      map[d].ops += 1;
    });

    // 3. Effective personal and operational expenses
    const today = businessDate();
    [...expenses, ...operationalExpenses].forEach((exp) => {
      if (exp.expense_date > today) return;
      const d = exp.expense_date;
      if (!map[d]) map[d] = { profit: 0, ops: 0, invested: 0 };
      map[d].profit -= Number(exp.amount);
      // Expenses are also counted as an "operation" or activity
      map[d].ops += 1;
    });

    return map;
  }, [operations, coopChanges, expenses, operationalExpenses]);

  // Calendar grid
  const calendarDays = useMemo(() => {
    const monthStart = startOfMonth(currentMonth);
    const monthEnd = endOfMonth(currentMonth);
    const days = eachDayOfInterval({ start: monthStart, end: monthEnd });
    return days;
  }, [currentMonth]);

  // Leading empty cells for alignment
  const startDayOfWeek = getDay(startOfMonth(currentMonth));

  const getCellColor = (profit: number | undefined) => {
    if (profit === undefined) return 'bg-muted/20 border-border/10';
    if (profit > 0) return 'bg-success/20 border-success/30 hover:bg-success/30';
    if (profit < 0) return 'bg-destructive/20 border-destructive/30 hover:bg-destructive/30';
    return 'bg-muted/30 border-border/20';
  };

  const selectedData = selectedDay ? profitByDate[selectedDay] : null;

  // Monthly summary
  const monthSummary = useMemo(() => {
    let greenDays = 0;
    let redDays = 0;
    const monthStart = format(startOfMonth(currentMonth), 'yyyy-MM-dd');
    const monthEnd = format(endOfMonth(currentMonth), 'yyyy-MM-dd');

    Object.entries(profitByDate).forEach(([date, data]) => {
      if (date >= monthStart && date <= monthEnd) {
        if (data.profit > 0) greenDays++;
        else if (data.profit < 0) redDays++;
      }
    });
    return { greenDays, redDays };
  }, [profitByDate, currentMonth]);

  return (
    <div className="dash-glass p-0 animate-slide-up-fade animation-delay-400">
      <div className="p-3 sm:p-4 lg:p-5 pb-2 lg:pb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-chart-4/10">
              <CalendarDays className="h-4 w-4 text-chart-4" />
            </div>
            <h3 className="text-sm md:text-base font-semibold text-foreground">
              Calendário de Resultados
            </h3>
          </div>
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="icon"
              className="h-9 w-9 sm:h-7 sm:w-7 hover:bg-muted"
              aria-label="Mês anterior"
              onClick={() => changeMonth(subMonths(currentMonth, 1))}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="text-xs sm:text-sm font-medium text-foreground min-w-[100px] text-center capitalize">
              {format(currentMonth, 'MMMM yyyy', { locale: ptBR })}
            </span>
            <Button
              variant="ghost"
              size="icon"
              className="h-9 w-9 sm:h-7 sm:w-7 hover:bg-muted"
              aria-label="Próximo mês"
              onClick={() => changeMonth(addMonths(currentMonth, 1))}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>

      <div className="px-3 sm:px-4 lg:px-5 pb-3 sm:pb-4 lg:pb-5">
        {isLoading && <p role="status" className="text-xs text-muted-foreground">Carregando resultados…</p>}
        {isError && <p role="alert" className="text-xs text-destructive">Não foi possível carregar os resultados. <Button variant="ghost" size="sm" onClick={onRetry}>Tentar novamente</Button></p>}
        {/* Legend */}
        <div className="flex items-center gap-3 mb-3 text-[10px] text-muted-foreground">
          <div className="flex items-center gap-1">
            <div className="h-3 w-3 rounded-sm bg-success/20 border border-success/30" />
            <span>Green ({monthSummary.greenDays})</span>
          </div>
          <div className="flex items-center gap-1">
            <div className="h-3 w-3 rounded-sm bg-destructive/20 border border-destructive/30" />
            <span>Red ({monthSummary.redDays})</span>
          </div>
          <div className="flex items-center gap-1">
            <div className="h-3 w-3 rounded-sm bg-muted/20 border border-border/10" />
            <span>Sem ops</span>
          </div>
        </div>

        {/* Weekday headers */}
        <div className="grid grid-cols-7 gap-1 mb-1">
          {weekDays.map((d, i) => (
            <div key={i} className="text-center text-[10px] font-medium text-muted-foreground py-1">
              {d}
            </div>
          ))}
        </div>

        {/* Calendar grid */}
        <div className={cn('grid grid-cols-7 gap-1', (isLoading || isError) && 'invisible')} aria-busy={isLoading}>
          {/* Empty cells for alignment */}
          {Array.from({ length: startDayOfWeek }).map((_, i) => (
            <div key={`empty-${i}`} />
          ))}

          {calendarDays.map((day) => {
            const dateStr = format(day, 'yyyy-MM-dd');
            const data = profitByDate[dateStr];
            const isSelected = selectedDay === dateStr;
            const today = isToday(day);

            return (
              <button
                key={dateStr}
                onClick={() => setSelectedDay(isSelected ? null : dateStr)}
                className={cn(
                  'relative aspect-square rounded-md border transition-all duration-200 flex items-center justify-center text-xs font-medium',
                  getCellColor(data?.profit),
                  isSelected && 'ring-2 ring-primary ring-offset-1 ring-offset-background',
                  today && 'ring-1 ring-gold/50',
                  'hover:scale-105'
                )}
              >
                <span
                  className={cn(
                    'text-[10px] sm:text-xs',
                    data
                      ? data.profit > 0
                        ? 'text-success font-semibold'
                        : data.profit < 0
                          ? 'text-destructive font-semibold'
                          : 'text-muted-foreground'
                      : 'text-muted-foreground/50'
                  )}
                >
                  {format(day, 'd')}
                </span>
              </button>
            );
          })}
        </div>

        {/* Selected day detail */}
        {!isLoading && !isError && selectedDay && selectedData && (
          <div className="mt-3 p-3 rounded-xl bg-muted/20 border border-border/20 animate-scale-in">
            <div className="flex items-center justify-between">
              <span className="text-xs text-muted-foreground">
                {format(new Date(selectedDay + 'T12:00:00'), "dd 'de' MMMM", { locale: ptBR })}
              </span>
              <span className="text-xs text-muted-foreground">
                {selectedData.ops} {selectedData.ops === 1 ? 'operação' : 'operações'}
              </span>
            </div>
            <div className="flex items-center justify-between mt-1">
              <span className="text-sm text-muted-foreground">Resultado:</span>
              <span
                className={cn(
                  'text-sm font-bold',
                  selectedData.profit >= 0 ? 'text-success' : 'text-destructive'
                )}
              >
                {formatCurrency(selectedData.profit)}
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

