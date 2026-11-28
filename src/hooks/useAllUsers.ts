import { useQuery } from '@tanstack/react-query';
import { fetchAllPages } from '@/lib/fetchAllPages';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

export interface UserProfile {
  id: string;
  full_name: string | null;
  avatar_url: string | null;
  email: string | null;
  role: 'admin' | 'user';
}

const EMPTY_USERS: UserProfile[] = [];

export function useAllUsers() {
  const { user, isAdmin, isLoading: authLoading } = useAuth();
  const query = useQuery({
    queryKey: ['all-users', user?.id],
    enabled: !!user && isAdmin && !authLoading,
    queryFn: async ({ signal }) => {
      const [profiles, roles] = await Promise.all([
        fetchAllPages((from,to) => supabase.from('profiles')
          .select('id, full_name, avatar_url, email').order('full_name').order('id')
          .range(from,to).abortSignal(signal)),
        fetchAllPages((from,to) => supabase.from('user_roles')
          .select('user_id, role').order('user_id').order('role')
          .range(from,to).abortSignal(signal)),
      ]);
      const admins = new Set(roles.filter(role => role.role === 'admin').map(role => role.user_id));
      return profiles.map(profile => ({
        ...profile,
        role: admins.has(profile.id) ? 'admin' : 'user',
      })) as UserProfile[];
    },
  });
  return { users: query.data ?? EMPTY_USERS, isLoading: authLoading || query.isLoading, isError: query.isError, refetch: query.refetch };
}
