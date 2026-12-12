import { endOfMonth, startOfMonth, startOfWeek } from 'date-fns';
import type { FinancialPeriod } from './financialPeriod';

// Calendário e metas têm períodos próprios; o filtro das tabelas não deve cortá-los.
export function dashboardReadPeriod(selected: FinancialPeriod, calendarMonth: Date, comparison: boolean, today = new Date()): FinancialPeriod | undefined {
  if (comparison) return undefined;
  return {
    start: new Date(Math.min(startOfWeek(today, { weekStartsOn: 0 }).getTime(), startOfMonth(today).getTime(), startOfMonth(calendarMonth).getTime(), selected.start.getTime())),
    end: new Date(Math.max(endOfMonth(today).getTime(), endOfMonth(calendarMonth).getTime(), selected.end.getTime())),
    allTime: selected.allTime,
  };
}