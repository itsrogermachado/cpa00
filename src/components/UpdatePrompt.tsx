import { useRegisterSW } from 'virtual:pwa-register/react';
import { RefreshCw } from 'lucide-react';

export function UpdatePrompt() {
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(swUrl, r) {
      // Check for updates every 60 seconds
      if (r) {
        setInterval(() => {
          r.update();
        }, 60 * 1000);
      }
    },
  });

  if (!needRefresh) return null;

  return (
    <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[9999] animate-in slide-in-from-bottom-4 fade-in duration-300">
      <div className="flex items-center gap-3 px-4 py-3 rounded-xl border border-primary/30 bg-card shadow-lg shadow-primary/10 backdrop-blur-md">
        <RefreshCw className="h-4 w-4 text-primary animate-spin-slow shrink-0" />
        <span className="text-sm font-medium text-foreground">
          Nova atualização disponível!
        </span>
        <button
          onClick={() => updateServiceWorker(true)}
          className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 transition-colors"
        >
          Atualizar
        </button>
      </div>
    </div>
  );
}
