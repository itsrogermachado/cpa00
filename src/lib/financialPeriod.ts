import { format } from 'date-fns';
import { localDayStart, localDayEnd } from './dateOnly';

export interface FinancialPeriod {
  start: Date;
  end: Date;
}

export function periodBounds(period?: FinancialPeriod) {
  return {
    start: period ? format(period.start, 'yyyy-MM-dd') : null,
    end: period ? format(period.end, 'yyyy-MM-dd') : null,
  };
}

export function filterByPeriod<T>(rows: T[], dateOf: (row: T) => string, period?: FinancialPeriod): T[] {
  if (!period) return rows;
  const { start, end } = periodBounds(period);
  return rows.filter(row => {
    const day = dateOf(row);
    return day >= start! && day <= end!;
  });
}

// Match the existing timestamptz filters, including their local-day boundaries.
export function filterTimestampPeriod<T>(rows: T[], dateOf: (row: T) => string, period?: FinancialPeriod): T[] {
  if (!period) return rows;
  const { start, end } = periodBounds(period);
  const first = Date.parse(localDayStart(start!));
  const last = Date.parse(localDayEnd(end!));
  return rows.filter(row => {
    const time = Date.parse(dateOf(row));
    return time >= first && time <= last;
  });
}
