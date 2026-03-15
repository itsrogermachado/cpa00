import { useState, useEffect } from 'react';
import { Crown, Star, Zap, ShieldCheck, ArrowRight } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { ProductDetailModal } from '@/components/store/ProductDetailModal';
import { StoreProductWithCategory } from '@/hooks/useStoreProducts';

export function VipHighlightCard() {
  const [vipProduct, setVipProduct] = useState<StoreProductWithCategory | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [allProducts, setAllProducts] = useState<StoreProductWithCategory[]>([]);

  useEffect(() => {
    const fetchVip = async () => {
      const { data } = await supabase
        .from('store_products_public')
        .select('*')
        .eq('status', 'active')
        .order('is_featured', { ascending: false });

      if (data && data.length > 0) {
        const mapped = data.map(p => ({
          ...p,
          stock: null,
          post_sale_instructions: null,
          product_type: 'lines' as const,
          delivery_type: 'automatic' as const,
          store_categories: null,
        })) as StoreProductWithCategory[];

        setAllProducts(mapped);
        const vip = mapped.find(p => p.name?.toLowerCase().includes('vip'));
        if (vip) setVipProduct(vip);
      }
    };
    fetchVip();
  }, []);

  if (!vipProduct) return null;

  return (
    <>
      <div
        onClick={() => setShowModal(true)}
        className="group relative w-full overflow-hidden rounded-xl cursor-pointer transition-all duration-300
          border border-gold/40 hover:border-gold/70
          bg-card shadow-md hover:shadow-lg"
        style={{
          background: 'linear-gradient(135deg, hsl(var(--gold) / 0.1), hsl(var(--card)), hsl(var(--gold) / 0.05))',
        }}
      >
        {/* Badge */}
        <div className="absolute top-2 right-2 z-20">
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider
            bg-gold text-gold-foreground shadow">
            <Star className="h-3 w-3 fill-current" />
            Mais vendido
          </span>
        </div>

        <div className="relative z-10 p-4">
          {/* Header row */}
          <div className="flex items-center gap-2.5 mb-3">
            <div
              className="flex items-center justify-center w-9 h-9 rounded-lg shrink-0"
              style={{
                background: 'linear-gradient(135deg, hsl(var(--gold)), hsl(var(--gold) / 0.7))',
              }}
            >
              <Crown className="h-4.5 w-4.5 text-gold-foreground" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-bold font-display text-foreground leading-tight">
                {vipProduct.name}
              </h3>
              {vipProduct.short_description && (
                <p className="text-xs text-muted-foreground line-clamp-1">
                  {vipProduct.short_description}
                </p>
              )}
            </div>
          </div>

          {/* Benefits inline */}
          <div className="flex flex-wrap gap-1.5 mb-3">
            {[
              { icon: Zap, label: 'Métodos exclusivos' },
              { icon: ShieldCheck, label: 'Suporte prioritário' },
              { icon: Star, label: 'Conteúdo premium' },
            ].map((b, i) => (
              <span key={i} className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-muted/50 border border-border text-xs">
                <b.icon className="h-3 w-3 text-gold shrink-0" />
                <span className="font-medium text-foreground">{b.label}</span>
              </span>
            ))}
          </div>

          {/* Price + CTA */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-baseline gap-1.5">
              {vipProduct.comparison_price && (
                <span className="text-xs line-through text-muted-foreground">
                  R$ {vipProduct.comparison_price}
                </span>
              )}
              <span className="text-lg font-bold font-display text-success">
                R$ {vipProduct.price}
              </span>
            </div>
            <button
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold
                bg-gold text-gold-foreground shadow
                hover:shadow-md transition-all duration-300 whitespace-nowrap"
            >
              Quero ser VIP
              <ArrowRight className="h-3.5 w-3.5 group-hover:translate-x-0.5 transition-transform" />
            </button>
          </div>
        </div>
      </div>

      <ProductDetailModal
        product={vipProduct}
        open={showModal}
        onOpenChange={setShowModal}
        relatedProducts={allProducts}
        onSelectProduct={(p) => setVipProduct(p)}
      />
    </>
  );
}
