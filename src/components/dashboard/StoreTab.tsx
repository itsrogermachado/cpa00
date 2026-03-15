import { useState, useEffect, useMemo, useRef } from 'react';

import { useStoreCategories } from '@/hooks/useStoreCategories';
import { ProductDetailModal } from '@/components/store/ProductDetailModal';

import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { supabase } from '@/integrations/supabase/client';
import { StoreProductWithCategory, getProductStockCount } from '@/hooks/useStoreProducts';
import { 
  Package, 
   
  Store,
  Sparkles,
  Star,
  Zap,
  ArrowDown,
  Search,
  
  ArrowRight,
  Copy,
  Check,
} from 'lucide-react';

export function StoreTab() {
  
  const { isLoading: categoriesLoading } = useStoreCategories(true);
  
  const productsRef = useRef<HTMLDivElement>(null);

  const [activeCategory] = useState<string>('all');
  const [allProducts, setAllProducts] = useState<StoreProductWithCategory[]>([]);
  const [isLoadingProducts, setIsLoadingProducts] = useState(true);
  const [selectedProduct, setSelectedProduct] = useState<StoreProductWithCategory | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [couponCopied, setCouponCopied] = useState(false);

  // Fetch ALL products at once
  useEffect(() => {
    const fetchAllProducts = async () => {
      setIsLoadingProducts(true);
      const { data, error } = await supabase
        .from('store_products')
        .select('*, store_categories(name, slug)')
        .eq('status', 'active')
        .order('display_order', { ascending: true });

      if (!error && data) {
        setAllProducts(data as StoreProductWithCategory[]);
      }
      setIsLoadingProducts(false);
    };
    fetchAllProducts();
  }, []);

  const filteredProducts = useMemo(() => {
    let products = allProducts;
    if (activeCategory !== 'all') {
      products = products.filter(p => p.category_id === activeCategory);
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      products = products.filter(p => p.name.toLowerCase().includes(q));
    }
    return products;
  }, [allProducts, activeCategory, searchQuery]);

  // Find VIP product
  const vipProduct = useMemo(() => {
    return allProducts.find(p => 
      p.name.toLowerCase().includes('vip') || p.name.toLowerCase().includes('grupo vip')
    );
  }, [allProducts]);

  const nonVipProducts = useMemo(() => {
    if (!vipProduct) return filteredProducts;
    return filteredProducts.filter(p => p.id !== vipProduct.id);
  }, [filteredProducts, vipProduct]);

  const handleProductClick = (product: StoreProductWithCategory) => {
    setSelectedProduct(product);
    setModalOpen(true);
  };


  const handleSelectRelatedProduct = (product: StoreProductWithCategory) => {
    setSelectedProduct(product);
  };

  const scrollToProducts = () => {
    productsRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleCopyCoupon = () => {
    navigator.clipboard.writeText('NV25');
    setCouponCopied(true);
    setTimeout(() => setCouponCopied(false), 2000);
  };

  if (categoriesLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-32 w-full rounded-2xl" />
        <div className="flex gap-2">
          {[1, 2, 3].map(i => <Skeleton key={i} className="h-9 w-28 rounded-full" />)}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map(i => <Skeleton key={i} className="h-64 w-full rounded-xl" />)}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-emerald-600 via-emerald-700 to-emerald-900 dark:from-emerald-800 dark:via-emerald-900 dark:to-emerald-950 p-6 sm:p-8 pb-10 sm:pb-12">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_50%,rgba(255,255,255,0.08),transparent_60%)]" />
        <div className="absolute top-3 right-4 opacity-10">
          <Sparkles className="h-20 w-20 text-white" />
        </div>
        <div className="relative z-10">
          <h2 className="text-xl sm:text-2xl font-bold text-white flex items-center gap-2">
            🔥 Ferramentas para turbinar sua operação
          </h2>
          <p className="text-emerald-100/80 text-sm mt-1.5 max-w-lg">
            Explore os melhores produtos e serviços digitais selecionados para impulsionar seus resultados.
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2 text-sm text-white">
            <span>🏷️ Use o cupom</span>
            <span className="inline-flex items-center gap-1.5 bg-emerald-400/20 border border-emerald-300/30 px-2.5 py-1 rounded-lg">
              <span className="font-bold tracking-wider text-emerald-100">NV25</span>
              <button
                onClick={handleCopyCoupon}
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white/15 hover:bg-white/25 transition-colors text-[11px] font-medium text-white"
              >
                {couponCopied ? <><Check className="h-3 w-3" /> Copiado!</> : <><Copy className="h-3 w-3" /> Copiar</>}
              </button>
            </span>
            <span>e garanta <span className="font-bold">25% OFF!</span></span>
          </div>
        </div>
        {/* Ver ofertas link at bottom center */}
        <button
          onClick={scrollToProducts}
          className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1 text-emerald-200/70 hover:text-white text-xs font-medium transition-colors"
        >
          Ver ofertas <ArrowDown className="h-3.5 w-3.5 animate-bounce" />
        </button>
      </div>


      {/* Search Bar */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <input
          type="text"
          placeholder="Buscar produto..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-border bg-card text-foreground text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary/50 transition-all"
        />
      </div>

      {/* VIP Highlight Card */}
      {vipProduct && !searchQuery.trim() && activeCategory === 'all' && (
        <div
          ref={productsRef}
          onClick={() => handleProductClick(vipProduct)}
          className="w-full rounded-xl border border-amber-500/30 bg-card/40 backdrop-blur-xl p-4 sm:p-5 mb-2 cursor-pointer group transition-all duration-300 hover:shadow-neon-gold hover:border-amber-500/60 relative overflow-hidden animate-border-glow"
        >
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_70%_30%,rgba(251,191,36,0.08),transparent_60%)]" />
          <div className="relative z-10 flex items-center justify-between gap-4">
            {/* Left side */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                <span className="text-2xl sm:text-3xl">👑</span>
                <h3 className="text-lg sm:text-xl font-bold text-amber-400">
                  GRUPO VIP
                </h3>
                <Badge className="bg-amber-500/25 text-amber-300 border border-amber-500/40 text-[10px] gap-0.5 font-semibold px-1.5 py-0.5">
                  <Star className="h-2.5 w-2.5" /> Mais vendido
                </Badge>
              </div>
              <p className="text-amber-200/70 text-xs sm:text-sm mb-2">
                {vipProduct.short_description || 'Acesso exclusivo a conteúdos premium, métodos e suporte prioritário.'}
              </p>
              <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-amber-400/80">
                <span>✓ Métodos exclusivos</span>
                <span>✓ Suporte prioritário</span>
                <span>✓ Conteúdo premium</span>
              </div>
            </div>
            {/* Right side */}
            <div className="flex flex-col items-end gap-2 shrink-0">
              <div className="text-right">
                {vipProduct.comparison_price && (
                  <span className="text-xs text-amber-400/50 line-through block">R$ {vipProduct.comparison_price}</span>
                )}
                <span className="text-xl sm:text-2xl font-bold text-amber-300">R$ {vipProduct.price}</span>
              </div>
              <Button
                onClick={(e) => { e.stopPropagation(); handleProductClick(vipProduct); }}
                size="sm"
                className="gap-1 bg-amber-500/25 hover:bg-amber-500/35 text-amber-300 border border-amber-500/40 hover:border-amber-400/60 text-xs"
              >
                Quero ser VIP
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Products Grid */}
      <div ref={!vipProduct || searchQuery.trim() || activeCategory !== 'all' ? productsRef : undefined}>
        {isLoadingProducts ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3].map(i => <Skeleton key={i} className="h-64 w-full rounded-xl" />)}
          </div>
        ) : (searchQuery.trim() ? filteredProducts : nonVipProducts).length === 0 ? (
          <div className="p-12 rounded-xl bg-card border border-border text-center">
            <Package className="h-12 w-12 mx-auto mb-4 text-muted-foreground/50" />
            <p className="text-muted-foreground">Nenhum produto encontrado{searchQuery.trim() ? ` para "${searchQuery}"` : ' nesta categoria'}.</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3">
            {(searchQuery.trim() ? filteredProducts : nonVipProducts).map((product) => {
              const stockCount = getProductStockCount(product);
              const isOutOfStock = stockCount === 0;

              return (
                <div
                  key={product.id}
                  onClick={() => handleProductClick(product)}
                  className={`rounded-xl overflow-hidden border border-border/30 bg-card/40 backdrop-blur-xl flex flex-col cursor-pointer hover:border-border/60 transition-all duration-200
                             ${isOutOfStock ? 'opacity-40 blur-[0.5px]' : ''}`}
                >
                  {/* Image */}
                  <div className="relative w-full h-40 overflow-hidden shrink-0 bg-card flex items-center justify-center">
                    {product.image_url ? (
                      <img
                        src={product.image_url}
                        alt={product.name}
                        className="max-w-full max-h-full object-contain"
                        loading="lazy"
                      />
                    ) : (
                      <Store className="h-8 w-8 text-muted-foreground/30" />
                    )}
                    
                    {/* Badges */}
                    <div className="absolute top-1.5 left-1.5 flex flex-col gap-1">
                      {product.is_featured && (
                        <Badge className="bg-amber-500/90 text-white border-0 text-[10px] gap-0.5 px-1.5 py-0.5">
                          <Star className="h-2.5 w-2.5" /> Destaque
                        </Badge>
                      )}
                      {product.comparison_price && !isOutOfStock && (
                        <Badge className="bg-destructive/90 text-destructive-foreground border-0 text-[10px] gap-0.5 px-1.5 py-0.5 animate-pulse">
                          <Zap className="h-2.5 w-2.5" /> Oferta
                        </Badge>
                      )}
                    </div>

                    {isOutOfStock && (
                      <div className="absolute inset-0 bg-background/60 flex items-center justify-center">
                        <Badge variant="secondary" className="text-xs">Esgotado</Badge>
                      </div>
                    )}
                  </div>

                  {/* Content */}
                  <div className="p-3 flex flex-col gap-2 flex-1">
                    <p className="text-xs font-bold uppercase tracking-wide line-clamp-2 leading-tight text-foreground">
                      {product.name}
                    </p>

                    <div className="flex items-center gap-2">
                      {product.comparison_price && (
                        <span className="text-xs line-through text-muted-foreground">
                          R$ {product.comparison_price}
                        </span>
                      )}
                      <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400">
                        R$ {product.price}
                      </span>
                    </div>

                    {isOutOfStock ? (
                      <span className="w-full mt-auto py-1.5 text-xs rounded-lg bg-muted text-muted-foreground text-center">
                        Esgotado
                      </span>
                    ) : (
                      <button
                        onClick={(e) => { e.stopPropagation(); handleProductClick(product); }}
                        className="w-full mt-auto py-1.5 text-xs rounded-lg bg-gradient-to-r from-success to-success/80 hover:from-success/90 hover:to-success/70 text-success-foreground font-semibold flex items-center justify-center gap-1 transition-all shadow-neon-green"
                      >
                        🛒 Comprar
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>


      {/* Product Detail Modal */}
      <ProductDetailModal
        product={selectedProduct}
        open={modalOpen}
        onOpenChange={setModalOpen}
        relatedProducts={filteredProducts}
        onSelectProduct={handleSelectRelatedProduct}
      />
    </div>
  );
}
