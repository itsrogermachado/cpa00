import { useEffect, useState } from 'react';
import { Button } from "@/components/ui/button";
import { RefreshCw, Sparkles, ShieldAlert } from "lucide-react";

const CURRENT_VERSION = "1.0.2";

export function UpdatePrompt() {
  const [showUpdate, setShowUpdate] = useState(false);
  const [isChecking, setIsChecking] = useState(false);

  useEffect(() => {
    const checkVersion = async () => {
      if (isChecking) return;
      setIsChecking(true);
      
      try {
        // Busca o arquivo de versão com um timestamp para evitar cache do navegador
        const response = await fetch(`/version.json?t=${Date.now()}`, {
          cache: 'no-store',
          headers: {
            'Cache-Control': 'no-cache',
            'Pragma': 'no-cache'
          }
        });
        
        if (response.ok) {
          const data = await response.json();
          if (data.version !== CURRENT_VERSION) {
            console.log(`Nova versão detectada: ${data.version}. Versão atual: ${CURRENT_VERSION}`);
            setShowUpdate(true);
          }
        }
      } catch (err) {
        console.error("Erro ao verificar versão:", err);
      } finally {
        setIsChecking(false);
      }
    };

    // Verifica ao carregar
    checkVersion();

    // Verifica a cada 30 segundos (navegador comum)
    const interval = setInterval(checkVersion, 15000);

    // Verifica quando o usuário volta para a aba
    const handleFocus = () => {
      console.log("App focado, verificando versão...");
      checkVersion();
    };
    window.addEventListener('focus', handleFocus);
    window.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        checkVersion();
      }
    });

    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', handleFocus);
      window.removeEventListener('visibilitychange', checkVersion);
    };
  }, [isChecking]);

  const handleUpdate = () => {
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

  if (!showUpdate) return null;

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-background/98 backdrop-blur-xl p-4 animate-in fade-in duration-500">
      <div className="max-w-md w-full bg-card border-2 border-primary/20 shadow-[0_0_50px_-12px_rgba(226,29,72,0.3)] rounded-2xl p-8 flex flex-col items-center text-center gap-6 animate-in zoom-in-95 duration-300">
        <div className="relative">
          <div className="h-24 w-24 rounded-full bg-primary/10 flex items-center justify-center text-primary animate-pulse">
            <ShieldAlert className="h-12 w-12" />
          </div>
          <div className="absolute -top-2 -right-2 bg-yellow-500 text-black text-[10px] font-bold px-2 py-1 rounded-full animate-bounce">
            CRÍTICO
          </div>
        </div>
        
        <div className="space-y-3">
          <h2 className="text-2xl font-black tracking-tighter uppercase flex items-center justify-center gap-2">
            Atualização Pendente <Sparkles className="h-6 w-6 text-yellow-500 fill-yellow-500" />
          </h2>
          <p className="text-muted-foreground text-sm leading-relaxed font-medium">
            Identificamos uma nova versão do sistema. Para garantir que as notificações e o painel de operações funcionem corretamente, todos os dispositivos precisam estar sincronizados.
          </p>
        </div>

        <div className="w-full space-y-3">
          <Button 
            onClick={handleUpdate} 
            size="lg" 
            className="w-full h-16 text-lg font-black gap-3 shadow-xl shadow-primary/20 hover:shadow-primary/40 transition-all active:scale-95 bg-primary hover:bg-primary/90 text-white rounded-xl"
          >
            <RefreshCw className="h-6 w-6 animate-spin-slow" />
            ATUALIZAR SISTEMA AGORA
          </Button>
          
          <div className="flex justify-center items-center gap-4 py-2">
            <span className="h-[1px] w-12 bg-border" />
            <p className="text-[10px] font-bold text-muted-foreground/60 uppercase tracking-[0.2em]">
              Sincronização Global
            </p>
            <span className="h-[1px] w-12 bg-border" />
          </div>
        </div>
        
        <p className="text-[10px] text-muted-foreground font-semibold opacity-40 italic">
          A atualização leva menos de 3 segundos.
        </p>
      </div>
    </div>
  );
}
