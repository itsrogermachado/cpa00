import { useState } from 'react';
import { Copy, Check } from 'lucide-react';

export function CouponBanner() {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText('NV25');
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="w-full bg-gradient-to-r from-emerald-700 via-emerald-600 to-emerald-700 dark:from-emerald-900 dark:via-emerald-800 dark:to-emerald-900 py-2.5 px-4">
      <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-white text-xs sm:text-sm">
        <span>🎉 Ganhe 25% OFF na sua primeira compra! Use o cupom:</span>
        <span className="inline-flex items-center gap-1.5">
          <span className="font-bold bg-white/20 px-2 py-0.5 rounded-md tracking-wider">NV25</span>
          <button
            onClick={handleCopy}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/15 hover:bg-white/25 transition-colors text-xs font-medium"
          >
            {copied ? (
              <>
                <Check className="h-3 w-3" />
                <span>Copiado!</span>
              </>
            ) : (
              <>
                <Copy className="h-3 w-3" />
                <span>Copiar</span>
              </>
            )}
          </button>
        </span>
      </div>
    </div>
  );
}
