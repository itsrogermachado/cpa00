import { useEffect, useState } from 'react';
import { Button } from "@/components/ui/button";
import { RefreshCw, Sparkles } from "lucide-react";

export function UpdatePrompt() {
  const [showUpdate, setShowUpdate] = useState(false);
  const [lastCheck, setLastCheck] = useState(Date.now());

  useEffect(() => {
    // Função para verificar se há uma nova versão no servidor
    const checkForUpdates = async () => {
      try {
        if (!navigator.serviceWorker || !navigator.serviceWorker.controller) return;

        const registration = await navigator.serviceWorker.getRegistration();
        if (registration) {
          // Força a atualização do Service Worker
          await registration.update();
          
          // Se houver um novo worker esperando ou instalando, mostramos o prompt
          if (registration.waiting || registration.installing) {
            setShowUpdate(true);
          }
        }
      } catch (err) {
        console.error("Erro ao buscar atualizações:", err);
      }
    };

    // Verifica ao montar o componente
    checkForUpdates();

    // Verifica agressivamente a cada 15 segundos
    const interval = setInterval(() => {
      checkForUpdates();
      setLastCheck(Date.now());
    }, 15000);

    // Também verifica quando a aba volta a ter foco
    window.addEventListener('focus', checkForUpdates);

    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', checkForUpdates);
    };
  }, []);

  const handleUpdate = () => {
    // Força o recarregamento total limpando caches
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.getRegistrations().then((registrations) => {
        for (const registration of registrations) {
          registration.unregister();
        }
        window.location.reload();
      });
    } else {
      window.location.reload();
    }
  };

  if (!showUpdate) return null;

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-background/95 backdrop-blur-md p-4 animate-in fade-in duration-500">
      <div className="max-w-md w-full bg-card border shadow-2xl rounded-2xl p-8 flex flex-col items-center text-center gap-6 animate-in zoom-in-95 duration-300">
        <div className="h-20 w-20 rounded-full bg-primary/10 flex items-center justify-center text-primary animate-bounce">
          <RefreshCw className="h-10 w-10" />
        </div>
        
        <div className="space-y-3">
          <h2 className="text-2xl font-bold tracking-tight flex items-center justify-center gap-2">
            Atualização Obrigatória <Sparkles className="h-5 w-5 text-yellow-500 fill-yellow-500" />
          </h2>
          <p className="text-muted-foreground leading-relaxed">
            Uma nova versão crítica foi lançada. Para continuar garantindo a segurança dos seus dados e o funcionamento das notificações, você precisa atualizar agora.
          </p>
        </div>

        <Button 
          onClick={handleUpdate} 
          size="lg" 
          className="w-full h-14 text-lg font-bold gap-3 shadow-xl shadow-primary/20 hover:shadow-primary/40 transition-all active:scale-95 bg-primary hover:bg-primary/90"
        >
          <RefreshCw className="h-6 w-6" />
          INSTALAR ATUALIZAÇÃO
        </Button>
        
        <div className="flex flex-col gap-1 items-center">
          <p className="text-[10px] uppercase tracking-widest text-muted-foreground font-medium opacity-50">
            Sincronização Forçada v2.0
          </p>
          <p className="text-[10px] text-muted-foreground opacity-30">
            Última verificação: {new Date(lastCheck).toLocaleTimeString()}
          </p>
        </div>
      </div>
    </div>
  );
}
