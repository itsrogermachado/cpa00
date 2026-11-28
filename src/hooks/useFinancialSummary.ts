import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { businessDate, FinancialPeriod, periodBounds } from '@/lib/financialPeriod';
import { fetchAllPages } from '@/lib/fetchAllPages';

export interface FinancialSummary {
  user_id: string;
  operations_count: number;
  operations_invested: number;
  total_return: number;
  cooperation_invested: number;
  cooperation_profit: number;
  cpa_profit: number;
  coop_records: number;
  cpa_records: number;
  total_invested: number;
  gross_profit: number;
  expenses: number;
  operational_expenses: number;
  net_profit: number;
  history_mismatches: number;
}

const numericFields = [
  'operations_count', 'operations_invested', 'total_return', 'cooperation_invested',
  'cooperation_profit', 'cpa_profit', 'coop_records', 'cpa_records', 'total_invested',
  'gross_profit', 'expenses', 'operational_expenses', 'net_profit', 'history_mismatches',
] as const;

interface SummaryQuery extends PromiseLike<{ data: FinancialSummary[] | null; error: unknown }> {
  abortSignal(signal: AbortSignal): SummaryQuery;
  order(column: string): SummaryQuery;
  range(from: number, to: number): SummaryQuery;
}

function normalize(row: FinancialSummary): FinancialSummary {
  const summary = { user_id: row.user_id } as FinancialSummary;
  for (const field of numericFields) {
    const value = Number(row[field]);
    if (!Number.isFinite(value)) throw new Error('Valor financeiro inválido');
    summary[field] = value;
  }
  return summary;
}

export function useFinancialSummary(period: FinancialPeriod, showAll = false, enabled = true) {
  const { user, isAdmin, isLoading: authLoading } = useAuth();
  const actorId = user?.id;
  const scope = showAll && isAdmin ? null : actorId ?? null;
  const { start, end } = periodBounds(period);
  const today = businessDate();
  return useQuery({
    queryKey: ['financial-summary', actorId, scope, start, end, today],
    enabled: enabled && !!actorId && !authLoading && (!showAll || isAdmin),
    queryFn: async ({ signal }) => {
      // Generated Supabase types are refreshed by Lovable after the migration.
      const rpc = supabase.rpc.bind(supabase) as unknown as (
        name: string,
        args: Record<string, unknown>,
      ) => SummaryQuery;
      const data = await fetchAllPages((from, to) => rpc('get_financial_summary', {
        p_start: start,
        p_end: end,
        p_user: scope,
      }).order('user_id').range(from, to).abortSignal(signal));
      if (!showAll && data.length !== 1) throw new Error('Sem resposta para o resumo financeiro');
      return data.map(normalize);
    },
    // A report is small and should refresh when the dashboard is reopened.
    staleTime: 30_000,
    refetchOnWindowFocus: true,
  });
}
