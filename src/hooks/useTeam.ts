import { useState, useEffect, useCallback } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { FinancialPeriod, periodBounds, businessDate } from '@/lib/financialPeriod';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import { chamarFuncao } from '@/lib/rpc';

export interface TeamMember {
  id: string;
  manager_id: string;
  operator_id: string;
  nickname: string | null;
  team_name: string;
  created_at: string;
  operator_profile?: {
    full_name: string | null;
    email: string | null;
    avatar_url: string | null;
  };
}

export interface TeamOperatorStats {
  operator_id: string;
  nickname: string | null;
  full_name: string | null;
  email: string | null;
  avatar_url: string | null;
  total_operations: number;
  total_invested: number;
  total_return: number;
  total_profit: number;
  total_expenses: number;
  net_profit: number;
}

export interface MyTeamInfo {
  manager_id: string;
  manager_profile?: {
    full_name: string | null;
    email: string | null;
    avatar_url: string | null;
  };
  team_name: string;
  teammates: {
    id: string;
    nickname: string | null;
    full_name: string | null;
    avatar_url: string | null;
  }[];
}

// Formato do que a função do banco get_my_team devolve.
interface MyTeamRpc {
  manager_id: string;
  team_name: string;
  manager: { full_name: string | null; email: string | null; avatar_url: string | null };
  teammates: MyTeamInfo['teammates'];
}

// Hook da aba "Meu Time".
// Serve para as duas visões: a do gestor (lista e números dos operadores)
// e a do operador (de qual time ele faz parte e quem são os colegas).
export function useTeam(dateRange?: FinancialPeriod) {
  const { user } = useAuth();
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  const [myTeamInfo, setMyTeamInfo] = useState<MyTeamInfo | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [teamName, setTeamNameState] = useState('Meu Time');
  const queryClient = useQueryClient();

  // Lê o nome do time do gestor.
  // Não cria mais a linha do time aqui: ela nasce quando o primeiro operador é criado
  // (função create-team-operator) ou quando o gestor renomeia o time.
  const fetchTeamInfo = useCallback(async () => {
    if (!user) return;

    const { data: team, error } = await supabase
      .from('teams')
      .select('name')
      .eq('manager_id', user.id)
      .maybeSingle();

    if (error) console.error('Error fetching team:', error);
    setTeamNameState(team?.name || 'Meu Time');
  }, [user]);

  // Lê os operadores do time (visão do gestor), já com nome, e-mail e foto de cada um.
  const fetchTeamMembers = useCallback(async () => {
    if (!user) return;

    const { data, error } = await supabase
      .from('team_members')
      .select('*')
      .eq('manager_id', user.id)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching team members:', error);
      return;
    }

    // Busca os perfis dos operadores de uma vez só e junta com cada linha do time.
    const operatorIds = data?.map(m => m.operator_id) || [];
    if (operatorIds.length === 0) {
      setTeamMembers([]);
      return;
    }

    const { data: profiles } = await supabase
      .from('profiles')
      .select('id, full_name, email, avatar_url')
      .in('id', operatorIds);

    setTeamMembers(
      (data || []).map(member => ({
        ...member,
        operator_profile: profiles?.find(p => p.id === member.operator_id) || undefined,
      })),
    );
  }, [user]);

  // Lê o time do qual o usuário é OPERADOR (se for).
  // Usa a função do banco get_my_team, que devolve só nome, apelido e foto dos colegas
  // (o operador não tem permissão para ler o perfil completo de ninguém).
  const fetchMyTeamInfo = useCallback(async () => {
    if (!user) return;

    const { data, error } = await chamarFuncao<MyTeamRpc>('get_my_team');

    if (error || !data) {
      if (error) console.error('Error fetching my team:', error);
      setMyTeamInfo(null);
      return;
    }

    setMyTeamInfo({
      manager_id: data.manager_id,
      manager_profile: data.manager,
      team_name: data.team_name,
      teammates: data.teammates || [],
    });
  }, [user]);

  // Use the existing database RPC. A new period has its own cache entry,
  // so a slow request from a previous period cannot replace the current data.
  const { start, end } = periodBounds(dateRange);
  const startStr = start;
  const endStr = end || businessDate();
  const membershipKey = teamMembers.map(member => member.operator_id + ':' + (member.nickname || '')).sort().join('|');
  const statsQuery = useQuery({
    queryKey: ['team-stats', user?.id, startStr, endStr, membershipKey],
    enabled: !!user && teamMembers.length > 0 && !isLoading,
    queryFn: async ({ signal }) => {
      const rpc = supabase.rpc.bind(supabase) as unknown as (
        name: string, args: Record<string, unknown>,
      ) => { abortSignal(signal: AbortSignal): PromiseLike<{ data: TeamOperatorStats[] | null; error: unknown }> };
      const { data, error } = await rpc('get_team_stats', {
        p_manager: user!.id,
        p_start: startStr,
        p_end: endStr,
      }).abortSignal(signal);
      if (error) throw error;
      return (data || []).map(s => ({
        ...s,
        total_operations: Number(s.total_operations),
        total_invested: Number(s.total_invested),
        total_return: Number(s.total_return),
        total_profit: Number(s.total_profit),
        total_expenses: Number(s.total_expenses),
        net_profit: Number(s.net_profit),
      }));
    },
    staleTime: 30_000,
    refetchOnWindowFocus: true,
  });
  const teamStats = statsQuery.data ?? [];
  const isLoadingStats = teamMembers.length > 0 && (isLoading || statsQuery.isLoading);
  const statsError = statsQuery.isError;
  const fetchTeamStats = () => queryClient.invalidateQueries({ queryKey: ['team-stats', user?.id] });

  // Cria a conta de um operador novo (só o gestor).
  // Quem faz o trabalho é a função do servidor create-team-operator, que também confere
  // se o e-mail já existe e se quem pediu não é operador de outro time.
  const createOperator = async (data: {
    email: string;
    password: string;
    fullName: string;
    nickname?: string;
    username?: string;
    whatsapp?: string;
  }) => {
    if (!user) return { error: 'Usuário não autenticado' };

    try {
      const { data: resData, error: resError } = await supabase.functions.invoke('create-team-operator', {
        body: {
          email: data.email,
          password: data.password,
          fullName: data.fullName,
          nickname: data.nickname,
          username: data.username,
          whatsapp: data.whatsapp,
        },
      });

      // Quando o servidor responde com erro, a mensagem dele vem no corpo; mostramos ela.
      const serverMsg = (resData as { error?: string } | null)?.error;
      if (serverMsg) {
        toast.error(serverMsg);
        return { error: serverMsg };
      }

      if (resError) {
        const msg = resError.message || 'Erro ao criar operador';
        toast.error(msg);
        return { error: msg };
      }

      toast.success('Operador criado com sucesso!');
      await Promise.all([fetchTeamMembers(), fetchTeamInfo()]);
      return { error: null, operator: (resData as { operator?: unknown } | null)?.operator };
    } catch (error) {
      console.error('Error creating operator:', error);
      const msg = error instanceof Error ? error.message : 'Erro ao criar operador';
      toast.error(msg);
      return { error: msg };
    }
  };

  // Tira um operador do time (a conta dele continua existindo).
  const removeTeamMember = async (memberId: string) => {
    const { error } = await supabase
      .from('team_members')
      .delete()
      .eq('id', memberId);

    if (error) {
      console.error('Error removing member:', error);
      toast.error('Erro ao remover membro');
      return;
    }

    toast.success('Membro removido do time.');
    await fetchTeamMembers();
  };

  // Troca o apelido de um operador (é a única coluna que o gestor pode mudar).
  const updateNickname = async (memberId: string, nickname: string) => {
    const { error } = await supabase
      .from('team_members')
      .update({ nickname })
      .eq('id', memberId);

    if (error) {
      console.error('Error updating nickname:', error);
      toast.error('Erro ao atualizar apelido');
      return;
    }

    toast.success('Apelido atualizado!');
    await fetchTeamMembers();
  };

  // Renomeia o time. Se a linha do time ainda não existe, ela é criada aqui.
  const updateTeamName = async (newName: string) => {
    if (!user) return;

    const { error } = await supabase
      .from('teams')
      .upsert(
        { manager_id: user.id, name: newName },
        { onConflict: 'manager_id' }
      );

    if (error) {
      console.error('Error updating team name:', error);
      toast.error('Erro ao atualizar nome do time');
      return;
    }

    setTeamNameState(newName);
    toast.success('Nome do time atualizado!');
  };

  // Ao abrir a aba: carrega nome do time, operadores e o time do qual a pessoa é operadora.
  useEffect(() => {
    if (user) {
      setIsLoading(true);
      Promise.all([fetchTeamInfo(), fetchTeamMembers(), fetchMyTeamInfo()]).finally(() => {
        setIsLoading(false);
      });
    }
  }, [user, fetchTeamInfo, fetchTeamMembers, fetchMyTeamInfo]);

  // Totais do time inteiro (soma de todos os operadores).
  const teamTotals = {
    totalOperations: teamStats.reduce((sum, s) => sum + s.total_operations, 0),
    totalInvested: teamStats.reduce((sum, s) => sum + s.total_invested, 0),
    totalReturn: teamStats.reduce((sum, s) => sum + s.total_return, 0),
    totalProfit: teamStats.reduce((sum, s) => sum + s.total_profit, 0),
    totalExpenses: teamStats.reduce((sum, s) => sum + s.total_expenses, 0),
    netProfit: teamStats.reduce((sum, s) => sum + s.net_profit, 0),
  };

  return {
    teamMembers,
    myTeamInfo,
    teamStats,
    teamTotals,
    teamName,
    isLoading,
    isLoadingStats,
    statsError,
    createOperator,
    removeTeamMember,
    updateNickname,
    updateTeamName,
    // Recalcula só os números (usado quando chega atividade nova de um operador).
    refetchStats: fetchTeamStats,
    // "Atualizar": recarrega tudo, inclusive os números.
    refetch: () => Promise.all([fetchTeamInfo(), fetchTeamMembers(), fetchMyTeamInfo(), fetchTeamStats()]),
  };
}

