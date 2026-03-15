import { Operation, OperationMethod } from '@/hooks/useOperations';
import { cn } from '@/lib/utils';
import { TrendingUp } from 'lucide-react';
import { useMemo } from 'react';

interface CoopChangeTyped {
  delta: number;
  cooperation_id: string;
  cooperations: { type: string } | null;
}

interface ProfitByMethodCardProps {
  operations: Operation[];
  methods: OperationMethod[];
  coopChanges?: CoopChangeTyped[];
}

export function ProfitByMethodCard({ operations, methods, coopChanges = [] }: ProfitByMethodCardProps) {
  const allItems = useMemo(() => {
    // Operation methods
    const methodItems = methods.map(method => {
      const methodOperations = operations.filter(op => op.method_id === method.id);
      const totalInvested = methodOperations.reduce((sum, op) => sum + Number(op.invested_amount), 0);
      const totalReturn = methodOperations.reduce((sum, op) => sum + Number(op.return_amount), 0);
      const displayName = method.name.toLowerCase() === 'cpa' ? 'CPA (Operações)' : method.name;
      return { 
        id: method.id, 
        name: displayName, 
        color: method.color, 
        profit: totalReturn - totalInvested, 
        count: methodOperations.length 
      };
    }).filter(item => item.count > 0);

    // Coop + CPA from cooperation_changes
    const coopTotal = coopChanges
      .filter(c => (c.cooperations?.type ?? 'coop') === 'coop')
      .reduce((sum, c) => sum + Number(c.delta), 0);
    const coopCount = coopChanges
      .filter(c => (c.cooperations?.type ?? 'coop') === 'coop').length;

    const cpaTotal = coopChanges
      .filter(c => c.cooperations?.type === 'cpa')
      .reduce((sum, c) => sum + Number(c.delta), 0);
    const cpaCount = coopChanges
      .filter(c => c.cooperations?.type === 'cpa').length;

    if (coopCount > 0) {
      methodItems.push({
        id: 'virtual-coop',
        name: 'Cooperação',
        color: '#3b82f6', // blue
        profit: coopTotal,
        count: coopCount,
      });
    }

    if (cpaCount > 0) {
      methodItems.push({
        id: 'virtual-cpa',
        name: 'CPA (Coop + CPA)',
        color: '#f59e0b', // amber
        profit: cpaTotal,
        count: cpaCount,
      });
    }

    // Sort by profit descending
    return methodItems.sort((a, b) => b.profit - a.profit);
  }, [operations, methods, coopChanges]);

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
