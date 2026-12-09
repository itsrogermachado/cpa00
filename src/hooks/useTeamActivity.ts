import { useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

// Uma linha do histórico do time (tabela team_activity).
// O próprio banco grava essas linhas quando um operador cria, edita ou apaga
// uma operação ou uma cooperação/CPA, já com a frase pronta em title/body.
export interface TeamActivity {
  id: string;
  manager_id: string;
  operator_id: string;
  kind:
    | 'op_create' | 'op_update' | 'op_delete'
    | 'coop_create' | 'coop_update' | 'coop_delete'
    | 'expense_create' | 'expense_update' | 'op_expense_create' | 'op_expense_update'
    | 'goal_create' | 'goal_update';
  amount: number;
  previous_amount: number | null;
  operator_name: string | null;
  method_name: string | null;
  title: string;
  body: string;
  created_at: string;
}

// Lista as últimas ações dos operadores do gestor logado.
// `limite` controla quantas linhas buscar (o botão "carregar mais" aumenta);
// `operatorId` filtra por um operador só (vazio = todos).
export function useTeamActivity(limite: number, operatorId?: string) {
  const { user } = useAuth();

  return useQuery({
    queryKey: ['team-activity', user?.id, limite, operatorId ?? 'todos'],
    queryFn: async () => {
      let query = supabase
        // A tabela é nova e ainda não está no arquivo de tipos gerado; por isso o "as never".
        .from('team_activity' as never)
        .select('*')
        .eq('manager_id', user!.id)
        .order('created_at', { ascending: false })
        .limit(limite);
      if (operatorId) query = query.eq('operator_id', operatorId);
      const { data, error } = await query;
      if (error) throw error;
      return (data ?? []) as unknown as TeamActivity[];
    },
    enabled: !!user,
    // O ouvinte ao vivo abaixo já avisa quando chega coisa nova, então não precisa ficar rebuscando.
    staleTime: Infinity,
  });
}

// Ouvinte ao vivo do gestor: quando um operador faz alguma coisa, aparece um aviso
// na tela (em qualquer aba do painel) e o histórico se atualiza sozinho.
// O push no celular é mandado pelo servidor, não por aqui.
export function useTeamActivityAlerts() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!user) return;

    const channel = supabase
      .channel(`team-activity:${user.id}`)
      .on(
        'postgres_changes',
        // Só as linhas novas em que eu sou o gestor.
        { event: 'INSERT', schema: 'public', table: 'team_activity', filter: `manager_id=eq.${user.id}` },
        (payload) => {
          const atividade = payload.new as TeamActivity;
          toast(atividade.title, { description: atividade.body, duration: 6000 });
          // Faz o cartão "Atividade do time" e os números da aba Meu Time se atualizarem.
          queryClient.invalidateQueries({ queryKey: ['team-activity', user.id] });
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user, queryClient]);
}
