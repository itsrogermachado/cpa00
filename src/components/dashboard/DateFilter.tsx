import { format, startOfMonth, endOfMonth, startOfDay, endOfDay, startOfWeek, endOfWeek, addDays, subDays, addWeeks, subWeeks, addMonths, subMonths } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { CalendarIcon, ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useMemo } from 'react';
import { FinancialPeriod } from '@/lib/financialPeriod';

interface DateFilterProps {
  dateRange: FinancialPeriod;
  onDateRangeChange: (range: FinancialPeriod) => void;
  children?: React.ReactNode;
}

type ActivePeriod = 'today' | 'week' | 'month' | 'all' | 'custom';

export function DateFilter({ dateRange, onDateRangeChange, children }: DateFilterProps) {
  // --- period setters ---
  const setToday = () => {
    const now = new Date();
    onDateRangeChange({ start: startOfDay(now), end: endOfDay(now) });
  };

  const setThisWeek = () => {
    const now = new Date();
    onDateRangeChange({
      start: startOfWeek(now, { weekStartsOn: 0 }),
      end: endOfWeek(now, { weekStartsOn: 0 }),
    });
  };

  const setThisMonth = () => {
    const now = new Date();
    onDateRangeChange({ start: startOfMonth(now), end: endOfMonth(now) });
  };

  const setAllTime = () => {
    onDateRangeChange({ start: new Date(1900, 0, 1), end: endOfDay(new Date()), allTime: true });
  };

  // --- detect active period ---
  const activePeriod: ActivePeriod = useMemo(() => {
    const s = format(dateRange.start, 'yyyy-MM-dd');
    const e = format(dateRange.end, 'yyyy-MM-dd');
    const now = new Date();

    if (dateRange.allTime) return 'all';

    // today
    const todayStr = format(now, 'yyyy-MM-dd');
    if (s === todayStr && e === todayStr) return 'today';

    // single day (navigated)
    if (s === e) return 'today';

    // week
    const ws = format(startOfWeek(dateRange.start, { weekStartsOn: 0 }), 'yyyy-MM-dd');
    const we = format(endOfWeek(dateRange.start, { weekStartsOn: 0 }), 'yyyy-MM-dd');
    if (s === ws && e === we) return 'week';

    // month
    const ms = format(startOfMonth(dateRange.start), 'yyyy-MM-dd');
    const me = format(endOfMonth(dateRange.start), 'yyyy-MM-dd');
    if (s === ms && e === me) return 'month';

    return 'custom';
  }, [dateRange]);

  // --- navigation ---
  const canNavigate = activePeriod === 'today' || activePeriod === 'week' || activePeriod === 'month';

  const goBack = () => {
    if (activePeriod === 'today') {
      const prev = subDays(dateRange.start, 1);
      onDateRangeChange({ start: startOfDay(prev), end: endOfDay(prev) });
    } else if (activePeriod === 'week') {
      const prev = subWeeks(dateRange.start, 1);
      onDateRangeChange({
        start: startOfWeek(prev, { weekStartsOn: 0 }),
        end: endOfWeek(prev, { weekStartsOn: 0 }),
      });
    } else if (activePeriod === 'month') {
      const prev = subMonths(dateRange.start, 1);
      onDateRangeChange({ start: startOfMonth(prev), end: endOfMonth(prev) });
    }
  };

  const goForward = () => {
    if (activePeriod === 'today') {
      const next = addDays(dateRange.start, 1);
      onDateRangeChange({ start: startOfDay(next), end: endOfDay(next) });
    } else if (activePeriod === 'week') {
      const next = addWeeks(dateRange.start, 1);
      onDateRangeChange({
        start: startOfWeek(next, { weekStartsOn: 0 }),
        end: endOfWeek(next, { weekStartsOn: 0 }),
      });
    } else if (activePeriod === 'month') {
      const next = addMonths(dateRange.start, 1);
      onDateRangeChange({ start: startOfMonth(next), end: endOfMonth(next) });
    }
  };

  // --- contextual label ---
  const periodLabel = useMemo(() => {
    if (activePeriod === 'today') {
      return format(dateRange.start, "dd/MM", { locale: ptBR });
    }
    if (activePeriod === 'week') {
      return `${format(dateRange.start, "dd", { locale: ptBR })}-${format(dateRange.end, "dd MMM", { locale: ptBR })}`;
    }
    if (activePeriod === 'month') {
      return format(dateRange.start, "MMM yyyy", { locale: ptBR });
    }
    return null;
  }, [activePeriod, dateRange]);

  const btnClass = "text-xs md:text-sm h-9 sm:h-8 min-w-[44px] px-3 sm:px-3";
  const navBtnClass = "h-9 w-9 sm:h-8 sm:w-8 p-0";

  return (
    <div className="flex flex-col xs:flex-row flex-wrap items-start xs:items-center gap-2 md:gap-3">
      {/* Quick filter buttons */}
      <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
        <Button variant={activePeriod === 'today' ? "default" : "outline"} size="sm" onClick={setToday} className={btnClass}>
          Hoje
        </Button>
        <Button variant={activePeriod === 'week' ? "default" : "outline"} size="sm" onClick={setThisWeek} className={btnClass}>
          Semana
        </Button>
        <Button variant={activePeriod === 'month' ? "default" : "outline"} size="sm" onClick={setThisMonth} className={btnClass}>
          Mês
        </Button>
        <Button variant={activePeriod === 'all' ? "default" : "outline"} size="sm" onClick={setAllTime} className={btnClass}>
          Total
        </Button>

        {/* Navigation arrows */}
        {canNavigate && (
          <div className="flex items-center gap-0.5 sm:gap-1 ml-1">
            <Button variant="ghost" size="icon" onClick={goBack} className={navBtnClass}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            {periodLabel && (
              <span className="text-[11px] sm:text-xs font-medium text-muted-foreground min-w-[52px] text-center capitalize whitespace-nowrap">
                {periodLabel}
              </span>
            )}
            <Button variant="ghost" size="icon" onClick={goForward} className={navBtnClass}>
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        )}
      </div>

      {/* Date range pickers */}
      <div className="flex items-center gap-1.5 sm:gap-2">
        <Popover>
          <PopoverTrigger asChild>
            <Button
              variant="outline"
              size="sm"
              className={cn(
                "justify-start text-left font-normal gap-1 sm:gap-1.5 md:gap-2 text-xs md:text-sm h-9 sm:h-8 px-2.5 sm:px-2.5",
                !dateRange.start && "text-muted-foreground"
              )}
            >
              <CalendarIcon className="h-3.5 w-3.5 md:h-4 md:w-4" />
              {dateRange.allTime ? 'Desde o início' : format(dateRange.start, 'dd/MM/yy', { locale: ptBR })}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-auto p-0" align="start">
            <Calendar
              mode="single"
              selected={dateRange.start}
              onSelect={(date) => date && onDateRangeChange({ ...dateRange, start: date, allTime: false })}
              locale={ptBR}
            />
          </PopoverContent>
        </Popover>

        <span className="text-xs md:text-sm text-muted-foreground">-</span>

        <Popover>
          <PopoverTrigger asChild>
            <Button
              variant="outline"
              size="sm"
              className={cn(
                "justify-start text-left font-normal gap-1 sm:gap-1.5 md:gap-2 text-xs md:text-sm h-9 sm:h-8 px-2.5 sm:px-2.5",
                !dateRange.end && "text-muted-foreground"
              )}
            >
              <CalendarIcon className="h-3.5 w-3.5 md:h-4 md:w-4" />
              {format(dateRange.end, "dd/MM/yy", { locale: ptBR })}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-auto p-0" align="start">
            <Calendar
              mode="single"
              selected={dateRange.end}
              onSelect={(date) => date && onDateRangeChange({ ...dateRange, end: date, allTime: false })}
              locale={ptBR}
            />
          </PopoverContent>
        </Popover>
      </div>

      {children}
    </div>
  );
}

