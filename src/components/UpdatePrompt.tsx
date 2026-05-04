import { useEffect, useState } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { Button } from "@/components/ui/button";
import { RefreshCw, Sparkles } from "lucide-react";

export function UpdatePrompt() {
  const [showUpdate, setShowUpdate] = useState(false);
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(swUrl, r) {
      if (r) {
        // Verificação agressiva a cada 20 segundos para detectar novas versões rapidamente
        setInterval(() => {
          r.update();
        }, 20 * 1000);
      }
    },
    onRegisterError(error) {
      console.error('Erro ao registrar Service Worker:', error);
    }
  });

  useEffect(() => {
    if (needRefresh) {
      setShowUpdate(true);
    }
  }, [needRefresh]);

  const handleUpdate = () => {
    updateServiceWorker(true);
  };

  if (!showUpdate) return null;

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-background/80 backdrop-blur-sm p-4 animate-in fade-in duration-300">
      <div className="max-w-md w-full bg-card border shadow-2xl rounded-2xl p-8 flex flex-col items-center text-center gap-6 animate-in zoom-in-95 duration-300">
        <div className="h-16 w-16 rounded-full bg-primary/10 flex items-center justify-center text-primary animate-pulse">
          <RefreshCw className="h-8 w-8" />
        </div>
        
        <div className="space-y-2">
          <h2 className="text-2xl font-bold tracking-tight flex items-center justify-center gap-2">
            Nova Versão Disponível <Sparkles className="h-5 w-5 text-yellow-500 fill-yellow-500" />
          </h2>
          <p className="text-muted-foreground">
            Atualizamos o sistema com novas funcionalidades e correções de segurança. 
            Clique no botão abaixo para aplicar as mudanças agora.
          </p>
        </div>

        <Button 
          onClick={handleUpdate} 
          size="lg" 
          className="w-full h-12 text-lg font-semibold gap-2 shadow-lg shadow-primary/20 hover:shadow-primary/30 transition-all active:scale-95"
        >
          <RefreshCw className="h-5 w-5" />
          Atualizar Agora
        </Button>
        
        <p className="text-xs text-muted-foreground opacity-70">
          Isso recarregará a página para garantir que você tenha a melhor experiência.
        </p>
      </div>
    </div>
  );
}
