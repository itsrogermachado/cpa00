import { useState, useEffect } from 'react';
import { Download, Smartphone, Monitor, CheckCircle, Share, MoreVertical } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export default function Install() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const ua = navigator.userAgent;
    setIsIOS(/iPad|iPhone|iPod/.test(ua));
    setIsMobile(/Android|iPhone|iPad|iPod|webOS|BlackBerry|IEMobile|Opera Mini/i.test(ua));

    if (window.matchMedia('(display-mode: standalone)').matches) {
      setIsInstalled(true);
    }

    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    window.addEventListener('beforeinstallprompt', handler);
    window.addEventListener('appinstalled', () => setIsInstalled(true));

    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') setIsInstalled(true);
    setDeferredPrompt(null);
  };

  const defaultTab = isMobile ? (isIOS ? 'ios' : 'android') : 'desktop';

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="max-w-md w-full space-y-6 text-center">
        <div className="mx-auto w-20 h-20 rounded-2xl bg-primary/10 flex items-center justify-center">
          {isMobile ? (
            <Smartphone className="h-10 w-10 text-primary" />
          ) : (
            <Monitor className="h-10 w-10 text-primary" />
          )}
        </div>

        <h1 className="text-2xl font-bold text-foreground">Instalar Nova Era</h1>
        <p className="text-muted-foreground text-sm">
          Instale o app no seu dispositivo para acesso rápido, como um aplicativo nativo.
        </p>

        {isInstalled ? (
          <div className="flex flex-col items-center gap-2 p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30">
            <CheckCircle className="h-8 w-8 text-emerald-500" />
            <p className="font-medium text-emerald-600 dark:text-emerald-400">App já instalado!</p>
          </div>
        ) : deferredPrompt ? (
          <Button onClick={handleInstall} size="lg" className="w-full gap-2">
            <Download className="h-5 w-5" />
            Instalar Agora
          </Button>
        ) : (
          <Tabs defaultValue={defaultTab} className="w-full">
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="ios" className="gap-1 text-xs">
                <Smartphone className="h-3.5 w-3.5" /> iPhone
              </TabsTrigger>
              <TabsTrigger value="android" className="gap-1 text-xs">
                <Smartphone className="h-3.5 w-3.5" /> Android
              </TabsTrigger>
              <TabsTrigger value="desktop" className="gap-1 text-xs">
                <Monitor className="h-3.5 w-3.5" /> Desktop
              </TabsTrigger>
            </TabsList>

            <TabsContent value="ios">
              <div className="space-y-4 text-left p-4 rounded-xl bg-muted border border-border">
                <p className="font-semibold text-foreground text-center">Como instalar no iPhone/iPad:</p>
                <ol className="space-y-3 text-sm text-muted-foreground">
                  <li className="flex items-start gap-3">
                    <span className="shrink-0 w-6 h-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xs font-bold">1</span>
                    <span>Abra o site no <strong>Safari</strong></span>
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="shrink-0 w-6 h-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xs font-bold">2</span>
                    <span>Toque no botão <Share className="inline h-4 w-4 text-primary" /> <strong>Compartilhar</strong></span>
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="shrink-0 w-6 h-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xs font-bold">3</span>
                    <span>Toque em <strong>"Adicionar à Tela de Início"</strong></span>
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="shrink-0 w-6 h-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xs font-bold">4</span>
                    <span>Toque em <strong>"Adicionar"</strong></span>
                  </li>
                </ol>
              </div>
            </TabsContent>

            <TabsContent value="android">
              <div className="space-y-4 text-left p-4 rounded-xl bg-muted border border-border">
                <p className="font-semibold text-foreground text-center">Como instalar no Android:</p>
                <ol className="space-y-3 text-sm text-muted-foreground">
                  <li className="flex items-start gap-3">
                    <span className="shrink-0 w-6 h-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xs font-bold">1</span>
                    <span>Toque no menu <MoreVertical className="inline h-4 w-4 text-primary" /> do navegador</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="shrink-0 w-6 h-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xs font-bold">2</span>
                    <span>Selecione <strong>"Instalar aplicativo"</strong></span>
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="shrink-0 w-6 h-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xs font-bold">3</span>
                    <span>Confirme tocando em <strong>"Instalar"</strong></span>
                  </li>
                </ol>
              </div>
            </TabsContent>

            <TabsContent value="desktop">
              <div className="space-y-4 text-left p-4 rounded-xl bg-muted border border-border">
                <p className="font-semibold text-foreground text-center">Como instalar no Desktop:</p>
                <ol className="space-y-3 text-sm text-muted-foreground">
                  <li className="flex items-start gap-3">
                    <span className="shrink-0 w-6 h-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xs font-bold">1</span>
                    <span>No <strong>Chrome</strong>, clique no ícone <Download className="inline h-4 w-4 text-primary" /> na barra de endereço (ou no menu ⋮)</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="shrink-0 w-6 h-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xs font-bold">2</span>
                    <span>Clique em <strong>"Instalar"</strong> no pop-up que aparecer</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="shrink-0 w-6 h-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xs font-bold">3</span>
                    <span>O app abrirá em sua própria janela, como um programa nativo</span>
                  </li>
                </ol>
                <p className="text-xs text-muted-foreground text-center mt-2">
                  Funciona no Chrome, Edge e Brave. O Firefox não suporta instalação de PWA no desktop.
                </p>
              </div>
            </TabsContent>
          </Tabs>
        )}

        <a href="/" className="block text-sm text-muted-foreground hover:text-foreground transition-colors">
          ← Voltar ao site
        </a>
      </div>
    </div>
  );
}
