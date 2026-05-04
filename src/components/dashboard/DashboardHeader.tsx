import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { ThemeToggle } from './ThemeToggle';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { LogOut, Plus, Sparkles, Shield, Download, Loader2, RefreshCw } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import logo from '@/assets/logo-00cpa.png';

interface DashboardHeaderProps {
  onOpenNewOperation: () => void;
  mobileNav?: React.ReactNode;
}

export function DashboardHeader({
  onOpenNewOperation,
  mobileNav,
}: DashboardHeaderProps) {
  const { signOut, isAdmin, session, user } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [isExporting, setIsExporting] = useState(false);
  const [profile, setProfile] = useState<{ full_name: string | null; avatar_url: string | null } | null>(null);

  useEffect(() => {
    if (user) {
      supabase
        .from('profiles')
        .select('full_name, avatar_url')
        .eq('id', user.id)
        .single()
        .then(({ data }) => {
          if (data) setProfile(data);
        });
    }
  }, [user]);

  const getInitials = () => {
    if (profile?.full_name) {
      return profile.full_name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
    }
    return user?.email?.[0]?.toUpperCase() || 'U';
  };
  
  const handleSignOut = async () => {
    await signOut();
    navigate('/auth');
  };

  const handleBackupExport = async () => {
    if (!session?.access_token) {
      toast({ title: 'Erro', description: 'Você precisa estar logado', variant: 'destructive' });
      return;
    }

    setIsExporting(true);
    try {
      const response = await supabase.functions.invoke('backup-export', {
        headers: { Authorization: `Bearer ${session.access_token}` }
      });

      if (response.error) throw new Error(response.error.message || 'Erro ao exportar');

      const blob = new Blob([JSON.stringify(response.data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `backup-00cpa-${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      toast({ 
        title: 'Backup exportado!', 
        description: `${response.data.counts?.profiles || 0} usuários, ${response.data.counts?.operations || 0} operações exportadas.` 
      });
    } catch (error) {
      console.error('Backup error:', error);
      toast({ 
        title: 'Erro ao exportar', 
        description: error instanceof Error ? error.message : 'Tente novamente', 
        variant: 'destructive' 
      });
    } finally {
      setIsExporting(false);
    }
  };
  const handleForceUpdate = () => {
    // Limpa caches e força recarregamento total
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.getRegistrations().then((registrations) => {
        for (const registration of registrations) {
          registration.unregister();
        }
      });
    }
    
    // Força o recarregamento do servidor ignorando cache local
    window.location.href = window.location.href.split('#')[0].split('?')[0] + '?v=' + Date.now();
  };
  return (
    <header className="relative border-b border-border/20 px-3 sm:px-4 md:px-6 h-[65px] flex items-center overflow-hidden bg-background/80 backdrop-blur-xl">
      {/* Top highlight */}
      <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-primary/15 to-transparent" />
      
      <div className="relative flex items-center justify-between w-full gap-2.5 sm:gap-3">
        {/* Left side - Logo and title */}
        <div className="flex items-center gap-2.5 sm:gap-3 md:gap-4">
          <div className="md:hidden">{mobileNav}</div>
          
          {/* Logo with glow */}
          <div className="relative group">
            <div className="absolute -inset-2 bg-gradient-to-r from-primary/10 via-transparent to-transparent rounded-xl blur-md opacity-0 group-hover:opacity-100 transition-all duration-700" />
            <img src={logo} alt="00 CPA" className="relative h-8 sm:h-9 md:h-10 w-auto object-contain rounded-lg ring-1 ring-border/20" />
          </div>
          <div className="hidden sm:block">
            <div className="flex items-center gap-1.5 sm:gap-2">
              <h1 className="text-base sm:text-lg md:text-xl font-display font-bold text-foreground">
                00 CPA
              </h1>
              <Sparkles className="h-3 sm:h-3.5 w-3 sm:w-3.5 text-gold animate-pulse-glow" />
            </div>
            <p className="text-xs md:text-sm text-muted-foreground/50 font-display hidden sm:block">
              Painel de Controle
            </p>
          </div>
        </div>

        {/* Right side - Actions */}
        <div className="flex items-center gap-2 md:gap-2.5">
          <div className="hidden md:flex items-center gap-2">
            {/* Primary CTA — glowing neon button */}
            <Button 
              size="sm" 
              onClick={onOpenNewOperation} 
              className="gap-2 bg-primary hover:bg-primary/90 text-primary-foreground h-9 px-5 rounded-xl shadow-neon-red hover:shadow-[0_0_30px_hsl(var(--primary)_/_0.35)] transition-all duration-300 font-display font-semibold hover:scale-[1.03]"
            >
              <Plus className="h-4 w-4" />
              <span>Nova Operação</span>
            </Button>

            {/* Visual separator */}

            {isAdmin && (
              <Button 
                size="sm" 
                variant="outline" 
                onClick={handleBackupExport}
                disabled={isExporting}
                className="gap-2 h-8 text-sm px-3 rounded-xl border-border/30 bg-transparent hover:bg-muted/30 text-muted-foreground hover:text-foreground transition-all duration-200"
              >
                {isExporting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
                <span>Backup</span>
              </Button>
            )}
          </div>

          {/* Visual separator */}
          <div className="hidden md:block h-5 w-px bg-border/30" />

          <Button 
            size="sm" 
            variant="ghost" 
            onClick={handleForceUpdate}
            title="Forçar Atualização do Site"
            className="gap-2 h-8 text-[10px] px-2 rounded-xl border-border/30 bg-primary/5 hover:bg-primary/20 text-primary transition-all duration-200 uppercase font-black"
          >
            <RefreshCw className="h-3 w-3" />
            <span className="hidden lg:inline">Atualizar Agora</span>
          </Button>

          <ThemeToggle />
          
          {/* Profile Avatar */}
          <button
            onClick={() => navigate('/profile')}
            className="hidden md:block focus:outline-none focus:ring-2 focus:ring-primary/50 focus:ring-offset-2 focus:ring-offset-background rounded-full transition-all duration-300 hover:scale-110"
            title="Meu Perfil"
          >
            <Avatar className="h-8 w-8 border-2 border-border/30 hover:border-primary/40 transition-all duration-300 hover:shadow-neon-red">
              <AvatarImage src={profile?.avatar_url || undefined} alt={profile?.full_name || 'Avatar'} />
              <AvatarFallback className="text-xs bg-primary/10 text-primary font-semibold font-display">
                {getInitials()}
              </AvatarFallback>
            </Avatar>
          </button>

          <Button variant="ghost" size="sm" onClick={handleSignOut} className="hidden md:flex gap-2 text-muted-foreground hover:text-foreground transition-colors duration-200">
            <LogOut className="h-4 w-4" />
            Sair
          </Button>

          {/* Mobile action */}
          <Button 
            size="sm" 
            onClick={onOpenNewOperation} 
            className="md:hidden gap-2 bg-primary hover:bg-primary/90 text-primary-foreground h-9 rounded-xl shadow-neon-red"
          >
            <Plus className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Bottom decorative glow */}
      <div className="absolute bottom-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-success/15 to-transparent" />
    </header>
  );
}
