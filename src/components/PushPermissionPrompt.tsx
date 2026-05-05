import { useEffect, useState } from 'react';
import { Bell, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { usePushNotifications } from '@/hooks/usePushNotifications';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

export function PushPermissionPrompt() {
  const { user } = useAuth();
  const { toast } = useToast();
  const {
    isSupported,
    permission,
    hasBeenAsked,
    isLoading,
    subscribe,
    dismissPrompt,
  } = usePushNotifications();
  const [visible, setVisible] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  // iOS detection: push requires installed PWA on iOS 16.4+
  const isIOS = typeof navigator !== 'undefined' && /iPad|iPhone|iPod/.test(navigator.userAgent);
  const isStandalone =
    typeof window !== 'undefined' &&
    (window.matchMedia('(display-mode: standalone)').matches ||
      // @ts-ignore
      window.navigator.standalone === true);
  const iosBlocked = isIOS && !isStandalone;

  useEffect(() => {
    if (!user || !isSupported) return;
    if (permission !== 'default') return;
    if (hasBeenAsked) return;
    
    const t = setTimeout(() => setVisible(true), 1500);
    return () => clearTimeout(t);
  }, [user, isSupported, permission, hasBeenAsked]);

  if (!visible || dismissed) return null;

  const handleEnable = async () => {
    if (iosBlocked) {
      toast({
        title: 'Instale o app primeiro',
        description: 'No iOS, abra o menu Compartilhar e toque em "Adicionar à Tela de Início" para ativar notificações.',
      });
      dismissPrompt();
      setDismissed(true);
      return;
    }

    const ok = await subscribe();
    if (ok) {
      toast({
        title: 'Notificações ativadas ✅',
        description: 'Você receberá alertas das suas operações.',
      });
    } else {
      toast({
        title: 'Não foi possível ativar',
        description: 'Verifique as permissões do navegador e tente novamente.',
        variant: 'destructive',
      });
    }
    setDismissed(true);
  };

  const handleDismiss = () => {
    dismissPrompt();
    setDismissed(true);
  };

  return (
    <div
      className={cn(
        'fixed bottom-4 right-4 z-50 max-w-sm',
        'animate-in slide-in-from-bottom-4 fade-in duration-300'
      )}
    >
      <div className="rounded-xl border border-primary/30 bg-card/95 backdrop-blur-md shadow-2xl shadow-primary/10 p-4">
        <div className="flex items-start gap-3">
          <div className="rounded-lg bg-primary/15 p-2 flex-shrink-0">
            <Bell className="w-5 h-5 text-primary" />
          </div>
          <div className="flex-1 min-w-0">
            <h4 className="text-sm font-semibold text-foreground">
              Ativar notificações
            </h4>
            <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
              Receba alertas instantâneos quando suas operações forem registradas, mesmo com o app fechado.
            </p>
            <div className="flex gap-2 mt-3">
              <Button
                size="sm"
                onClick={handleEnable}
                disabled={isLoading}
                className="h-8 text-xs"
              >
                {isLoading ? 'Ativando...' : 'Ativar'}
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={handleDismiss}
                className="h-8 text-xs"
              >
                Agora não
              </Button>
            </div>
          </div>
          <button
            onClick={handleDismiss}
            className="text-muted-foreground hover:text-foreground transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
