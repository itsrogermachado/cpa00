import { Operation, OperationMethod } from '@/hooks/useOperations';
import { cn } from '@/lib/utils';
import { TrendingUp } from 'lucide-react';
import { useMemo } from 'react';

import type { FinancialSummary } from '@/hooks/useFinancialSummary';

interface ProfitByMethodCardProps {
  operations: Operation[];
  methods: OperationMethod[];
  summary: FinancialSummary;
}

export function ProfitByMethodCard({ operations, methods, summary }: ProfitByMethodCardProps) {
  const allItems = useMemo(() => {
    const methodById = new Map(methods.map(method => [method.id, method]));
    const groups = new Map<string, { id: string; name: string; color: string; profit: number; count: number }>();
    for (const op of operations) {
      const id = op.method_id ?? 'unclassified';
      const method = methodById.get(id) ?? op.method;
      const name = method?.name ?? 'Sem método';
      const item = groups.get(id) ?? {
        id, name: name.toLowerCase() === 'cpa' ? 'CPA (Operações)' : name,
        color: method?.color ?? '#64748b', profit: 0, count: 0,
      };
      item.profit += Number(op.return_amount) - Number(op.invested_amount);
      item.count += 1;
      groups.set(id, item);
    }
    const items = [...groups.values()];
    if (summary.coop_records > 0) items.push({
      id: 'virtual-coop', name: 'Cooperação', color: '#3b82f6',
      profit: summary.cooperation_profit, count: summary.coop_records,
    });
    if (summary.cpa_records > 0) items.push({
      id: 'virtual-cpa', name: 'CPA (Coop + CPA)', color: '#f59e0b',
      profit: summary.cpa_profit, count: summary.cpa_records,
    });
    return items.sort((a, b) => b.profit - a.profit);
  }, [operations, methods, summary]);

  const maxProfit = Math.max(...allItems.map(p => Math.abs(p.profit)), 1);

  const formatCurrency = (value: number) =>
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);

  return (
    <div className="dash-glass p-3 md:p-5 animate-slide-up-fade animation-delay-300">
      <div className="flex items-center gap-2 mb-3 md:mb-4">
        <div className="p-1.5 rounded-lg bg-success/10">
          <TrendingUp className="h-4 w-4 text-success" />
        </div>
        <h3 className="text-xs md:text-sm font-medium text-muted-foreground">Lucro por Método</h3>
      </div>
      
      {allItems.length === 0 ? (
        <p className="text-xs md:text-sm text-muted-foreground/60">Nenhuma operação no período</p>
      ) : (
        <div className="space-y-2 md:space-y-2.5">
          {allItems.map(({ id, name, color, profit, count }) => {
            const barWidth = (Math.abs(profit) / maxProfit) * 100;
            return (
              <div 
                key={id} 
                className="group relative p-2.5 rounded-xl hover:bg-muted/30 transition-all duration-300"
              >
                {/* Progress bar background */}
                <div className="absolute inset-0 rounded-xl overflow-hidden pointer-events-none">
                  <div 
                    className={cn(
                      "h-full transition-all duration-700 ease-out opacity-[0.06] group-hover:opacity-[0.12]",
                      profit >= 0 ? "bg-success" : "bg-destructive"
                    )}
                    style={{ width: `${barWidth}%` }}
                  />
                </div>

                <div className="relative flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 md:gap-2.5 min-w-0 flex-1">
                    <div 
                      className="w-2.5 h-2.5 md:w-3 md:h-3 rounded-full shrink-0 transition-transform duration-300 group-hover:scale-125"
                      style={{ 
                        backgroundColor: color, 
                        boxShadow: `0 0 12px ${color}60` 
                      }}
                    />
                    <span className="text-xs md:text-sm font-medium text-foreground truncate">{name}</span>
                    <span className="text-[10px] text-muted-foreground/60 shrink-0 bg-muted/50 px-1.5 py-0.5 rounded-full">
                      {count}
                    </span>
                  </div>
                  <span className={cn(
                    "text-xs md:text-sm font-bold shrink-0",
                    profit >= 0 ? "text-success" : "text-destructive"
                  )}>
                    {formatCurrency(profit)}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

