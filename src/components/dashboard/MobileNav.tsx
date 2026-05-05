import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { ThemeToggle } from './ThemeToggle';

import {
  Menu,
  TrendingUp,
  Receipt,
  Scale,
  Calculator,
  Users,
  Globe,
  ChevronRight,
  LayoutDashboard,
  LogOut,
  UserCircle,
  Download,
} from 'lucide-react';

import logo from '@/assets/logo-00cpa.png';
import { cn } from '@/lib/utils';

interface NavItem {
  id: string;
  label: string;
  icon: React.ReactNode;
  adminOnly?: boolean;
}

interface MobileNavProps {
  currentTab: string;
  onTabChange: (tab: string) => void;
  onSignOut: () => void;
  newTutorialsCount?: number;
}

export function MobileNav({ currentTab, onTabChange, onSignOut, newTutorialsCount = 0 }: MobileNavProps) {
  const [open, setOpen] = useState(false);
  const { isAdmin, user } = useAuth();
  const navigate = useNavigate();
  const [profile, setProfile] = useState<{ full_name: string | null; avatar_url: string | null } | null>(null);
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [isInstallable, setIsInstallable] = useState(false);

  useEffect(() => {
    const handleBeforeInstallPrompt = (e: any) => {
      e.preventDefault();
      setDeferredPrompt(e);
      setIsInstallable(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);

    if (window.matchMedia('(display-mode: standalone)').matches) {
      setIsInstallable(false);
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    };
  }, []);

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setIsInstallable(false);
    }
    setDeferredPrompt(null);
  };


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

  const memberItems: NavItem[] = [
    { id: 'overview', label: 'Visão Geral', icon: <LayoutDashboard className="h-5 w-5" /> },
    { id: 'my-operations', label: 'Minhas Operações', icon: <TrendingUp className="h-5 w-5" /> },
    { id: 'my-expenses', label: 'Gastos', icon: <Receipt className="h-5 w-5" /> },
    { id: 'comparison', label: 'Comparativo', icon: <Scale className="h-5 w-5" /> },
    { id: 'surebet', label: 'Surebet', icon: <Calculator className="h-5 w-5" /> },
    { id: 'team', label: 'Meu Time', icon: <Users className="h-5 w-5" /> },
  ];

  const adminItems: NavItem[] = [
    { id: 'individual', label: 'Usuários Individuais', icon: <Users className="h-5 w-5" />, adminOnly: true },
    { id: 'global', label: 'Visão Global', icon: <Globe className="h-5 w-5" />, adminOnly: true },
  ];

  const handleSelect = (id: string) => {
    onTabChange(id);
    setOpen(false);
  };

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" className="h-10 w-10 md:hidden">
          <Menu className="h-5 w-5" />
        </Button>
      </SheetTrigger>
      <SheetContent side="left" className="w-[85vw] max-w-[320px] p-0 border-r-0">
        <div className="flex flex-col h-full bg-background/95 backdrop-blur-xl">
          {/* Header */}
          <SheetHeader className="p-4 pb-2 border-b border-border">
            <div className="flex items-center gap-3">
              <img src={logo} alt="00 CPA" className="h-10 w-auto rounded-lg" />
              <SheetTitle className="text-left text-lg">00 CPA</SheetTitle>
            </div>
          </SheetHeader>

          {/* Navigation */}
          <ScrollArea className="flex-1 py-4">
            {/* Member Section */}
            <nav className="px-3 space-y-1">
              <p className="px-4 text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">
                Área do Membro
              </p>
              {memberItems.map((item) => (
                  <button
                  key={item.id}
                  onClick={() => handleSelect(item.id)}
                  className={cn(
                    "w-full flex items-center gap-3 px-4 py-3.5 rounded-xl text-left transition-all duration-200 relative",
                    "active:scale-[0.98]",
                    currentTab === item.id
                      ? "text-foreground font-medium"
                      : "hover:bg-muted/30 text-muted-foreground"
                  )}
                >
                  {currentTab === item.id && (
                    <div className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-5 rounded-r-full bg-primary shadow-[0_0_8px_hsl(var(--primary))]" />
                  )}
                  <span className={cn(
                    "shrink-0 relative",
                    currentTab === item.id ? "text-primary" : "text-muted-foreground"
                  )}>
                    {item.icon}
                    
                  </span>
                  <span className="flex-1 font-medium">{item.label}</span>
                  <ChevronRight className={cn(
                    "h-4 w-4 transition-transform",
                    currentTab === item.id ? "text-primary" : "text-muted-foreground"
                  )} />
                </button>
              ))}
            </nav>

            {/* Admin Section - Only for admins */}
            {isAdmin && (
              <nav className="px-3 mt-6 space-y-1">
                <p className="px-4 text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">
                  Administração
                </p>
                {adminItems.map((item) => (
                  <button
                    key={item.id}
                    onClick={() => handleSelect(item.id)}
                    className={cn(
                      "w-full flex items-center gap-3 px-4 py-3.5 rounded-xl text-left transition-all duration-200 relative",
                      "active:scale-[0.98]",
                      currentTab === item.id
                        ? "text-foreground font-medium"
                        : "hover:bg-muted/30 text-muted-foreground"
                    )}
                  >
                    {currentTab === item.id && (
                      <div className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-5 rounded-r-full bg-primary shadow-[0_0_8px_hsl(var(--primary))]" />
                    )}
                    <span className={cn(
                      "shrink-0",
                      currentTab === item.id ? "text-primary" : "text-muted-foreground"
                    )}>
                      {item.icon}
                    </span>
                    <span className="flex-1 font-medium">{item.label}</span>
                    <ChevronRight className={cn(
                      "h-4 w-4 transition-transform",
                      currentTab === item.id ? "text-primary" : "text-muted-foreground"
                    )} />
                  </button>
                ))}
              </nav>
            )}

          </ScrollArea>

          {/* Footer */}
          <div className="p-4 border-t border-border space-y-3">
            {isInstallable && (
              <Button
                variant="outline"
                className="w-full gap-2 h-11 bg-primary/5 border-primary/20 text-primary hover:bg-primary/10 rounded-xl"
                onClick={handleInstallClick}
              >
                <Download className="h-5 w-5" />
                <span className="font-semibold">Instalar Aplicativo</span>
              </Button>
            )}
            {/* Profile link */}

            <button
              onClick={() => {
                setOpen(false);
                navigate('/profile');
              }}
              className="w-full flex items-center gap-3 p-3 rounded-xl hover:bg-muted transition-colors"
            >
              <Avatar className="h-10 w-10 border-2 border-border">
                <AvatarImage src={profile?.avatar_url || undefined} alt={profile?.full_name || 'Avatar'} />
                <AvatarFallback className="bg-primary/10 text-primary">
                  {getInitials()}
                </AvatarFallback>
              </Avatar>
              <div className="flex-1 text-left">
                <p className="font-medium text-sm">{profile?.full_name || 'Meu Perfil'}</p>
                <p className="text-xs text-muted-foreground">Editar perfil</p>
              </div>
              <UserCircle className="h-5 w-5 text-muted-foreground" />
            </button>

            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Tema</span>
              <ThemeToggle />
            </div>
            <Button
              variant="outline"
              className="w-full gap-2 h-11"
              onClick={() => {
                setOpen(false);
                onSignOut();
              }}
            >
              <LogOut className="h-4 w-4" />
              Sair da conta
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
