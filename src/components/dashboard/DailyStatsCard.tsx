import { TrendingUp, TrendingDown, Target, Calendar } from 'lucide-react';
import { Goal } from '@/hooks/useGoals';
import { cn } from '@/lib/utils';

interface DailyStatsCardProps {
  todayProfit: number;
  todayOperations: number;
  todayExpenses: number;
  monthlyAvgProfit: number;
  dailyGoals: Goal[];
}

export function DailyStatsCard({
  todayProfit,
  todayOperations,
  todayExpenses,
  monthlyAvgProfit,
  dailyGoals,
}: DailyStatsCardProps) {
  const formatCurrency = (value: number) =>
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);

  const comparisonPercent = monthlyAvgProfit !== 0 
    ? ((todayProfit - monthlyAvgProfit) / Math.abs(monthlyAvgProfit)) * 100 
    : 0;

  const activeDailyGoal = dailyGoals[0];
  const goalProgress = activeDailyGoal 
    ? Math.min((todayProfit / Number(activeDailyGoal.target_amount)) * 100, 100)
    : 0;

  return (
    <div className="dash-glass p-5 animate-slide-up-fade">
      <div className="flex items-center gap-2 mb-4">
        <div className="p-1.5 rounded-lg bg-primary/10">
          <Calendar className="h-4 w-4 text-primary" />
        </div>
        <h3 className="text-sm font-medium text-muted-foreground">Resumo de Hoje</h3>
      </div>

      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <span className="text-sm text-muted-foreground">Lucro Hoje</span>
          <div className="flex items-center gap-2">
            <span className={cn(
              "text-lg font-bold",
              todayProfit >= 0 ? 'text-success' : 'text-destructive'
            )}>
              {formatCurrency(todayProfit)}
            </span>
            {todayProfit >= 0 ? (
              <TrendingUp className="h-4 w-4 text-success" />
            ) : (
              <TrendingDown className="h-4 w-4 text-destructive" />
            )}
          </div>
        </div>

        <div className="flex items-center justify-between">
          <span className="text-sm text-muted-foreground">Operações</span>
          <span className="text-sm font-semibold text-foreground">{todayOperations}</span>
        </div>

        <div className="flex items-center justify-between">
          <span className="text-sm text-muted-foreground">Gastos</span>
          <span className="text-sm font-semibold text-destructive">
            -{formatCurrency(todayExpenses)}
          </span>
        </div>

        {monthlyAvgProfit !== 0 && (
          <div className="pt-3 border-t border-border/20">
            <div className="flex items-center justify-between">
              <span className="text-xs text-muted-foreground">vs. Média Diária</span>
              <span className={cn(
                "text-xs font-bold px-2 py-0.5 rounded-full",
                comparisonPercent >= 0 
                  ? 'text-success bg-success/10' 
                  : 'text-destructive bg-destructive/10'
              )}>
                {comparisonPercent >= 0 ? '+' : ''}{comparisonPercent.toFixed(1)}%
              </span>
            </div>
          </div>
        )}

        {activeDailyGoal && (
          <div className="pt-3 border-t border-border/20">
            <div className="flex items-center gap-2 mb-2">
              <Target className="h-4 w-4 text-gold" />
              <span className="text-xs text-muted-foreground">Meta Diária</span>
            </div>
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs">
                <span className="text-muted-foreground">{activeDailyGoal.title}</span>
                <span className="font-bold text-foreground">{goalProgress.toFixed(1)}%</span>
              </div>
              <div className="h-2.5 bg-muted/30 rounded-full overflow-hidden backdrop-blur-sm">
                <div 
                  className={cn(
                    "h-full rounded-full transition-all duration-700 ease-out",
                    goalProgress >= 100 
                       ? "bg-gradient-to-r from-success to-success/80 shadow-[0_0_12px_hsl(var(--dash-glow-success))]" 
                       : "bg-gradient-to-r from-success to-success/80"
                  )}
                  style={{ width: `${goalProgress}%` }}
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
