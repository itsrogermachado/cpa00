import { format } from 'date-fns';

export interface FinancialPeriod {
  start: Date;
  end: Date;
  allTime?: boolean;
}

const businessFormatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
});

export function businessDate(date: Date = new Date()): string {
  const parts = businessFormatter.formatToParts(date);
  const get = (type: string) => parts.find(part => part.type === type)?.value;
  return `${get('year')}-${get('month')}-${get('day')}`;
}

export function periodBounds(period?: FinancialPeriod) {
  return {
    start: period && !period.allTime ? format(period.start, 'yyyy-MM-dd') : null,
    end: period ? format(period.end, 'yyyy-MM-dd') : null,
  };
}

export function filterByPeriod<T>(rows: T[], dateOf: (row: T) => string, period?: FinancialPeriod): T[] {
  const { start, end } = periodBounds(period);
  return rows.filter(row => {
    const day = dateOf(row);
    return (!start || day >= start) && (!end || day <= end);
  });
}
