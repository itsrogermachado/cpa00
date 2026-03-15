import { useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Trophy, Medal, Crown, User, RefreshCw } from 'lucide-react';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';
import { useAuth } from '@/contexts/AuthContext';

interface RankingEntry {
  position: number;
  name: string;
  profit: number;
  isCurrentUser: boolean;
}

interface RankingData {
  ranking: RankingEntry[];
  currentUser: { position: number; profit: number; inTop10: boolean };
  totalPlayers: number;
  period: string;
}

interface RankingTabProps {
  dateRange: { start: Date; end: Date };
}

export function RankingTab({ dateRange }: RankingTabProps) {
  const { user, isAdmin } = useAuth();
  const queryClient = useQueryClient();
  const startDate = format(dateRange.start, 'yyyy-MM-dd');
  const endDate = format(dateRange.end, 'yyyy-MM-dd');

  useEffect(() => {
    if (!user) return;

    let refreshTimer: ReturnType<typeof setTimeout> | null = null;

    const scheduleRefresh = () => {
      if (refreshTimer) clearTimeout(refreshTimer);
      refreshTimer = setTimeout(() => {
        queryClient.invalidateQueries({
          predicate: (query) => Array.isArray(query.queryKey) && query.queryKey[0] === 'ranking',
        });
      }, 250);
    };

    const channel = supabase
      .channel(`ranking-realtime:${user.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'operations' }, scheduleRefresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'cooperation_changes' }, scheduleRefresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' }, scheduleRefresh)
      .subscribe();

    return () => {
      if (refreshTimer) clearTimeout(refreshTimer);
      supabase.removeChannel(channel);
    };
  }, [user, queryClient]);

  const { data, isLoading, isFetching, refetch } = useQuery<RankingData>({
    queryKey: ['ranking', user?.id ?? 'anon', isAdmin ? 'admin' : 'user', startDate, endDate],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke('get-ranking', {
        body: { startDate, endDate },
      });
      if (error) throw error;
      return data;
    },
  });

  const formatCurrency = (value: number) =>
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);

  const getPositionIcon = (pos: number) => {
    if (pos === 1) return <Crown className="w-5 h-5 text-amber-400" />;
    if (pos === 2) return <Medal className="w-5 h-5 text-zinc-300" />;
    if (pos === 3) return <Medal className="w-5 h-5 text-amber-600" />;
    return <span className="w-5 text-center text-sm font-bold text-muted-foreground">#{pos}</span>;
  };

  const getRowStyle = (pos: number, isCurrentUser: boolean) => {
    if (isCurrentUser) return 'bg-primary/10 border-primary/30 shadow-[0_0_15px_hsl(var(--neon-green)_/_0.1)]';
    if (pos === 1) return 'bg-amber-500/5 border-amber-500/20';
    if (pos === 2) return 'bg-zinc-400/5 border-zinc-400/20';
    if (pos === 3) return 'bg-amber-700/5 border-amber-700/20';
    return 'bg-card/40 border-border';
  };

  return (
    <div className="space-y-4 md:space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20">
            <Trophy className="w-6 h-6 text-amber-400" />
          </div>
          <div>
            <h2 className="text-lg sm:text-xl font-display font-bold text-foreground">
              Ranking Top 10
            </h2>
            <p className="text-xs text-muted-foreground">
              {data ? `${data.totalPlayers} jogadores ativos` : 'Carregando...'}
            </p>
          </div>
        </div>

        <button
          onClick={() => refetch()}
          disabled={isFetching}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-border bg-card/60 hover:bg-card text-muted-foreground hover:text-foreground transition-all disabled:opacity-50"
        >
          <RefreshCw className={cn('w-3.5 h-3.5', isFetching && 'animate-spin')} />
          {isFetching ? 'Atualizando...' : 'Atualizar'}
        </button>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-16">
          <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
        </div>
      ) : data ? (
        <div className="space-y-4">
          {/* Ranking list */}
          <div className="space-y-2">
            {data.ranking.map((entry) => (
              <div
                key={entry.position}
                className={cn(
                  'flex items-center gap-3 px-4 py-3 rounded-xl border backdrop-blur-sm transition-all',
                  getRowStyle(entry.position, entry.isCurrentUser)
                )}
              >
                {/* Position */}
                <div className="flex items-center justify-center w-8">
                  {getPositionIcon(entry.position)}
                </div>

                {/* Name */}
                <div className="flex-1 min-w-0">
                  <p className={cn(
                    'text-sm font-semibold truncate',
                    entry.isCurrentUser ? 'text-primary' : 'text-foreground'
                  )}>
                    {entry.name}
                    {entry.isCurrentUser && (
                      <span className="ml-2 inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-primary/20 text-primary border border-primary/30">
                        VOCÊ
                      </span>
                    )}
                  </p>
                </div>

                {/* Profit */}
                <div className="text-right">
                  <p className={cn(
                    'text-sm font-display font-bold',
                    entry.profit >= 0 ? 'text-emerald-400' : 'text-red-400'
                  )}>
                    {formatCurrency(entry.profit)}
                  </p>
                </div>
              </div>
            ))}
          </div>

          {/* User position card (if not in top 10) */}
          {!data.currentUser.inTop10 && (
            <div className="mt-4 px-4 py-3 rounded-xl border border-primary/30 bg-primary/5 backdrop-blur-sm">
              <div className="flex items-center gap-3">
                <div className="flex items-center justify-center w-8">
                  <User className="w-5 h-5 text-primary" />
                </div>
                <div className="flex-1">
                  <p className="text-sm font-semibold text-primary">
                    Sua posição: #{data.currentUser.position}
                    <span className="ml-2 inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-primary/20 text-primary border border-primary/30">
                      VOCÊ
                    </span>
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Faltam {data.currentUser.position - 10} posições para o Top 10
                  </p>
                </div>
                <div className="text-right">
                  <p className={cn(
                    'text-sm font-display font-bold',
                    data.currentUser.profit >= 0 ? 'text-emerald-400' : 'text-red-400'
                  )}>
                    {formatCurrency(data.currentUser.profit)}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Empty state */}
          {data.ranking.length === 0 && (
            <div className="text-center py-12 text-muted-foreground">
              <Trophy className="w-12 h-12 mx-auto mb-3 opacity-30" />
              <p className="text-sm">Nenhuma operação registrada neste período.</p>
              <p className="text-xs mt-1">Comece a operar para aparecer no ranking!</p>
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}
