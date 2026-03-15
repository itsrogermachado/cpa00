import { useAuth } from '@/contexts/AuthContext';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { NotificationBadge } from './NotificationBadge';
import { 
  Receipt, 
  Wallet, 
  BarChart3, 
  Video, 
  Calculator, 
  Users, 
  Package, 
  ShoppingBag,
  Ticket,
  User,
  Globe,
  LogOut,
  ChevronLeft,
  ChevronRight,
  DollarSign,
  LayoutDashboard,
  Lightbulb,
  Trophy,
} from 'lucide-react';
import { useState } from 'react';

interface DashboardSidebarProps {
  currentTab: string;
  onTabChange: (tab: string) => void;
  onSignOut: () => void;
  newTutorialsCount: number;
}

const mainNavItems = [
  { id: 'overview', label: 'Visão Geral', icon: LayoutDashboard },
  { id: 'my-operations', label: 'Minhas Operações', icon: Receipt },
  { id: 'my-expenses', label: 'Gastos', icon: Wallet },
  { id: 'comparison', label: 'Comparativo', icon: BarChart3 },
  { id: 'tutorials', label: 'Tutoriais', icon: Video, hasBadge: true },
  { id: 'surebet', label: 'Surebet', icon: Calculator },
  { id: 'team', label: 'Meu Time', icon: Users },
  { id: 'store', label: 'Loja', icon: ShoppingBag, hasPromo: true },
  { id: 'my-orders', label: 'Meus Pedidos', icon: Package },
  { id: 'ranking', label: 'Ranking', icon: Trophy },
  { id: 'suggestions', label: 'Sugestões', icon: Lightbulb },
];

const adminNavItems = [
  { id: 'store-categories', label: 'Categorias', icon: Package },
  { id: 'store-products', label: 'Produtos', icon: ShoppingBag },
  { id: 'store-coupons', label: 'Cupons', icon: Ticket },
  { id: 'store-sales', label: 'Vendas', icon: DollarSign },
  { id: 'individual', label: 'Individuais', icon: User },
  { id: 'global', label: 'Global', icon: Globe },
];

export function DashboardSidebar({ 
  currentTab, 
  onTabChange, 
  onSignOut,
  newTutorialsCount 
}: DashboardSidebarProps) {
  const { isAdmin } = useAuth();
  const [isCollapsed, setIsCollapsed] = useState(false);

  const NavItem = ({ item }: { item: { id: string; label: string; icon: any; hasBadge?: boolean; hasPromo?: boolean } }) => {
    const isActive = currentTab === item.id;
    const Icon = item.icon;
    const showBadge = item.hasBadge && newTutorialsCount > 0;
    const showPromo = item.hasPromo && !isActive;

    return (
      <div className="relative group/tooltip">
        <button
          onClick={() => onTabChange(item.id)}
          className={cn(
            "w-full flex items-center gap-3 h-10 px-3 rounded-xl transition-all duration-200 group/item relative",
            isActive && [
              "text-foreground font-medium bg-success/[0.06]",
            ],
            !isActive && "text-muted-foreground hover:text-foreground hover:bg-muted/20",
            isCollapsed && "justify-center px-2"
          )}
        >
          {/* Active indicator — neon green left bar */}
          {isActive && (
            <div className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-5 rounded-r-full bg-success shadow-[0_0_8px_hsl(var(--neon-green))]" />
          )}

          <div className="relative shrink-0">
            <Icon className={cn(
              "h-[18px] w-[18px] transition-all duration-200",
              isActive ? "text-success" : "text-muted-foreground group-hover/item:text-foreground"
            )} strokeWidth={1.5} />
            {showPromo && (
              <span className="absolute -top-1 -right-1 flex h-2.5 w-2.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-success opacity-75" />
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-success" />
              </span>
            )}
          </div>
          {!isCollapsed && (
            <span className="flex-1 text-left text-sm tracking-wide">{item.label}</span>
          )}
          {!isCollapsed && showBadge && (
            <NotificationBadge count={newTutorialsCount} />
          )}
        </button>
        {/* Glassmorphism tooltip when collapsed */}
        {isCollapsed && (
          <div className="absolute left-full top-1/2 -translate-y-1/2 ml-2 px-3 py-1.5 rounded-lg opacity-0 pointer-events-none group-hover/tooltip:opacity-100 transition-all duration-200 whitespace-nowrap z-50 text-xs font-medium text-foreground bg-card/90 backdrop-blur-xl border border-border/40 shadow-lg">
            {item.label}
          </div>
        )}
      </div>
    );
  };

  return (
    <aside 
      className={cn(
        "h-full flex flex-col relative transition-all duration-400 ease-out",
        "bg-background/80 backdrop-blur-lg border-r border-border/50",
        isCollapsed ? "w-16" : "w-60"
      )}
    >
      {/* Collapse Button */}
      <Button
        variant="outline"
        size="icon"
        onClick={() => setIsCollapsed(!isCollapsed)}
        className={cn(
          "absolute -right-3 top-[200px] z-50 h-6 w-6 rounded-full",
          "bg-card/80 backdrop-blur-xl border border-border/40 shadow-lg",
          "hover:bg-success/10 text-muted-foreground hover:text-success",
          "transition-all duration-300 hover:scale-110"
        )}
      >
        {isCollapsed ? <ChevronRight className="h-3 w-3" /> : <ChevronLeft className="h-3 w-3" />}
      </Button>

      <ScrollArea className="flex-1 px-2 pt-4 pb-4 relative">
        {/* Main Navigation */}
        <div className="space-y-0.5">
          {!isCollapsed && (
            <p className="text-[10px] text-muted-foreground/40 uppercase tracking-[0.15em] px-3 mb-2 font-semibold font-display">
              Principal
            </p>
          )}
          {mainNavItems.map((item) => (
            <NavItem key={item.id} item={item} />
          ))}
        </div>

        {/* Admin Navigation */}
        {isAdmin && (
          <div className="mt-6 space-y-0.5">
            {!isCollapsed && (
              <>
                <div className="mx-3 mb-3 h-px bg-gradient-to-r from-transparent via-border/40 to-transparent" />
                <p className="text-[10px] text-muted-foreground/40 uppercase tracking-[0.15em] px-3 mb-2 font-semibold font-display">
                  Administração
                </p>
              </>
            )}
            {adminNavItems.map((item) => (
              <NavItem key={item.id} item={item} />
            ))}
          </div>
        )}
      </ScrollArea>

      {/* Footer */}
      <div className="relative p-3 border-t border-border/20">
        <Button
          variant="ghost"
          size="sm"
          onClick={onSignOut}
          className={cn(
            "w-full text-muted-foreground hover:text-destructive hover:bg-destructive/8 rounded-xl transition-all duration-200",
            isCollapsed ? "justify-center" : "justify-start gap-2"
          )}
        >
          <LogOut className="h-4 w-4" strokeWidth={1.5} />
          {!isCollapsed && <span>Sair</span>}
        </Button>
      </div>
    </aside>
  );
}
