import { useState, useEffect, useCallback, useRef } from 'react';
import { format } from 'date-fns';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import { localDayStart, localDayEnd } from '@/lib/dateOnly';
import { useTeamRealtime } from './useTeamRealtime';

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

export function useTeam(dateRange?: { start: Date; end: Date }) {
  const { user } = useAuth();
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  const [myTeamInfo, setMyTeamInfo] = useState<MyTeamInfo | null>(null);
  const [teamStats, setTeamStats] = useState<TeamOperatorStats[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingStats, setIsLoadingStats] = useState(false);
  const [teamName, setTeamNameState] = useState('Meu Time');
  const PAGE_SIZE = 1000;

// Fetch team info from dedicated teams table
  const fetchTeamInfo = useCallback(async () => {
    if (!user) return;

    // Fetch or create team for manager
    const { data: team, error: teamError } = await supabase
      .from('teams')
      .select('name')
      .eq('manager_id', user.id)
      .maybeSingle();

    if (teamError) {
      console.error('Error fetching team:', teamError);
    }

    if (team) {
      setTeamNameState(team.name);
    } else {
      // Create team row if it doesn't exist (first time manager)
      const { error: insertError } = await supabase
        .from('teams')
        .insert({ manager_id: user.id, name: 'Meu Time' });
      if (!insertError) {
        setTeamNameState('Meu Time');
      }
    }
  }, [user]);

  // Fetch team members (as manager)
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

    // Fetch operator profiles
    const operatorIds = data?.map(m => m.operator_id) || [];
    if (operatorIds.length > 0) {
      const { data: profiles } = await supabase
        .from('profiles')
        .select('id, full_name, email, avatar_url')
        .in('id', operatorIds);

      const membersWithProfiles = data?.map(member => ({
        ...member,
        operator_profile: profiles?.find(p => p.id === member.operator_id) || undefined,
      })) || [];

      setTeamMembers(membersWithProfiles);
    } else {
      setTeamMembers([]);
    }
  }, [user]);

  // Fetch info about the team I belong to (as operator)
  const fetchMyTeamInfo = useCallback(async () => {
    if (!user) return;

    // Check if I'm an operator in any team
    const { data: membership, error } = await supabase
      .from('team_members')
      .select('manager_id')
      .eq('operator_id', user.id)
      .maybeSingle();

    if (error || !membership) {
      setMyTeamInfo(null);
      return;
    }

    // Get team name from teams table
    const { data: teamData } = await supabase
      .from('teams')
      .select('name')
      .eq('manager_id', membership.manager_id)
      .maybeSingle();

    // Get manager profile
    const { data: managerProfile } = await supabase
      .from('profiles')
      .select('full_name, email, avatar_url')
      .eq('id', membership.manager_id)
      .single();

    // Get all teammates (other operators in the same team)
    const { data: teammates } = await supabase
      .from('team_members')
      .select('operator_id, nickname')
      .eq('manager_id', membership.manager_id);

    // Get teammate profiles
    const teammateIds = teammates?.map(t => t.operator_id).filter(id => id !== user.id) || [];
    let teammateProfiles: { id: string; full_name: string | null; avatar_url: string | null }[] = [];
    
    if (teammateIds.length > 0) {
      const { data: profiles } = await supabase
        .from('profiles')
        .select('id, full_name, avatar_url')
        .in('id', teammateIds);
      teammateProfiles = profiles || [];
    }

    setMyTeamInfo({
      manager_id: membership.manager_id,
      manager_profile: managerProfile || undefined,
      team_name: teamData?.name || 'Meu Time',
      teammates: teammates
        ?.filter(t => t.operator_id !== user.id)
        .map(t => {
          const profile = teammateProfiles.find(p => p.id === t.operator_id);
          return {
            id: t.operator_id,
            nickname: t.nickname,
            full_name: profile?.full_name || null,
            avatar_url: profile?.avatar_url || null,
          };
        }) || [],
    });
  }, [user]);

  // Fetch team statistics (for managers)
  const fetchTeamStats = useCallback(async () => {
    if (!user || teamMembers.length === 0) {
      setTeamStats([]);
      return;
    }

    setIsLoadingStats(true);

    // Build date filter strings
    const startStr = dateRange ? format(dateRange.start, 'yyyy-MM-dd') : undefined;
    const endStr = dateRange ? format(dateRange.end, 'yyyy-MM-dd') : undefined;

    const fetchOperatorOperationTotals = async (operatorId: string) => {
      let from = 0;
      let totalOperations = 0;
      let totalInvested = 0;
      let totalReturn = 0;

      while (true) {
        let query = supabase
          .from('operations')
          .select('invested_amount, return_amount')
          .eq('user_id', operatorId);
        if (startStr) query = query.gte('operation_date', startStr);
        if (endStr) query = query.lte('operation_date', endStr);
        const { data, error } = await query
          .order('operation_date', { ascending: false })
          .order('created_at', { ascending: false })
          .order('id', { ascending: false })
          .range(from, from + PAGE_SIZE - 1);

        if (error) {
          console.error('Error fetching operator operations:', error);
          break;
        }

        const page = data ?? [];
        totalOperations += page.length;
        totalInvested += page.reduce((sum, op) => sum + Number(op.invested_amount), 0);
        totalReturn += page.reduce((sum, op) => sum + Number(op.return_amount), 0);

        if (page.length < PAGE_SIZE) break;
        from += PAGE_SIZE;
      }

      return { totalOperations, totalInvested, totalReturn };
    };

    const fetchOperatorExpenseTotals = async (operatorId: string) => {
      let from = 0;
      let totalExpenses = 0;

      while (true) {
        let query = supabase
          .from('expenses')
          .select('amount')
          .eq('user_id', operatorId);
        if (startStr) query = query.gte('expense_date', startStr);
        if (endStr) query = query.lte('expense_date', endStr);
        const { data, error } = await query
          .order('expense_date', { ascending: false })
          .order('created_at', { ascending: false })
          .order('id', { ascending: false })
          .range(from, from + PAGE_SIZE - 1);

        if (error) {
          console.error('Error fetching operator expenses:', error);
          break;
        }

        const page = data ?? [];
        totalExpenses += page.reduce((sum, exp) => sum + Number(exp.amount), 0);

        if (page.length < PAGE_SIZE) break;
        from += PAGE_SIZE;
      }

      return { totalExpenses };
    };

    const fetchOperatorCoopTotals = async (operatorId: string) => {
      let from = 0;
      let coopProfit = 0;
      let cpaProfit = 0;

      while (true) {
        let query = supabase
          .from('cooperation_changes')
          .select('delta, cooperation_id, cooperations(type)')
          .eq('user_id', operatorId);
        if (startStr) query = query.gte('created_at', localDayStart(startStr));
        if (endStr) query = query.lte('created_at', localDayEnd(endStr));
        const { data, error } = await query
          .order('created_at', { ascending: false })
          .order('id', { ascending: false })
          .range(from, from + PAGE_SIZE - 1);

        if (error) {
          console.error('Error fetching operator coop changes:', error);
          break;
        }

        const page = data ?? [];
        for (const change of page) {
          const type = (change.cooperations as any)?.type ?? 'coop';
          if (type === 'cpa') {
            cpaProfit += Number(change.delta);
          } else {
            coopProfit += Number(change.delta);
          }
        }

        if (page.length < PAGE_SIZE) break;
        from += PAGE_SIZE;
      }

      return { coopProfit, cpaProfit };
    };

    const stats = await Promise.all(
      teamMembers.map(async (member) => {
        const [opTotals, expTotals, coopTotals] = await Promise.all([
          fetchOperatorOperationTotals(member.operator_id),
          fetchOperatorExpenseTotals(member.operator_id),
          fetchOperatorCoopTotals(member.operator_id),
        ]);

        const totalProfit = (opTotals.totalReturn - opTotals.totalInvested) + coopTotals.coopProfit + coopTotals.cpaProfit;
        const netProfit = totalProfit - expTotals.totalExpenses;

        return {
          operator_id: member.operator_id,
          nickname: member.nickname,
          full_name: member.operator_profile?.full_name || null,
          email: member.operator_profile?.email || null,
          avatar_url: member.operator_profile?.avatar_url || null,
          total_operations: opTotals.totalOperations,
          total_invested: opTotals.totalInvested,
          total_return: opTotals.totalReturn,
          total_profit: totalProfit,
          total_expenses: expTotals.totalExpenses,
          net_profit: netProfit,
        };
      })
    );

    setTeamStats(stats);
    setIsLoadingStats(false);
  }, [user, teamMembers, PAGE_SIZE, dateRange]);

  // Create operator account (manager only)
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
      // Pre-check: verify if email already exists
      const { data: existingProfile } = await supabase
        .from('profiles')
        .select('id')
        .eq('email', data.email.toLowerCase().trim())
        .maybeSingle();

      if (existingProfile) {
        toast.error('Este email já está cadastrado no sistema. Use outro email.');
        return { error: 'Email já cadastrado' };
      }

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

      // When the backend returns non-2xx, supabase-js often surfaces a generic error message.
      // Prefer showing the backend's JSON error when present.
      const serverMsg = (resData as any)?.error as string | undefined;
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
      await fetchTeamMembers();
      return { error: null, operator: (resData as any)?.operator };
    } catch (error: any) {
      console.error('Error creating operator:', error);
      const msg = error?.message || 'Erro ao criar operador';
      toast.error(msg);
      return { error: msg };
    }
  };

  // Remove team member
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

  // Update nickname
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

  // Update team name in dedicated teams table
  const updateTeamName = async (newName: string) => {
    if (!user) return;

    // Upsert: update if exists, insert if not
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

  // Real-time subscriptions for managers
  useEffect(() => {
    if (!user || teamMembers.length === 0) return;

    const operatorIds = teamMembers.map(m => m.operator_id);
    let refreshTimeout: ReturnType<typeof setTimeout> | null = null;

    const handleStatsRefresh = (payload: any, type: string) => {
      const newUserId = payload.new?.user_id;
      const oldUserId = payload.old?.user_id;
      const targetUserId = newUserId || oldUserId;

      if (targetUserId && operatorIds.includes(targetUserId)) {
        // Show notification for new entries
        if (payload.eventType === 'INSERT') {
          const operator = teamMembers.find(m => m.operator_id === targetUserId);
          const name = operator?.nickname || operator?.operator_profile?.full_name || 'Um operador';
          
          let actionMsg = '';
          let valueMsg = '';
          
          if (type === 'operations') {
            actionMsg = 'registrou uma nova operação';
            valueMsg = `Valor: ${new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(payload.new.invested_amount)}`;
          } else if (type === 'expenses') {
            actionMsg = 'registrou uma nova despesa';
            valueMsg = `Valor: ${new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(payload.new.amount)}`;
          } else if (type === 'cooperation_changes') {
            actionMsg = 'teve uma alteração em Coop/CPA';
            valueMsg = `Delta: ${new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(payload.new.delta)}`;
          }

          if (actionMsg) {
            toast.info(`${name} ${actionMsg}!`, {
              description: valueMsg,
              position: 'top-right',
            });
          }
        }
        
        // Debounce refresh stats
        if (refreshTimeout) clearTimeout(refreshTimeout);
        refreshTimeout = setTimeout(() => {
          fetchTeamStats();
        }, 500);
      }
    };

    const channel = supabase
      .channel(`team-updates-${user.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'operations' }, (payload) => handleStatsRefresh(payload, 'operations'))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'expenses' }, (payload) => handleStatsRefresh(payload, 'expenses'))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'cooperation_changes' }, (payload) => handleStatsRefresh(payload, 'cooperation_changes'))
      .on('postgres_changes', { 
        event: '*', 
        schema: 'public', 
        table: 'team_members',
        filter: `manager_id=eq.${user.id}`
      }, () => {
        fetchTeamMembers();
      })
      .subscribe();

    return () => {
      if (refreshTimeout) clearTimeout(refreshTimeout);
      supabase.removeChannel(channel);
    };
  }, [user, teamMembers, fetchTeamStats, fetchTeamMembers]);

  // Initial fetch
  useEffect(() => {
    if (user) {
      setIsLoading(true);
      Promise.all([fetchTeamInfo(), fetchTeamMembers(), fetchMyTeamInfo()]).finally(() => {
        setIsLoading(false);
      });
    }
  }, [user, fetchTeamInfo, fetchTeamMembers, fetchMyTeamInfo]);

  // Fetch stats when team members change
  useEffect(() => {
    if (teamMembers.length > 0) {
      fetchTeamStats();
    } else {
      setTeamStats([]);
    }
  }, [teamMembers, fetchTeamStats]);

  // Calculate totals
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
    createOperator,
    removeTeamMember,
    updateNickname,
    updateTeamName,
    refetch: () => Promise.all([fetchTeamInfo(), fetchTeamMembers(), fetchMyTeamInfo(), fetchTeamStats()]),
  };
}
