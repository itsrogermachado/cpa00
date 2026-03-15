import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';

export interface Suggestion {
  id: string;
  user_id: string;
  title: string;
  description: string;
  is_anonymous: boolean;
  status: string;
  admin_response: string | null;
  responded_at: string | null;
  created_at: string;
  updated_at: string;
  // joined
  profile?: { full_name: string | null } | null;
}

export function useSuggestions() {
  const { user, isAdmin } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: suggestions = [], isLoading } = useQuery({
    queryKey: ['suggestions', user?.id, isAdmin],
    queryFn: async () => {
      if (!user) return [];

      // Admin sees all; user sees own
      let query = supabase
        .from('suggestions')
        .select('*')
        .order('created_at', { ascending: false });

      const { data, error } = await query;
      if (error) throw error;

      // For admin, fetch profile names for non-anonymous suggestions
      if (isAdmin && data.length > 0) {
        const userIds = data
          .filter((s: any) => !s.is_anonymous)
          .map((s: any) => s.user_id);

        if (userIds.length > 0) {
          const { data: profiles } = await supabase
            .from('profiles')
            .select('id, full_name')
            .in('id', userIds);

          const profileMap = new Map(profiles?.map((p: any) => [p.id, p]) || []);
          return data.map((s: any) => ({
            ...s,
            profile: s.is_anonymous ? null : profileMap.get(s.user_id) || null,
          }));
        }
      }

      return data as Suggestion[];
    },
    enabled: !!user,
  });

  const createSuggestion = async (data: { title: string; description: string; is_anonymous: boolean }) => {
    if (!user) return;
    const { error } = await supabase.from('suggestions').insert({
      user_id: user.id,
      title: data.title,
      description: data.description,
      is_anonymous: data.is_anonymous,
    });
    if (error) {
      toast({ title: 'Erro ao enviar sugestão', description: error.message, variant: 'destructive' });
      throw error;
    }
    toast({ title: 'Sugestão enviada!', description: 'Obrigado pelo feedback.' });
    queryClient.invalidateQueries({ queryKey: ['suggestions'] });
  };

  const respondSuggestion = async (id: string, response: string, status: string) => {
    const { error } = await supabase
      .from('suggestions')
      .update({ admin_response: response, status, responded_at: new Date().toISOString() })
      .eq('id', id);
    if (error) {
      toast({ title: 'Erro', description: error.message, variant: 'destructive' });
      throw error;
    }
    toast({ title: 'Resposta salva!' });
    queryClient.invalidateQueries({ queryKey: ['suggestions'] });
  };

  const deleteSuggestion = async (id: string) => {
    const { error } = await supabase.from('suggestions').delete().eq('id', id);
    if (error) {
      toast({ title: 'Erro', description: error.message, variant: 'destructive' });
      throw error;
    }
    queryClient.invalidateQueries({ queryKey: ['suggestions'] });
  };

  return { suggestions, isLoading, createSuggestion, respondSuggestion, deleteSuggestion };
}
