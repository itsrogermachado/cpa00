import { AdminBackupButton } from './AdminBackupButton';
import { FinancialPeriod } from '@/lib/financialPeriod';
import { useMemo } from 'react';
import { StatsCard } from './StatsCard';
import { ProfitEvolutionChart } from './ProfitEvolutionChart';
import { useOperations } from '@/hooks/useOperations';
import { useAllUsers } from '@/hooks/useAllUsers';
import { useFinancialSummary } from '@/hooks/useFinancialSummary';
import { Button } from '@/components/ui/button';
import { Receipt, Wallet, TrendingUp, Users, Trophy } from 'lucide-react';

interface AdminGlobalTabProps {
  dateRange: FinancialPeriod;
}

export function AdminGlobalTab({ dateRange }: AdminGlobalTabProps) {
  const { operations, isLoading: opsLoading, isError: opsError, refetch: refetchOperations } = useOperations(dateRange, undefined, true);
  const { users, isLoading: usersLoading, isError: usersError, refetch: refetchUsers } = useAllUsers();
  const summary = useFinancialSummary(dateRange, true);
  const stats = useMemo(() => (summary.data ?? []).reduce((total, row) => ({
    totalOperations: total.totalOperations + row.operations_count,
    totalInvested: total.totalInvested + row.total_invested,
    profit: total.profit + row.gross_profit,
  }), { totalOperations: 0, totalInvested: 0, profit: 0 }), [summary.data]);

  const userRankings = useMemo(() => {
    const usersById = new Map(users.map(user => [user.id, user]));
    return (summary.data ?? [])
      .filter(row => row.operations_count > 0 || row.coop_records > 0 || row.cpa_records > 0)
      .map(row => ({
        userId: row.user_id,
        name: usersById.get(row.user_id)?.full_name || 'Usuário desconhecido',
        profit: row.gross_profit,
      }))
      .sort((a,b) => b.profit - a.profit).slice(0,5);
  }, [users, summary.data]);

  const formatCurrency = (value: number) =>
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);

  if (summary.isError || usersError) {
    return <div role="alert" className="space-y-2 p-4">
      <p>Não foi possível carregar os totais globais.</p>
      <Button variant="outline" size="sm" onClick={() => { void Promise.all([summary.refetch(), refetchUsers()]); }}>Tentar novamente</Button>
    </div>;
  }
  if (summary.isLoading || usersLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="md:hidden"><AdminBackupButton /></div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatsCard
          title="Total Usuários"
          value={String(users.length)}
          icon={<Users className="h-5 w-5 text-muted-foreground" />}
        />
        <StatsCard
          title="Total Operações"
          value={String(stats.totalOperations)}
          icon={<Receipt className="h-5 w-5 text-muted-foreground" />}
        />
        <StatsCard
          title="Total Investido"
          value={formatCurrency(stats.totalInvested)}
          icon={<Wallet className="h-5 w-5 text-muted-foreground" />}
        />
        <StatsCard
          title="Lucro Total"
          value={formatCurrency(stats.profit)}
          trend={stats.profit >= 0 ? 'up' : 'down'}
          icon={<TrendingUp className="h-5 w-5 text-success" />}
        />
      </div>

      {opsLoading ? <p className="text-sm text-muted-foreground">Carregando evolução de operações…</p>
        : opsError ? <Button variant="outline" onClick={() => void refetchOperations()}>Recarregar gráfico</Button>
        : <ProfitEvolutionChart operations={operations} />}

      <div className="bg-card border border-border rounded-lg p-5 shadow-elegant">
        <div className="flex items-center gap-2 mb-4">
          <Trophy className="h-5 w-5 text-warning" />
          <h3 className="text-sm font-medium text-muted-foreground">Ranking de Usuários</h3>
        </div>
        {userRankings.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nenhuma operação no período</p>
        ) : (
          <div className="space-y-3">
            {userRankings.map((user, index) => (
              <div key={user.userId} className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <span className={`w-6 h-6 flex items-center justify-center rounded-full text-xs font-bold ${
                    index === 0 ? 'bg-warning text-warning-foreground' :
                    index === 1 ? 'bg-muted text-muted-foreground' :
                    index === 2 ? 'bg-orange-200 text-orange-800' :
                    'bg-muted text-muted-foreground'
                  }`}>
                    {index + 1}
                  </span>
                  <span className="text-sm font-medium text-foreground">{user.name}</span>
                </div>
                <span className={`text-sm font-semibold ${user.profit >= 0 ? 'text-success' : 'text-destructive'}`}>
                  {formatCurrency(user.profit)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
