import { useState, useEffect } from 'react';
import { Rocket, Sparkles } from 'lucide-react';

interface DashboardWelcomeSplashProps {
  userName: string | null;
  isNewUser: boolean;
  onFinish: () => void;
}

export function DashboardWelcomeSplash({ userName, isNewUser, onFinish }: DashboardWelcomeSplashProps) {
  const [phase, setPhase] = useState<'enter' | 'hold' | 'exit'>('enter');
  const displayName = userName?.split(' ')[0] || 'Jogador';

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Bom dia' : hour < 18 ? 'Boa tarde' : 'Boa noite';

  useEffect(() => {
    const t0 = setTimeout(() => setPhase('hold'), 100);
    const t1 = setTimeout(() => setPhase('exit'), 3000);
    const t2 = setTimeout(onFinish, 3600);
    return () => { clearTimeout(t0); clearTimeout(t1); clearTimeout(t2); };
  }, [onFinish]);

  return (
    <div
      className={`fixed inset-0 z-[9998] flex items-center justify-center bg-background transition-opacity duration-500 ${
        phase === 'exit' ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Ambient effects */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_40%,_hsl(155_100%_50%_/_0.06),_transparent_60%)] pointer-events-none" />

      <div
        className={`flex flex-col items-center gap-5 text-center px-6 transition-all duration-1000 ease-out ${
          phase === 'enter'
            ? 'opacity-0 scale-95 translate-y-6'
            : phase === 'hold'
              ? 'opacity-100 scale-100 translate-y-0'
              : 'opacity-0 scale-105 -translate-y-4'
        }`}
      >
        {/* Icon */}
        <div className="relative">
          <div className="absolute inset-0 rounded-full bg-primary/20 blur-2xl scale-[2] animate-pulse" />
          {isNewUser ? (
            <Rocket className="relative w-14 h-14 text-primary drop-shadow-[0_0_15px_hsl(var(--neon-green)_/_0.4)]" />
          ) : (
            <Sparkles className="relative w-14 h-14 text-primary drop-shadow-[0_0_15px_hsl(var(--neon-green)_/_0.4)]" />
          )}
        </div>

        {/* Greeting */}
        <div>
          <h1 className="text-2xl sm:text-3xl font-display font-bold text-transparent bg-clip-text bg-gradient-to-r from-foreground to-muted-foreground">
            {isNewUser ? `Bem-vindo, ${displayName}! 🎉` : `${greeting}, ${displayName}!`}
          </h1>
          <p className="mt-2 text-sm sm:text-base text-muted-foreground max-w-md">
            {isNewUser
              ? 'Estamos preparando tudo para sua primeira experiência. Vamos começar!'
              : 'Que bom ter você de volta. Preparando seu dashboard...'}
          </p>
        </div>

        {/* Loading indicator */}
        <div className="flex items-center gap-2 mt-2">
          <div className="w-1.5 h-1.5 rounded-full bg-primary animate-bounce [animation-delay:0ms]" />
          <div className="w-1.5 h-1.5 rounded-full bg-primary animate-bounce [animation-delay:150ms]" />
          <div className="w-1.5 h-1.5 rounded-full bg-primary animate-bounce [animation-delay:300ms]" />
        </div>
      </div>
    </div>
  );
}
