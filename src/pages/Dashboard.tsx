import { useState, useMemo, useEffect, lazy, Suspense } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Navigate, useNavigate } from 'react-router-dom';
import { startOfMonth, endOfMonth, startOfWeek, format } from 'date-fns';
import { localDayStart, localDayEnd } from '@/lib/dateOnly';
import { fetchAllPages } from '@/lib/fetchAllPages';
import { cn } from '@/lib/utils';
import { useAuth } from '@/contexts/AuthContext';
import { useOperations, Operation } from '@/hooks/useOperations';
import { useExpenses, Expense } from '@/hooks/useExpenses';
import { useOperationalExpenses, OperationalExpense } from '@/hooks/useOperationalExpenses';
import { useGoals } from '@/hooks/useGoals';

import { useProfile } from '@/hooks/useProfile';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { DashboardHeader } from '@/components/dashboard/DashboardHeader';
import { usePushNotifications } from '@/hooks/usePushNotifications';
import { usePushNotify } from '@/hooks/usePushNotify';
import { useTeamActivityAlerts } from '@/hooks/useTeamActivity';
import { buildNotificationPayload } from '@/lib/notificationCopy';

import { DashboardSidebar } from '@/components/dashboard/DashboardSidebar';
import { MobileNav } from '@/components/dashboard/MobileNav';
import { DateFilter } from '@/components/dashboard/DateFilter';
import { StatsCard } from '@/components/dashboard/StatsCard';
import { ProfitByMethodCard } from '@/components/dashboard/ProfitByMethodCard';
import { OperationsTable } from '@/components/dashboard/OperationsTable';
import { ExpensesTable } from '@/components/dashboard/ExpensesTable';
import { OperationDialog } from '@/components/dashboard/OperationDialog';
import { ExpenseDialog } from '@/components/dashboard/ExpenseDialog';
import { OperationalExpensesTable } from '@/components/dashboard/OperationalExpensesTable';
import { OperationalExpenseDialog } from '@/components/dashboard/OperationalExpenseDialog';


import { UpcomingExpensesCard } from '@/components/dashboard/UpcomingExpensesCard';
import { GoalsCard } from '@/components/dashboard/GoalsCard';
import { ComparisonTab } from '@/components/dashboard/ComparisonTab';
import { AiAssistant } from '@/components/dashboard/AiAssistant';

import { ExpenseCategoryManager } from '@/components/dashboard/ExpenseCategoryManager';
import { WelcomeCard } from '@/components/dashboard/WelcomeCard';
import { ResultsHeatmap } from '@/components/dashboard/ResultsHeatmap';
import { DashboardWelcomeSplash } from '@/components/dashboard/DashboardWelcomeSplash';

// Lazy load heavy/less-used tabs
const AdminIndividualTab = lazy(() => import('@/components/dashboard/AdminIndividualTab').then(m => ({ default: m.AdminIndividualTab })));
const AdminGlobalTab = lazy(() => import('@/components/dashboard/AdminGlobalTab').then(m => ({ default: m.AdminGlobalTab })));
const SurebetCalculator = lazy(() => import('@/components/dashboard/SurebetCalculator').then(m => ({ default: m.SurebetCalculator })));
const TeamTab = lazy(() => import('@/components/dashboard/TeamTab').then(m => ({ default: m.TeamTab })));
const CooperationTab = lazy(() => import('@/components/dashboard/CooperationTab').then(m => ({ default: m.CooperationTab })));

import { TrendingUp, TrendingDown, Wallet, Briefcase, Send, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';


// Tab loading fallback
const TabLoader = () => (
  <div className="flex items-center justify-center py-12">
    <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
  </div>
);

export default function Dashboard() {
  const { user, isLoading: authLoading, isAdmin, signOut } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const push = usePushNotifications();
  const notify = usePushNotify();
  const [isTestingPush, setIsTestingPush] = useState(false);

  // Gestor: escuta ao vivo o que os operadores fazem e mostra um aviso na tela,
  // em qualquer aba do painel.
  useTeamActivityAlerts();

  // A aba inicial pode vir no endereço (ex.: /dashboard?tab=team),
  // que é para onde a notificação do time leva quando o gestor toca nela.
  const [currentTab, setCurrentTab] = useState(
    () => new URLSearchParams(window.location.search).get('tab') || 'overview',
  );
  const [operationsSubTab, setOperationsSubTab] = useState<'apostas' | 'coop'>('apostas');
  const [dateRange, setDateRange] = useState({
    start: startOfMonth(new Date()),
    end: endOfMonth(new Date()),
  });

  const { operations, methods, isLoading: opsLoading, createOperation, updateOperation, deleteOperation, createMethod, deleteMethod } = useOperations(dateRange);
  // All-time operations for streak, heatmap & goals (single query instead of 3)
  const { operations: allTimeOperations } = useOperations();

  // Derive goals-period operations from allTimeOperations client-side (saves 1 DB query + 1 realtime channel)
  const goalsOperations = useMemo(() => {
    const monthStart = format(startOfMonth(new Date()), 'yyyy-MM-dd');
    const monthEnd = format(endOfMonth(new Date()), 'yyyy-MM-dd');
    return allTimeOperations.filter(op => op.operation_date >= monthStart && op.operation_date <= monthEnd);
  }, [allTimeOperations]);
  const { profile } = useProfile();
  const { expenses, effectiveExpenses, upcomingExpenses, categories, isLoading: expLoading, createExpense, updateExpense, deleteExpense, createCategory, updateCategory, deleteCategory } = useExpenses(dateRange);
  const { expenses: allTimeExpenses } = useExpenses();
  const { goals, createGoal, updateGoal, deleteGoal } = useGoals();
  const { expenses: opExpenses, total: opTotal, isLoading: opExpLoading, createExpense: createOpExpense, updateExpense: updateOpExpense, deleteExpense: deleteOpExpense } = useOperationalExpenses(dateRange);

  // Fetch ALL cooperation changes for the heatmap
  const { data: allTimeCoopChanges = [] } = useQuery({
    queryKey: ['cooperations-changes-all', user?.id],
    queryFn: ({ signal }) => fetchAllPages((from, to) => supabase
      .from('cooperation_changes')
      .select('delta, created_at')
      .eq('user_id', user!.id)
      .order('id')
      .range(from, to)
      .abortSignal(signal)),
    enabled: !!user,
  });

  // Fetch cooperation changes with type info, filtered by date range
  const { data: coopChangesWithType = [] } = useQuery({
    queryKey: ['cooperations-changes-typed', user?.id, format(dateRange.start, 'yyyy-MM-dd'), format(dateRange.end, 'yyyy-MM-dd')],
    queryFn: async ({ signal }) => {
      const startStr = format(dateRange.start, 'yyyy-MM-dd');
      const endStr = format(dateRange.end, 'yyyy-MM-dd');
      const data = await fetchAllPages((from, to) => supabase
        .from('cooperation_changes')
        .select('delta, cooperation_id, cooperations:cooperation_id(type)')
        .eq('user_id', user!.id)
        .gte('created_at', localDayStart(startStr))
        .lte('created_at', localDayEnd(endStr))
        .order('id')
        .range(from, to)
        .abortSignal(signal));
      return data as Array<{ delta: number; cooperation_id: string; cooperations: { type: string } | null }>;
    },
    enabled: !!user,
  });

  // ──────────────────────────────────────────────────────────
  // COOPERATION TOTAL = net sum of ALL deltas in the period.
  // Feeds into Lucro Bruto (financial result of partnerships).
  // ──────────────────────────────────────────────────────────
  const cooperationTotal = useMemo(() => {
    return coopChangesWithType.reduce((sum, r) => sum + Number(r.delta), 0);
  }, [coopChangesWithType]);

  // IDs of cooperations that had meaningful (non-zero delta) activity in the period
  // Only include cooperations whose NET delta in the period is non-zero
  const activeCoopIds = useMemo(() => {
    const netByCoopId = new Map<string, number>();
    coopChangesWithType.forEach(c => {
      netByCoopId.set(c.cooperation_id, (netByCoopId.get(c.cooperation_id) || 0) + Number(c.delta));
    });
    return [...netByCoopId.entries()].filter(([, net]) => net !== 0).map(([id]) => id);
  }, [coopChangesWithType]);

  // Fetch child_accounts deposits from cooperations active in the period
  const { data: activeCoopRecords = [] } = useQuery({
    queryKey: ['cooperations-active-deposits', user?.id, activeCoopIds.join(',')],
    queryFn: async ({ signal }) => {
      // Keep URL sizes predictable even when the historical period has many records.
      const batchSize = 100;
      const rows: { id: string; child_accounts: unknown }[] = [];
      for (let i = 0; i < activeCoopIds.length; i += batchSize) {
        const { data, error } = await supabase
          .from('cooperations')
          .select('id, child_accounts')
          .eq('user_id', user!.id)
          .in('id', activeCoopIds.slice(i, i + batchSize))
          .abortSignal(signal);
        if (error) throw error;
        rows.push(...(data ?? []));
      }
      return rows;
    },
    enabled: !!user && activeCoopIds.length > 0,
  });

  // Sum deposits from child accounts of active cooperations
  const coopDepositsTotal = useMemo(() => {
    return activeCoopRecords.reduce((sum, record) => {
      const accounts = (record.child_accounts || []) as Array<{ deposit?: number }>;
      return sum + accounts.reduce((s, a) => s + (Number(a.deposit) || 0), 0);
    }, 0);
  }, [activeCoopRecords]);

  

  // Fetch cooperation changes for goals calculation (always current month)
  const { data: goalsCoopChanges = [] } = useQuery({
    queryKey: ['cooperations-goals-changes', user?.id],
    queryFn: ({ signal }) => {
      const monthStart = format(startOfMonth(new Date()), 'yyyy-MM-dd');
      const monthEnd = format(endOfMonth(new Date()), 'yyyy-MM-dd');
      return fetchAllPages((from, to) => supabase
        .from('cooperation_changes')
        .select('delta, created_at')
        .eq('user_id', user!.id)
        .gte('created_at', localDayStart(monthStart))
        .lte('created_at', localDayEnd(monthEnd))
        .order('id')
        .range(from, to)
        .abortSignal(signal));
    },
    enabled: !!user,
  });

  // Realtime subscription for cooperation_changes → invalidate coop queries instantly
  useEffect(() => {
    if (!user) return;

    let refreshTimer: ReturnType<typeof setTimeout> | null = null;

    const channel = supabase
      .channel(`coop-realtime:${user.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'cooperation_changes' }, (payload) => {
        const changedUserId =
          (payload.new as { user_id?: string } | null)?.user_id ??
          (payload.old as { user_id?: string } | null)?.user_id;
        if (changedUserId && changedUserId !== user.id) return;
        if (refreshTimer) clearTimeout(refreshTimer);
        refreshTimer = setTimeout(() => {
          queryClient.invalidateQueries({ predicate: (q) => {
            const key = q.queryKey[0] as string;
            return key.startsWith('cooperations');
          }});
        }, 250);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'cooperations' }, (payload) => {
        const changedUserId =
          (payload.new as { user_id?: string } | null)?.user_id ??
          (payload.old as { user_id?: string } | null)?.user_id;
        if (changedUserId && changedUserId !== user.id) return;
        if (refreshTimer) clearTimeout(refreshTimer);
        refreshTimer = setTimeout(() => {
          queryClient.invalidateQueries({ predicate: (q) => {
            const key = q.queryKey[0] as string;
            return key.startsWith('cooperations');
          }});
        }, 250);
      })
      .subscribe();

    return () => {
      if (refreshTimer) clearTimeout(refreshTimer);
      supabase.removeChannel(channel);
    };
  }, [user, queryClient]);



  // Admin global data - only fetch when needed (tabs fetch internally)

  const [operationDialogOpen, setOperationDialogOpen] = useState(false);
  const [expenseDialogOpen, setExpenseDialogOpen] = useState(false);
  const [editingOperation, setEditingOperation] = useState<Operation | null>(null);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [opExpenseDialogOpen, setOpExpenseDialogOpen] = useState(false);
  const [editingOpExpense, setEditingOpExpense] = useState<OperationalExpense | null>(null);

  // Welcome splash
  const [showWelcomeSplash, setShowWelcomeSplash] = useState(true);

  const isNewUser = useMemo(() => {
    return operations.length === 0;
  }, [operations]);

  const handleWelcomeSplashFinish = () => {
    setShowWelcomeSplash(false);
  };

  const handleSignOut = async () => {
    await signOut();
    navigate('/auth');
  };

  // ──────────────────────────────────────────────────────────
  // FINANCIAL FORMULAS
  //
  // Investido     = invested_amount das operações
  //               + depósitos em contas filhas das coops ativas no período.
  //
  // Lucro Bruto   = (retorno - investido_ops) + deltas líquidos de coop.
  //                 Nota: depósitos NÃO subtraem do lucro — são capital alocado.
  //
  // Lucro Líquido = Lucro Bruto - Gastos - Gastos Operacionais.
  //
  // ROI           = (Lucro Bruto / Investido) × 100.
  // ──────────────────────────────────────────────────────────
  const opsInvested = operations.reduce((sum, op) => sum + Number(op.invested_amount), 0);
  const totalInvested = opsInvested + coopDepositsTotal;
  const totalReturn = operations.reduce((sum, op) => sum + Number(op.return_amount), 0);
  const profit = (totalReturn - opsInvested) + cooperationTotal;    // Lucro Bruto
  const totalExpenses = effectiveExpenses.reduce((sum, exp) => sum + Number(exp.amount), 0);
  const netBalance = profit - totalExpenses - opTotal;              // Lucro Líquido

  // Calculate today's stats (from filtered operations)
  const todayStats = useMemo(() => {
    const today = format(new Date(), 'yyyy-MM-dd');
    const todayOps = operations.filter(op => op.operation_date === today);
    
    const todayInvested = todayOps.reduce((sum, op) => sum + Number(op.invested_amount), 0);
    const todayReturn = todayOps.reduce((sum, op) => sum + Number(op.return_amount), 0);
    const todayProfit = todayReturn - todayInvested;

    return {
      todayProfit,
      todayOperations: todayOps.length,
    };
  }, [operations]);

  // Calculate goals profit using goalsOperations + cooperation changes (always current month)
  const goalsProfit = useMemo(() => {
    const today = new Date();
    const todayStr = format(today, 'yyyy-MM-dd');
    const weekStart = startOfWeek(today, { weekStartsOn: 0 });
    const weekStartStr = format(weekStart, 'yyyy-MM-dd');
    const monthStartStr = format(startOfMonth(today), 'yyyy-MM-dd');
    const monthEndStr = format(endOfMonth(today), 'yyyy-MM-dd');

    // Today's profit for daily goals
    const todayOps = goalsOperations.filter(op => op.operation_date === todayStr);
    const todayInvested = todayOps.reduce((sum, op) => sum + Number(op.invested_amount), 0);
    const todayReturn = todayOps.reduce((sum, op) => sum + Number(op.return_amount), 0);
    const todayCoopDelta = goalsCoopChanges
      .filter(c => format(new Date(c.created_at), 'yyyy-MM-dd') === todayStr)
      .reduce((sum, c) => sum + Number(c.delta), 0);
    const todayProfit = todayReturn - todayInvested + todayCoopDelta;

    // Weekly profit for weekly goals
    const weekOps = goalsOperations.filter(op => 
      op.operation_date >= weekStartStr && op.operation_date <= todayStr
    );
    const weekInvested = weekOps.reduce((sum, op) => sum + Number(op.invested_amount), 0);
    const weekReturn = weekOps.reduce((sum, op) => sum + Number(op.return_amount), 0);
    const weekCoopDelta = goalsCoopChanges
      .filter(c => {
        const d = format(new Date(c.created_at), 'yyyy-MM-dd');
        return d >= weekStartStr && d <= todayStr;
      })
      .reduce((sum, c) => sum + Number(c.delta), 0);
    const weeklyProfit = weekReturn - weekInvested + weekCoopDelta;

    // Monthly profit for monthly goals
    const monthOps = goalsOperations.filter(op => 
      op.operation_date >= monthStartStr && op.operation_date <= monthEndStr
    );
    const monthInvested = monthOps.reduce((sum, op) => sum + Number(op.invested_amount), 0);
    const monthReturn = monthOps.reduce((sum, op) => sum + Number(op.return_amount), 0);
    const monthCoopDelta = goalsCoopChanges.reduce((sum, c) => sum + Number(c.delta), 0);
    const monthlyProfit = monthReturn - monthInvested + monthCoopDelta;

    return { todayProfit, weeklyProfit, monthlyProfit };
  }, [goalsOperations, goalsCoopChanges]);

  // Calculate top methods for AI context
  const topMethods = useMemo(() => {
    const profitByMethod: Record<string, { name: string; profit: number }> = {};
    
    operations.forEach(op => {
      const method = methods.find(m => m.id === op.method_id);
      if (method) {
        if (!profitByMethod[method.id]) {
          profitByMethod[method.id] = { name: method.name, profit: 0 };
        }
        profitByMethod[method.id].profit += Number(op.return_amount) - Number(op.invested_amount);
      }
    });
    
    return Object.values(profitByMethod)
      .sort((a, b) => b.profit - a.profit)
      .slice(0, 3)
      .map(m => m.name);
  }, [operations, methods]);

  // AI Assistant context
  const aiContext = useMemo(() => ({
    totalProfit: profit,
    totalExpenses,
    netBalance,
    operationsCount: operations.length,
    todayProfit: todayStats.todayProfit,
    weeklyProfit: goalsProfit.weeklyProfit,
    topMethods,
  }), [profit, totalExpenses, netBalance, operations.length, todayStats.todayProfit, goalsProfit.weeklyProfit, topMethods]);


  const formatCurrency = (value: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);

  const handleDeleteOperation = async (id: string) => {
    // Guarda o método antes de apagar, para a notificação dizer qual operação saiu.
    const apagada = allTimeOperations.find(op => op.id === id) ?? operations.find(op => op.id === id);
    const { error } = await deleteOperation(id);
    if (error) toast({ title: 'Erro', description: error.message, variant: 'destructive' });
    else {
      toast({ title: 'Operação excluída' });
      notify('op_delete', { methodName: methods.find(m => m.id === apagada?.method_id)?.name });
    }
  };

  // Salva uma operação (nova ou editada) e, se deu certo, manda a notificação para o próprio usuário:
  // Green/Red com o total do dia e a sequência, ou "operação atualizada".
  // Também avisa quando essa operação fez a pessoa bater uma meta.
  const handleSubmitOperation = async (data: {
    method_id: string;
    invested_amount: number;
    return_amount: number;
    operation_date: string;
    notes?: string;
  }) => {
    const editando = editingOperation;
    const result = editando ? await updateOperation(editando.id, data) : await createOperation(data);
    if (result.error) return result;

    const lucro = Number(data.return_amount) - Number(data.invested_amount);
    const methodName = methods.find(m => m.id === data.method_id)?.name;

    if (editando) {
      notify('op_edit', { methodName, profit: lucro });
      return result;
    }

    const today = format(new Date(), 'yyyy-MM-dd');
    const ehHoje = data.operation_date === today;

    // Sequência: quantas operações seguidas (das mais recentes para trás) tiveram o mesmo resultado
    // que esta (todas Green ou todas Red), contando com a nova.
    const ordenadas = [...allTimeOperations].sort((a, b) => b.created_at.localeCompare(a.created_at));
    let streak = 1;
    for (const op of ordenadas) {
      const l = Number(op.return_amount) - Number(op.invested_amount);
      if ((l >= 0) !== (lucro >= 0)) break;
      streak++;
    }

    notify(lucro >= 0 ? 'op_profit' : 'op_loss', {
      methodName,
      profit: lucro,
      dailyTotal: (ehHoje ? todayStats.todayProfit : 0) + lucro,
      streak,
    });

    // Meta batida: compara o progresso de antes com o de depois desta operação.
    // Só vale para operação de hoje (é o que as metas diária, semanal e mensal contam).
    if (ehHoje && lucro > 0) {
      const progressoAntes = {
        daily: goalsProfit.todayProfit,
        weekly: goalsProfit.weeklyProfit,
        monthly: goalsProfit.monthlyProfit,
      };
      for (const goal of goals) {
        const antes = progressoAntes[goal.goal_type];
        const alvo = Number(goal.target_amount);
        if (antes < alvo && antes + lucro >= alvo) {
          notify('goal_achieved', { name: goal.title, overflow: antes + lucro - alvo });
        }
      }
    }

    return result;
  };

  const handleTestPush = async () => {
    if (!user) return;
    setIsTestingPush(true);
    try {
       // Confere também o vínculo com esta conta, mesmo quando o navegador já tem uma inscrição.
       // Se não conseguir ativar, mostra a etapa e o erro antes de tentar enviar a notificação de teste.
       if (push.isSupported) {
         const result = await push.subscribe();
         if (!result.ok) {
           toast({ title: 'Não foi possível ativar', description: result.motivo, variant: 'destructive', duration: 15000 });
           return;
         }
       }

       const payload = buildNotificationPayload(
         'op_profit',
         { methodName: 'Estratégia ABC', profit: 45.2, dailyTotal: 320.8, streak: 3 },
         user.id,
         profile?.notification_settings
       );

       const { data, error } = await supabase.functions.invoke('send-push-notification', {
         body: {
           user_id: user.id,
           title: payload.title,
           body: payload.body,
           url: payload.url,
           tag: payload.tag,
           silent: payload.silent,
           vibrate: payload.vibrate,
         },
       });

       if (error) throw error;

       const sent = (data as { sent?: number })?.sent ?? 0;
       if (sent > 0) {
         toast({ title: 'Sucesso', description: 'Notificação de teste enviada!' });
       } else {
         toast({ title: 'Aviso', description: 'Nenhum dispositivo inscrito. Ative as notificações primeiro.', variant: 'destructive' });
       }
    } catch (e) {
      console.error('[push test] unexpected', e);
      toast({ title: 'Erro', description: 'Erro inesperado ao testar notificação.', variant: 'destructive' });
    } finally {
      setIsTestingPush(false);
    }
  };


  const handleDeleteExpense = async (id: string) => {
    const { error } = await deleteExpense(id);
    if (error) toast({ title: 'Erro', description: error.message, variant: 'destructive' });
    else toast({ title: 'Gasto excluído' });
  };

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-4">
          <div className="w-8 h-8 border-3 border-primary border-t-transparent rounded-full animate-spin" />
          <p className="text-muted-foreground animate-pulse">Carregando...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/auth" replace />;
  }

  if (showWelcomeSplash) {
    return (
      <DashboardWelcomeSplash
        userName={profile?.full_name || null}
        isNewUser={isNewUser}
        onFinish={handleWelcomeSplashFinish}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col w-full bg-background">
        {/* Layered ambient background — OLED cockpit */}
        <div className="fixed inset-0 bg-background pointer-events-none" />
        <div className="fixed inset-0 bg-[radial-gradient(circle_at_80%_20%,_hsl(155_100%_50%_/_0.04),_transparent_50%)] pointer-events-none" />
        <div className="fixed inset-0 bg-[radial-gradient(circle_at_20%_80%,_hsl(210_100%_60%_/_0.03),_transparent_50%)] pointer-events-none" />
        
        {/* Unified Header - spans full width */}
        <div className="relative z-20">
          <DashboardHeader
            onOpenNewOperation={() => { setEditingOperation(null); setOperationDialogOpen(true); }}
            mobileNav={
              <MobileNav
                currentTab={currentTab}
                onTabChange={setCurrentTab}
                onSignOut={handleSignOut}
              />
            }
          />
        </div>

        {/* Main content area with sidebar */}
        <div className="flex flex-1 relative overflow-hidden">
          {/* Desktop Sidebar - hidden on mobile */}
          <div className="hidden md:flex h-[calc(100vh-65px)] relative z-10">
            <DashboardSidebar
              currentTab={currentTab}
              onTabChange={setCurrentTab}
              onSignOut={handleSignOut}
              newTutorialsCount={0}
            />
          </div>
          
          <div className="flex-1 relative flex flex-col min-w-0 overflow-hidden">

          <main className="flex-1 p-2 sm:p-3 md:p-4 lg:p-5 space-y-2 md:space-y-3 overflow-auto">
            {currentTab !== 'comparison' && (
              <DateFilter dateRange={dateRange} onDateRangeChange={setDateRange}>
                <div className="flex items-center gap-1.5 sm:gap-2 ml-auto">
                  {/* Só aceita o clique depois da preparação das notificações. */}
                  <Button
                    size="sm" 
                    variant="outline" 
                    onClick={handleTestPush}
                    disabled={isTestingPush || push.isPreparing}
                    className="h-8 text-[10px] sm:text-xs px-2 gap-1 bg-primary/5 border-primary/20 hover:bg-primary/10"
                  >
                    {isTestingPush ? <Loader2 className="h-3 w-3 animate-spin" /> : <Send className="h-3 w-3" />}
                    Testar Realtime
                  </Button>
                  <AiAssistant context={aiContext} embedded />
                </div>

              </DateFilter>
            )}
            {currentTab === 'comparison' && (
              <div className="flex items-center gap-1.5 sm:gap-2 justify-end">
                <AiAssistant context={aiContext} embedded />
              </div>
            )}

            {/* Mobile section title */}
            <div className="md:hidden flex items-center gap-2 px-1">
              <span className="text-sm font-medium text-foreground">
                {currentTab === 'overview' && 'Visão Geral'}
                {currentTab === 'my-operations' && 'Minhas Operações'}
                {currentTab === 'my-expenses' && 'Meus Gastos'}
                {currentTab === 'comparison' && 'Comparativo'}
                {currentTab === 'surebet' && 'Calculadora Surebet'}
                {currentTab === 'team' && 'Meu Time'}
                {currentTab === 'individual' && 'Usuários Individuais'}
                {currentTab === 'global' && 'Visão Global'}
              </span>
            </div>

            {/* Content based on current tab */}
            {/* Overview Tab */}
            {currentTab === 'overview' && (
              <div className="space-y-2 animate-fade-in">
                {/* Welcome + Promo inline on desktop */}
                <div className="grid grid-cols-1 xl:grid-cols-[1fr_auto] gap-2 items-stretch">
                  <WelcomeCard
                    userName={profile?.full_name ?? null}
                    todayProfit={todayStats.todayProfit}
                    todayOperations={todayStats.todayOperations}
                    dailyGoalProgress={(() => {
                      const dailyGoal = goals.find(g => g.goal_type === 'daily');
                      if (!dailyGoal) return 0;
                      return Math.min((goalsProfit.todayProfit / dailyGoal.target_amount) * 100, 100);
                    })()}
                    allOperations={allTimeOperations}
                  />
                </div>
                
                {/* Stats row */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-1.5 lg:gap-2">
                  <StatsCard 
                    title="Lucro Bruto" 
                    value={formatCurrency(profit)} 
                    trend={profit >= 0 ? 'up' : 'down'}
                    icon={<TrendingUp className="h-4 w-4 md:h-5 md:w-5 text-success" />} 
                    className="animation-delay-100"
                  />
                  <StatsCard 
                    title="Lucro Líquido" 
                    value={formatCurrency(netBalance)} 
                    trend={netBalance >= 0 ? 'up' : 'down'} 
                    icon={<TrendingUp className="h-4 w-4 md:h-5 md:w-5 text-success" />} 
                    className="animation-delay-200"
                  />
                  <StatsCard 
                    title="Total Gastos" 
                    value={formatCurrency(totalExpenses)} 
                    trend="down"
                    icon={<TrendingDown className="h-4 w-4 md:h-5 md:w-5 text-destructive" />} 
                    className="animation-delay-300"
                  />
                  <StatsCard 
                    title="Gastos Op." 
                    value={formatCurrency(opTotal)} 
                    trend="down"
                    icon={<Briefcase className="h-4 w-4 md:h-5 md:w-5 text-destructive" />} 
                    className="animation-delay-350"
                  />
                  <StatsCard 
                    title="ROI" 
                    value={`${totalInvested > 0 ? ((profit / totalInvested) * 100).toFixed(1) : '0.0'}%`} 
                    trend={profit >= 0 ? 'up' : 'down'} 
                    icon={<span className="text-xs font-bold text-muted-foreground">%</span>} 
                    className="animation-delay-400"
                  />
                  <StatsCard 
                    title="Investido" 
                    value={formatCurrency(totalInvested)} 
                    icon={<Wallet className="h-4 w-4 md:h-5 md:w-5 text-muted-foreground" />} 
                    className="animation-delay-500"
                  />
                </div>

                {/* Main content: Heatmap + ProfitByMethod + Goals/Expenses */}
                <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-2">
                  <ResultsHeatmap 
                    operations={allTimeOperations} 
                    coopChanges={allTimeCoopChanges}
                    expenses={allTimeExpenses}
                  />
                  <ProfitByMethodCard operations={operations} methods={methods} coopChanges={coopChangesWithType} />
                  <div className="space-y-2 lg:col-span-2 xl:col-span-1">
                    <GoalsCard
                      goals={goals}
                      todayProfit={goalsProfit.todayProfit}
                      weeklyProfit={goalsProfit.weeklyProfit}
                      monthlyProfit={goalsProfit.monthlyProfit}
                      onCreate={createGoal}
                      onUpdate={updateGoal}
                      onDelete={deleteGoal}
                    />
                    <UpcomingExpensesCard expenses={upcomingExpenses} />
                  </div>
                </div>
              </div>
            )}

            {currentTab === 'my-operations' && (
              <div className="space-y-4 animate-fade-in">
                {/* Sub-tabs */}
                <div className="flex gap-1 p-1 bg-muted/30 rounded-xl w-fit">
                  <button
                    onClick={() => setOperationsSubTab('apostas')}
                    className={cn(
                      "px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200",
                      operationsSubTab === 'apostas'
                        ? "bg-background text-foreground shadow-sm"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    Apostas
                  </button>
                  <button
                    onClick={() => setOperationsSubTab('coop')}
                    className={cn(
                      "px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200",
                      operationsSubTab === 'coop'
                        ? "bg-background text-foreground shadow-sm"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    Coop + CPA
                  </button>
                </div>

                {operationsSubTab === 'apostas' && (
                  <OperationsTable
                    operations={operations}
                    isLoading={opsLoading}
                    onAdd={() => { setEditingOperation(null); setOperationDialogOpen(true); }}
                    onEdit={(op) => { setEditingOperation(op); setOperationDialogOpen(true); }}
                    onDelete={handleDeleteOperation}
                  />
                )}

                {operationsSubTab === 'coop' && (
                  <Suspense fallback={<TabLoader />}>
                    <CooperationTab dateRange={dateRange} />
                  </Suspense>
                )}
              </div>
            )}

            {currentTab === 'my-expenses' && (
              <div className="space-y-6 animate-fade-in">
                <ExpenseCategoryManager
                  categories={categories}
                  onCreateCategory={createCategory}
                  onUpdateCategory={updateCategory}
                  onDeleteCategory={deleteCategory}
                />
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <ExpensesTable
                    expenses={expenses}
                    isLoading={expLoading}
                    onAdd={() => { setEditingExpense(null); setExpenseDialogOpen(true); }}
                    onEdit={(exp) => { setEditingExpense(exp); setExpenseDialogOpen(true); }}
                    onDelete={handleDeleteExpense}
                  />
                  <OperationalExpensesTable
                    expenses={opExpenses}
                    isLoading={opExpLoading}
                    onAdd={() => { setEditingOpExpense(null); setOpExpenseDialogOpen(true); }}
                    onEdit={(exp) => { setEditingOpExpense(exp); setOpExpenseDialogOpen(true); }}
                    onDelete={async (id) => {
                      const { error } = await deleteOpExpense(id);
                      if (error) toast({ title: 'Erro', description: error.message, variant: 'destructive' });
                      else toast({ title: 'Gasto operacional excluído' });
                    }}
                  />
                </div>
              </div>
            )}

            {currentTab === 'comparison' && (
              <div className="animate-fade-in">
                <ComparisonTab />
              </div>
            )}


            {isAdmin && currentTab === 'individual' && (
              <Suspense fallback={<TabLoader />}>
                <div className="animate-fade-in">
                  <AdminIndividualTab dateRange={dateRange} />
                </div>
              </Suspense>
            )}

            {currentTab === 'surebet' && (
              <Suspense fallback={<TabLoader />}>
                <div className="animate-fade-in">
                  <SurebetCalculator />
                </div>
              </Suspense>
            )}

            {currentTab === 'team' && (
              <Suspense fallback={<TabLoader />}>
                <div className="animate-fade-in">
                  <TeamTab dateRange={dateRange} />
                </div>
              </Suspense>
            )}

            {isAdmin && currentTab === 'global' && (
              <Suspense fallback={<TabLoader />}>
                <div className="animate-fade-in">
                  <AdminGlobalTab dateRange={dateRange} />
                </div>
              </Suspense>
            )}
          </main>
          </div>
        </div>
        <OperationDialog
          open={operationDialogOpen}
          onOpenChange={setOperationDialogOpen}
          operation={editingOperation}
          methods={methods}
          onSubmit={handleSubmitOperation}
          onCreateMethod={createMethod}
          onDeleteMethod={deleteMethod}
        />

        <ExpenseDialog
          open={expenseDialogOpen}
          onOpenChange={setExpenseDialogOpen}
          expense={editingExpense}
          categories={categories}
          onSubmit={async (data) => {
            if (editingExpense) return updateExpense(editingExpense.id, data);
            const result = await createExpense(data);
            // Gasto novo: notificação silenciosa para o próprio usuário.
            if (!result.error) notify('expense_create', { amount: data.amount, name: data.description });
            return result;
          }}
        />

        <OperationalExpenseDialog
          open={opExpenseDialogOpen}
          onOpenChange={setOpExpenseDialogOpen}
          expense={editingOpExpense}
          categories={categories}
          onSubmit={async (data) => {
            if (editingOpExpense) return updateOpExpense(editingOpExpense.id, data);
            const result = await createOpExpense(data);
            // Gasto operacional novo: notificação silenciosa para o próprio usuário.
            if (!result.error) notify('op_expense_create', { amount: data.amount, name: data.description });
            return result;
          }}
        />
      </div>
  );
}
