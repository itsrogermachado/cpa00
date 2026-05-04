import { useEffect } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { toast } from "sonner";

export function UpdatePrompt() {
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(swUrl, r) {
      // Verificação agressiva a cada 30 segundos para forçar a atualização
      if (r) {
        console.log("Service Worker registrado. Monitorando atualizações...");
        setInterval(() => {
          r.update();
        }, 30 * 1000);
      }
    },
    onRegisterError(error) {
      console.error('Erro ao registrar Service Worker:', error);
    }
  });

  useEffect(() => {
    if (needRefresh) {
      console.log("Nova versão detectada! Forçando atualização...");
      toast.info("Atualizando para a nova versão...", {
        description: "Aguarde um momento enquanto carregamos as novidades.",
        duration: 5000,
      });
      
      // Pequeno delay para o usuário ver o toast antes do reload
      const timer = setTimeout(() => {
        updateServiceWorker(true);
      }, 1500);
      
      return () => clearTimeout(timer);
    }
  }, [needRefresh, updateServiceWorker]);

  return null;
}
