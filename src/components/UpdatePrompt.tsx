import { useState, useEffect } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { RefreshCw, X } from 'lucide-react';

// Aviso de versão nova do app.
//
// Antes: o app procurava versão nova a cada 5 segundos e, quando achava (toda vez que uma versão era
// publicada), recarregava a página sozinho em 5 segundos. Quem estava digitando perdia tudo — era o
// "recarrega do nada".
//
// Agora:
// - procura versão nova a cada 30 minutos e quando a pessoa volta para o app;
// - quando acha, mostra este aviso com o botão "Atualizar" — a página só recarrega se a pessoa clicar;
// - se a pessoa não clicar, a versão nova entra sozinha da próxima vez que o app for aberto do zero
//   (depois de fechar todas as abas dele).
const MEIA_HORA = 30 * 60 * 1000;

export function UpdatePrompt() {
  const [dispensado, setDispensado] = useState(false);
  const [registration, setRegistration] = useState<ServiceWorkerRegistration | undefined>();

  const {
    needRefresh: [temVersaoNova],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_swUrl, registro) {
      setRegistration(registro);
    },
  });

  useEffect(() => {
    if (!registration) return;
    const check = () => { void registration.update().catch(() => { /* Offline: retry on next check. */ }); };
    const onVisibility = () => { if (document.visibilityState === 'visible') check(); };
    const timer = setInterval(check, MEIA_HORA);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [registration]);

  if (!temVersaoNova || dispensado) return null;

  return (
    <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[9999] w-[calc(100%-2rem)] max-w-sm animate-in slide-in-from-bottom-4 fade-in duration-300">
      <div className="flex items-center gap-3 px-4 py-3 rounded-xl border border-primary/30 bg-card shadow-lg shadow-primary/10 backdrop-blur-md">
        <RefreshCw className="h-4 w-4 text-primary shrink-0" />
        <div className="flex flex-col flex-1 min-w-0">
          <span className="text-sm font-medium text-foreground">Nova versão disponível</span>
          <span className="text-[11px] text-muted-foreground">Atualize quando terminar o que está fazendo.</span>
        </div>
        {/* Só recarrega quando a pessoa pede. */}
        <button
          onClick={() => updateServiceWorker(true)}
          className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 transition-colors"
        >
          Atualizar
        </button>
        {/* Esconde o aviso; a versão nova entra na próxima vez que o app abrir. */}
        <button
          onClick={() => setDispensado(true)}
          aria-label="Fechar aviso"
          className="p-1 rounded-md text-muted-foreground hover:text-foreground transition-colors"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

