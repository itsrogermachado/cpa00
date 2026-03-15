import { ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface StatsCardProps {
  title: string;
  value: string;
  subtitle?: string;
  icon?: ReactNode;
  trend?: 'up' | 'down' | 'neutral';
  className?: string;
}

export function StatsCard({ title, value, subtitle, icon, trend, className }: StatsCardProps) {
  const glowClass = trend === 'up' 
    ? 'dash-stat-success' 
    : trend === 'down' 
    ? 'dash-stat-destructive' 
    : '';

  // Determine accent bar class
  const barClass = trend === 'up' 
    ? 'cockpit-bar-green' 
    : trend === 'down' 
    ? 'cockpit-bar-red' 
    : 'cockpit-bar-white';

  return (
    <div className={cn(
      "group relative dash-glass dash-shimmer p-2.5 sm:p-3 lg:p-4",
      "animate-slide-up-fade",
      glowClass,
      className
    )}>
      {/* Cockpit accent bar */}
      <div className={barClass} />

      {/* Ambient glow background */}
      <div className={cn(
        "absolute inset-0 rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-700 pointer-events-none",
        trend === 'up' && "bg-[radial-gradient(ellipse_at_bottom_right,_hsl(155_100%_50%_/_0.06),_transparent_70%)]",
        trend === 'down' && "bg-[radial-gradient(ellipse_at_bottom_right,_hsl(0_72%_58%_/_0.06),_transparent_70%)]",
      )} />
      
      <div className="relative flex flex-col gap-1 sm:gap-1.5 lg:gap-2 mt-0.5">
        {/* Title row with icon */}
        <div className="flex items-center justify-between gap-1">
          <p className="text-[10px] sm:text-xs font-medium text-muted-foreground tracking-[0.15em] uppercase leading-tight font-display">{title}</p>
          {icon && (
            <div className={cn(
              "relative p-1.5 sm:p-2 lg:p-2.5 rounded-full shrink-0 transition-all duration-300",
              trend === 'up' && "bg-success/10",
              trend === 'down' && "bg-destructive/10",
              !trend && "bg-muted/40",
              "group-hover:scale-110",
            )}>
              {icon}
            </div>
          )}
        </div>

        {/* Value — HUGE neon numbers */}
        <p className={cn(
          "font-display font-black transition-all duration-300 leading-none tracking-tight",
          "text-base sm:text-lg lg:text-2xl xl:text-3xl",
          trend === 'up' && "neon-text-green",
          trend === 'down' && "neon-text-red",
          !trend && "text-foreground"
        )}>
          {value}
        </p>

        {subtitle && (
          <p className="text-[10px] sm:text-xs text-muted-foreground/60">{subtitle}</p>
        )}
      </div>

      {/* Bottom glow line */}
      <div className={cn(
        "absolute bottom-0 left-4 right-4 h-px opacity-0 group-hover:opacity-100 transition-opacity duration-500",
        trend === 'up' && "bg-gradient-to-r from-transparent via-success/30 to-transparent",
        trend === 'down' && "bg-gradient-to-r from-transparent via-destructive/30 to-transparent",
        !trend && "bg-gradient-to-r from-transparent via-muted-foreground/15 to-transparent"
      )} />
    </div>
  );
}
