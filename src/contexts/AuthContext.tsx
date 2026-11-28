import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { User, Session } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import { cancelarPushDoAparelho } from '@/lib/pushDevice';
import { apagarRascunhosDoUsuario } from '@/lib/rascunho';

interface AuthContextType {
  user: User | null;
  session: Session | null;
  isLoading: boolean;
  isAdmin: boolean;
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>;
  signUp: (email: string, password: string, fullName: string, username?: string, whatsapp?: string) => Promise<{ error: Error | null }>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [sessionLoading, setSessionLoading] = useState(true);
  const [roleUserId, setRoleUserId] = useState<string | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        setSession(session);
        // Toda vez que a pessoa volta para a aba ou para o app, a biblioteca de login avisa
        // "SIGNED_IN" de novo, com uma cópia nova do mesmo usuário. Antes, essa cópia nova
        // fazia o painel inteiro achar que o usuário tinha mudado e recarregar tudo, com
        // tela de "carregando" (parecia que a página tinha recarregado sozinha).
        // Agora: se é a mesma pessoa, mantém o usuário que já estava na tela.
        // Só troca quando muda a pessoa ou quando os dados dela foram editados (USER_UPDATED).
        const novo = session?.user ?? null;
        setUser((atual) =>
          atual && novo && atual.id === novo.id && event !== 'USER_UPDATED' ? atual : novo,
        );

        if (!session?.user) setIsAdmin(false);
      }
    );

    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      // Mesma regra de cima: não troca o usuário por uma cópia dele mesmo.
      const novo = session?.user ?? null;
      setUser((atual) => (atual && novo && atual.id === novo.id ? atual : novo));
      
      setSessionLoading(false);
    }).catch(() => setSessionLoading(false));

    return () => subscription.unsubscribe();
  }, []);

  // Refreshes of the same session do not repeat the role query. Ignore
  // responses from a previous account before changing the current role.
  useEffect(() => {
    const userId = user?.id;
    if (!userId) {
      setIsAdmin(false);
      setRoleUserId(null);
      return;
    }
    let cancelled = false;
    setIsAdmin(false);
    const loadRole = async () => {
      try {
        const { data, error } = await supabase.from('user_roles')
          .select('role').eq('user_id', userId).eq('role', 'admin').maybeSingle();
        if (!cancelled) setIsAdmin(!error && !!data);
      } catch {
        if (!cancelled) setIsAdmin(false);
      } finally {
        if (!cancelled) setRoleUserId(userId);
      }
    };
    void loadRole();
    return () => { cancelled = true; };
  }, [user?.id]);
  const isLoading = sessionLoading || (!!user && roleUserId !== user.id);

  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return { error: error as Error | null };
  };

  const signUp = async (email: string, password: string, fullName: string, username?: string, whatsapp?: string) => {
    const redirectUrl = `${window.location.origin}/`;
    
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: redirectUrl,
        data: {
          full_name: fullName,
        },
      },
    });

    // Save username and whatsapp to profile
    if (!error && data.user) {
      await supabase.from('profiles').update({
        username: username || null,
        whatsapp: whatsapp || null,
      }).eq('id', data.user.id);
    }
    
    return { error: error as Error | null };
  };

  const signOut = async () => {
    // Primeiro desliga as notificações deste aparelho para esta conta (precisa do login ainda).
    await cancelarPushDoAparelho();
    // Apaga os rascunhos de formulário desta conta guardados no aparelho.
    if (user) apagarRascunhosDoUsuario(user.id);
    await supabase.auth.signOut();
    setUser(null);
    setSession(null);
    setIsAdmin(false);
  };

  return (
    <AuthContext.Provider value={{ user, session, isLoading, isAdmin, signIn, signUp, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

