import { useState, useEffect, useRef } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { RefreshCw } from 'lucide-react';

export function UpdatePrompt() {
   const [needsUpdate, setNeedsUpdate] = useState(false);
   const [countdown, setCountdown] = useState(5);
  const initialHash = useRef<string | null>(null);

  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_swUrl, r) {
      if (r) {
        r.update();
        setInterval(() => r.update(), 5 * 1000);
      }
    },
  });

  // Fast version check: fetch index.html and compare content hash
  useEffect(() => {
    let interval: ReturnType<typeof setInterval>;

    const checkVersion = async () => {
      try {
        const res = await fetch('/?_sw-check=' + Date.now(), {
          cache: 'no-store',
          headers: { 'Cache-Control': 'no-cache' },
        });
        const text = await res.text();
        // Simple hash from script/link tags to detect new builds
        const scripts = text.match(/src="[^"]+"|href="[^"]+\.css[^"]*"/g)?.join('|') || text.length.toString();

        if (initialHash.current === null) {
          initialHash.current = scripts;
        } else if (initialHash.current !== scripts) {
          setNeedsUpdate(true);
        }
      } catch {
        // Network error, ignore
      }
    };

    // First check after 3s, then every 5s
    const timeout = setTimeout(() => {
      checkVersion();
      interval = setInterval(checkVersion, 5 * 1000);
    }, 3000);

    return () => {
      clearTimeout(timeout);
      clearInterval(interval);
    };
  }, []);

   const handleUpdate = () => {
     if (needRefresh) {
       updateServiceWorker(true);
     } else {
       window.location.reload();
     }
   };

   const showUpdate = !!(needRefresh || needsUpdate);

   // Force update countdown
   useEffect(() => {
     if (showUpdate) {
       const timer = setInterval(() => {
         setCountdown((prev) => {
           if (prev <= 1) {
             clearInterval(timer);
             handleUpdate();
             return 0;
           }
           return prev - 1;
         });
       }, 1000);
       return () => clearInterval(timer);
     }
   }, [showUpdate]);

  if (!showUpdate) return null;

  return (
    <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[9999] animate-in slide-in-from-bottom-4 fade-in duration-300">
      <div className="flex items-center gap-3 px-4 py-3 rounded-xl border border-primary/30 bg-card shadow-lg shadow-primary/10 backdrop-blur-md">
        <RefreshCw className="h-4 w-4 text-primary animate-spin-slow shrink-0" />
         <div className="flex flex-col">
           <span className="text-sm font-medium text-foreground">
             Nova atualização disponível!
           </span>
           <span className="text-[10px] text-muted-foreground font-display">
             Reiniciando em {countdown}s para aplicar...
           </span>
         </div>
        <button
          onClick={handleUpdate}
          className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 transition-colors"
        >
          Atualizar
        </button>
      </div>
    </div>
  );
}