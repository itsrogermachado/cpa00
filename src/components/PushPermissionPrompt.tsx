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
    isPreparing,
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
      // "standalone" só existe no Safari do iPhone (diz se o app está instalado); o TypeScript não conhece.
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true);
  const iosBlocked = isIOS && !isStandalone;

  // Mostra o aviso 1,5 s depois de entrar, uma vez só, quando:
  // - o navegador aceita notificações e a pessoa ainda não respondeu; ou
  // - é iPhone/iPad fora do app instalado. Ali o Safari nem oferece notificações,
  //   então o aviso serve para ensinar a instalar o app na Tela de Início.
  useEffect(() => {
    if (!user || hasBeenAsked) return;
    const podePedir = isSupported && permission === 'default';
    if (!podePedir && !iosBlocked) return;

    const t = setTimeout(() => setVisible(true), 1500);
    return () => clearTimeout(t);
  }, [user, isSupported, permission, hasBeenAsked, iosBlocked]);

  if (!visible || dismissed) return null;

  const handleEnable = async () => {
    // No iPhone fora do app instalado, o próprio aviso já explicou como instalar: só fecha.
    if (iosBlocked) {
      dismissPrompt();
      setDismissed(true);
      return;
    }

    // Mostra o motivo devolvido pela ativação e mantém o botão disponível se for necessário tentar outro toque.
    const result = await subscribe();
    if (result.ok) {
      toast({
        title: 'Notificações ativadas ✅',
        description: 'Você receberá alertas das suas operações.',
      });
      setDismissed(true);
    } else {
      toast({
        title: 'Não foi possível ativar',
        description: result.motivo || 'A ativação falhou sem informar o motivo.',
        variant: 'destructive',
        duration: 15000,
      });
    }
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
              {iosBlocked
                ? 'No iPhone, as notificações só funcionam com o app instalado: toque em Compartilhar e depois em "Adicionar à Tela de Início".'
                : 'Receba alertas instantâneos quando suas operações forem registradas, mesmo com o app fechado.'}
            </p>
            <div className="flex gap-2 mt-3">
              {/* Aguarda a chave e o app ficarem prontos antes de aceitar o toque de ativação. */}
              <Button
                size="sm"
                onClick={handleEnable}
                disabled={isLoading || (isPreparing && !iosBlocked)}
                className="h-8 text-xs"
              >
                {isLoading ? 'Ativando...' : iosBlocked ? 'Entendi' : isPreparing ? 'Preparando...' : 'Ativar'}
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
