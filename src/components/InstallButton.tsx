import { useState, useEffect } from 'react';
import { Download, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function InstallButton() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (window.matchMedia('(display-mode: standalone)').matches) {
      setIsInstalled(true);
      return;
    }

    const saved = sessionStorage.getItem('install-dismissed');
    if (saved) setDismissed(true);

    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    window.addEventListener('beforeinstallprompt', handler);
    const onInstalled = () => setIsInstalled(true);
    window.addEventListener('appinstalled', onInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handler);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const handleInstall = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') setIsInstalled(true);
      setDeferredPrompt(null);
    } else {
      window.location.href = '/instalar';
    }
  };

  const handleDismiss = () => {
    setDismissed(true);
    sessionStorage.setItem('install-dismissed', 'true');
  };

  if (isInstalled || dismissed) return null;

  return (
    <div className={cn(
      "fixed bottom-4 right-4 z-50 flex items-center gap-1",
      "animate-in slide-in-from-bottom-4 fade-in duration-500"
    )}>
      <Button
        onClick={handleInstall}
        size="sm"
        className="gap-2 rounded-full shadow-lg px-4"
      >
        <Download className="h-4 w-4" />
        Instalar App
      </Button>
      <Button
        onClick={handleDismiss}
        aria-label="Dispensar instalação"
        variant="ghost"
        size="icon"
        className="h-8 w-8 rounded-full bg-background/80 backdrop-blur border border-border shadow-md hover:bg-muted"
      >
        <X className="h-3.5 w-3.5" />
      </Button>
    </div>
  );
}
