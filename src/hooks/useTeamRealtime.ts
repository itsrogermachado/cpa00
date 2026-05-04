import { useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';

export function useTeamRealtime(onUpdate?: () => void) {
  const { user } = useAuth();

  useEffect(() => {
    if (!user) return;

    let activeChannel: any = null;
    let operatorIds: string[] = [];

    const setupSubscription = async () => {
      // Get operator IDs for this manager
      const { data: members } = await supabase
        .from('team_members')
        .select('operator_id, nickname')
        .eq('manager_id', user.id);

      if (!members || members.length === 0) return;

      operatorIds = members.map(m => m.operator_id);
      
      const handleStatsRefresh = (payload: any, type: string) => {
        const newUserId = payload.new?.user_id;
        const oldUserId = payload.old?.user_id;
        const targetUserId = newUserId || oldUserId;

        if (targetUserId && operatorIds.includes(targetUserId)) {
          // Show notification for new entries
          if (payload.eventType === 'INSERT') {
            const operator = members.find(m => m.operator_id === targetUserId);
            const name = operator?.nickname || 'Um operador';
            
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
          
          if (onUpdate) onUpdate();
        }
      };

      activeChannel = supabase
        .channel(`global-team-updates-${user.id}`)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'operations' }, (payload) => handleStatsRefresh(payload, 'operations'))
        .on('postgres_changes', { event: '*', schema: 'public', table: 'expenses' }, (payload) => handleStatsRefresh(payload, 'expenses'))
        .on('postgres_changes', { event: '*', schema: 'public', table: 'cooperation_changes' }, (payload) => handleStatsRefresh(payload, 'cooperation_changes'))
        .subscribe();
    };

    setupSubscription();

    return () => {
      if (activeChannel) {
        supabase.removeChannel(activeChannel);
      }
    };
  }, [user, onUpdate]);
}
