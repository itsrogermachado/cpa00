import { useMemo } from 'react';
import { Flame, Sun, Moon, CloudSun, TrendingUp, TrendingDown, Zap } from 'lucide-react';
import { format, subDays } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { cn } from '@/lib/utils';
import { Operation } from '@/hooks/useOperations';

interface WelcomeCardProps {
  userName: string | null;
  todayProfit: number;
  todayOperations: number;
  dailyGoalProgress: number;
  allOperations: Pick<Operation, 'operation_date' | 'invested_amount' | 'return_amount'>[];
}

export function WelcomeCard({
  userName,
  todayProfit,
  todayOperations,
  dailyGoalProgress,
  allOperations,
}: WelcomeCardProps) {
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Bom dia' : hour < 18 ? 'Boa tarde' : 'Boa noite';
  const GreetingIcon = hour < 12 ? Sun : hour < 18 ? CloudSun : Moon;

  const formatCurrency = (value: number) =>
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);

  const streak = useMemo(() => {
    if (allOperations.length === 0) return 0;
    const profitByDate: Record<string, number> = {};
    allOperations.forEach((op) => {
      const d = op.operation_date;
      profitByDate[d] = (profitByDate[d] || 0) + (Number(op.return_amount) - Number(op.invested_amount));
    });
    let count = 0;
    const today = new Date();
    for (let i = 0; i < 365; i++) {
      const d = format(subDays(today, i), 'yyyy-MM-dd');
      const dayProfit = profitByDate[d];
      if (dayProfit === undefined) {
        if (i === 0) continue;
        break;
      }
      if (dayProfit > 0) count++;
      else break;
    }
    return count;
  }, [allOperations]);

  const firstName = userName?.split(' ')[0] || 'Usuário';

  return (
    <div className="relative overflow-hidden dash-glass p-4 sm:p-5 animate-slide-up-fade">
      <div className="absolute inset-0 bg-gradient-to-br from-primary/3 via-transparent to-transparent pointer-events-none" />
      
      <div className="relative flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        {/* Left: Greeting */}
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-xl bg-gold/10 shrink-0">
            <GreetingIcon className="h-5 w-5 text-gold" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-display font-bold text-foreground">
              {greeting}, {firstName}! 👋
            </h2>
            <p className="text-xs sm:text-sm text-muted-foreground">
              {format(new Date(), "EEEE, dd 'de' MMMM", { locale: ptBR })}
            </p>
          </div>
        </div>

        {/* Right: Quick stats */}
        <div className="flex items-center gap-3 sm:gap-4">
          {/* Streak */}
          {streak > 0 && (
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-orange-500/10 border border-orange-500/20">
              <Flame className="h-4 w-4 text-orange-500" />
              <span className="text-sm font-bold font-display text-orange-500">{streak}</span>
              <span className="text-xs text-orange-500/80 hidden sm:inline">
                {streak === 1 ? 'dia' : 'dias'}
              </span>
            </div>
          )}

          {/* Today profit */}
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-muted/30 border border-border/30">
            {todayProfit >= 0 ? (
              <TrendingUp className="h-3.5 w-3.5 text-success" />
            ) : (
              <TrendingDown className="h-3.5 w-3.5 text-destructive" />
            )}
            <span className={cn(
              "text-sm font-semibold font-display",
              todayProfit >= 0 ? "text-success" : "text-destructive"
            )}>
              {formatCurrency(todayProfit)}
            </span>
          </div>

          {/* Ops count */}
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-muted/30 border border-border/30">
            <Zap className="h-3.5 w-3.5 text-muted-foreground" />
            <span className="text-sm font-medium font-display text-foreground">{todayOperations}</span>
            <span className="text-xs text-muted-foreground hidden sm:inline">ops</span>
          </div>
        </div>
      </div>

      {/* Daily goal mini progress */}
      {dailyGoalProgress > 0 && (
        <div className="relative mt-3 pt-3 border-t border-border/15">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-xs text-muted-foreground font-display">Meta diária</span>
            <span className={cn(
              "text-xs font-bold font-display",
              dailyGoalProgress >= 100 ? "text-success" : "text-success"
            )}>
              {Math.round(dailyGoalProgress)}%
            </span>
          </div>
          <div className="h-1.5 bg-muted/20 rounded-full overflow-hidden">
            <div
              className={cn(
                "h-full rounded-full transition-all duration-700",
              dailyGoalProgress >= 100
                   ? "bg-gradient-to-r from-success to-success/70 shadow-[0_0_10px_hsl(var(--success))]"
                   : "bg-gradient-to-r from-success to-success/70"
              )}
              style={{ width: `${Math.min(dailyGoalProgress, 100)}%` }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
