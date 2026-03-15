import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { ShoppingBag, ArrowRight, Sparkles, Crown } from 'lucide-react';

interface StorePromoBannerProps {
  onNavigateToStore: () => void;
}

interface FeaturedProduct {
  name: string;
  price: string;
  comparison_price: string | null;
  image_url: string | null;
  is_featured: boolean;
}

export function StorePromoBanner({ onNavigateToStore }: StorePromoBannerProps) {
  const [featured, setFeatured] = useState<FeaturedProduct | null>(null);

  useEffect(() => {
    const fetch = async () => {
      const { data } = await supabase
        .from('store_products')
        .select('name, price, comparison_price, image_url, is_featured')
        .eq('status', 'active')
        .order('is_featured', { ascending: false });
      if (data && data.length > 0) {
        const vipProduct = data.find(p => p.name?.toLowerCase().includes('vip'));
        setFeatured((vipProduct || data[0]) as FeaturedProduct);
      }
    };
    fetch();
  }, []);

  if (!featured) return null;

  const isVip = featured.name.toLowerCase().includes('vip');

  return (
    <div
      onClick={onNavigateToStore}
      className="group relative overflow-hidden rounded-xl cursor-pointer transition-all duration-300 
        border border-amber-500/30 bg-card/40 backdrop-blur-xl
        hover:border-amber-500/50 hover:shadow-neon-gold animate-border-glow"
    >
      {/* Shimmer effect */}
      <div className="absolute inset-0 bg-gradient-to-r from-transparent via-amber-400/3 to-transparent translate-x-[-200%] group-hover:translate-x-[200%] transition-transform duration-1000" />

      <div className="relative z-10 flex items-center gap-4 p-4">
        {/* Icon */}
        <div className="shrink-0 flex items-center justify-center w-12 h-12 rounded-xl bg-amber-500/10 border border-amber-500/20">
          {isVip ? (
            <Crown className="h-6 w-6 text-amber-400" />
          ) : (
            <ShoppingBag className="h-6 w-6 text-amber-400" />
          )}
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-0.5">
            <Sparkles className="h-3.5 w-3.5 text-amber-400" />
            <span className="text-[11px] font-semibold uppercase tracking-wider text-amber-400 font-display">
              {isVip ? 'Produto em Destaque' : 'Confira na Loja'}
            </span>
          </div>
          <p className="text-sm font-bold text-foreground truncate">
            {featured.name}
          </p>
          <div className="flex items-center gap-2 mt-0.5">
            {featured.comparison_price && (
              <span className="text-xs line-through text-muted-foreground">R$ {featured.comparison_price}</span>
            )}
            <span className="text-sm font-bold font-display text-success">R$ {featured.price}</span>
          </div>
        </div>

        {/* CTA */}
        <div className="shrink-0 flex items-center gap-1.5 text-amber-400 group-hover:text-amber-300 transition-colors">
          <span className="hidden sm:inline text-xs font-semibold font-display">Ver mais</span>
          <ArrowRight className="h-4 w-4 group-hover:translate-x-0.5 transition-transform" />
        </div>
      </div>
    </div>
  );
}
