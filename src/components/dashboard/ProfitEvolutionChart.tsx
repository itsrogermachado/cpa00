import { useMemo } from 'react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { Operation } from '@/hooks/useOperations';
import { parseDateOnly } from '@/lib/dateOnly';
import { TrendingUp } from 'lucide-react';

interface ProfitEvolutionChartProps {
  operations: Operation[];
}

export function ProfitEvolutionChart({ operations }: ProfitEvolutionChartProps) {
  const chartData = useMemo(() => {
    const sortedOps = [...operations].sort(
      (a, b) => a.operation_date.localeCompare(b.operation_date)
    );

    const dailyData: Record<string, { profit: number; date: string }> = {};

    sortedOps.forEach(op => {
      const date = op.operation_date;
      const profit = Number(op.return_amount) - Number(op.invested_amount);
      if (!dailyData[date]) dailyData[date] = { profit: 0, date };
      dailyData[date].profit += profit;
    });

    let cumulative = 0;
    return Object.values(dailyData).map(item => {
      cumulative += item.profit;
      return {
        date: item.date,
        displayDate: format(parseDateOnly(item.date), 'dd/MM', { locale: ptBR }),
        profit: item.profit,
        cumulative,
      };
    });
  }, [operations]);

  const formatCurrency = (value: number) =>
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);

  if (chartData.length === 0) {
    return (
      <div className="dash-glass p-5">
        <div className="flex items-center gap-2 mb-4">
          <div className="p-1.5 rounded-lg bg-success/10">
            <TrendingUp className="h-4 w-4 text-success" />
          </div>
          <h3 className="text-sm font-medium text-muted-foreground font-display">Evolução do lucro de operações</h3>
        </div>
        <div className="h-[200px] flex items-center justify-center text-muted-foreground/60 text-sm">
          Nenhuma operação no período
        </div>
      </div>
    );
  }

  return (
    <div className="dash-glass p-3 sm:p-4 md:p-5 animate-slide-up-fade animation-delay-300">
      <div className="flex items-center gap-2 mb-3 sm:mb-4">
        <div className="p-1.5 rounded-lg bg-success/10">
          <TrendingUp className="h-4 w-4 text-success" />
        </div>
        <h3 className="text-xs sm:text-sm font-medium text-muted-foreground font-display">Evolução do lucro de operações</h3>
      </div>
      <div className="h-[150px] sm:h-[200px] md:h-[240px]">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={chartData} margin={{ left: -10, right: 5, top: 5, bottom: 5 }}>
            <defs>
              <linearGradient id="profitGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="hsl(155, 100%, 50%)" stopOpacity={0.25} />
                <stop offset="100%" stopColor="hsl(155, 100%, 50%)" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="hsl(240, 5%, 15%)" opacity={0.3} />
            <XAxis 
              dataKey="displayDate" 
              stroke="hsl(240, 5%, 35%)"
              fontSize={10}
              tickMargin={8}
              opacity={0.6}
            />
            <YAxis 
              stroke="hsl(240, 5%, 35%)"
              fontSize={10}
              tickFormatter={(value) => `${(value / 1000).toFixed(0)}k`}
              width={35}
              opacity={0.6}
            />
            <Tooltip
              formatter={(value: number) => [formatCurrency(value), 'Lucro Acumulado']}
              labelFormatter={(label) => `Data: ${label}`}
              contentStyle={{
                backgroundColor: 'hsl(240, 8%, 8%)',
                border: '1px solid hsl(240, 5%, 18%)',
                borderRadius: '12px',
                fontSize: '12px',
                backdropFilter: 'blur(12px)',
                color: 'hsl(0, 0%, 93%)',
              }}
            />
            <Area
              type="monotone"
              dataKey="cumulative"
              stroke="hsl(155, 100%, 50%)"
              strokeWidth={2.5}
              fill="url(#profitGradient)"
              dot={false}
              activeDot={{ 
                r: 5, 
                fill: 'hsl(155, 100%, 50%)', 
                stroke: 'hsl(240, 8%, 8%)', 
                strokeWidth: 2,
                style: { filter: 'drop-shadow(0 0 8px hsl(155, 100%, 50%))' }
              }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

