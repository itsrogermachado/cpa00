import { useState, useEffect } from 'react';
import logo from '@/assets/logo-00cpa.png';

export function SplashIntro({ onFinish }: { onFinish: () => void }) {
  const [phase, setPhase] = useState<'black' | 'reveal' | 'expand' | 'exit'>('black');

  useEffect(() => {
    const t0 = setTimeout(() => setPhase('reveal'), 400);
    const t1 = setTimeout(() => setPhase('expand'), 3200);
    const t2 = setTimeout(() => setPhase('exit'), 4200);
    const t3 = setTimeout(onFinish, 5000);
    return () => { clearTimeout(t0); clearTimeout(t1); clearTimeout(t2); clearTimeout(t3); };
  }, [onFinish]);

  return (
    <div className={`splash-overlay ${phase}`}>
      {/* Ambient particles */}
      <div className="splash-particles">
        {Array.from({ length: 30 }).map((_, i) => (
          <span
            key={i}
            className="splash-particle"
            style={{
              left: `${Math.random() * 100}%`,
              top: `${Math.random() * 100}%`,
              animationDelay: `${Math.random() * 2}s`,
              animationDuration: `${2 + Math.random() * 3}s`,
            }}
          />
        ))}
      </div>

      {/* Welcome text */}
      <div className="splash-logo-wrapper flex flex-col items-center">
        <div className="splash-logo-glow" />
        <img src={logo} alt="CPA 00" className="h-28 sm:h-40 md:h-52 lg:h-64 w-auto object-contain mb-6" />
        <span className="splash-welcome-text">Bem-vindo à CPA 00</span>
      </div>

      {/* Subtitle */}
      <p className="splash-subtitle">Olá jogador, vamos trabalhar?</p>

      {/* Loading bar */}
      <div className="splash-loader">
        <div className="splash-loader-bar" />
      </div>
    </div>
  );
}
