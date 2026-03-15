import { useState, useEffect } from 'react';
import { useStoreCategories } from '@/hooks/useStoreCategories';
import { Package, Store, ArrowRight } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { StoreProductWithCategory, isProductInStock } from '@/hooks/useStoreProducts';
import { ProductDetailModal } from './ProductDetailModal';

interface StoreCategoriesSectionProps {
  hideHeader?: boolean;
}

export function StoreCategoriesSection({ hideHeader = false }: StoreCategoriesSectionProps) {
  const { categories, isLoading } = useStoreCategories(true);
  const [allProducts, setAllProducts] = useState<StoreProductWithCategory[]>([]);
  const [isLoadingProducts, setIsLoadingProducts] = useState(true);
  const [selectedProduct, setSelectedProduct] = useState<StoreProductWithCategory | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [expanded, setExpanded] = useState(false);

  // Fetch ALL products
  useEffect(() => {
    const fetchAll = async () => {
      setIsLoadingProducts(true);
      const { data, error } = await supabase
        .from('store_products_public')
        .select('*')
        .eq('status', 'active')
        .order('is_featured', { ascending: false })
        .order('display_order', { ascending: true });

      if (!error && data) {
        const mapped = data.map(p => ({
          ...p,
          stock: null,
          post_sale_instructions: null,
          product_type: 'lines' as const,
          delivery_type: 'automatic' as const,
          store_categories: null,
        })) as StoreProductWithCategory[];
        setAllProducts(mapped);
      }
      setIsLoadingProducts(false);
    };
    fetchAll();
  }, []);

  const firstThree = allProducts.slice(0, 3);
  const rest = allProducts.slice(3);

  const handleProductClick = (product: StoreProductWithCategory) => {
    setSelectedProduct(product);
    setShowModal(true);
  };

  const handleSelectRelatedProduct = (product: StoreProductWithCategory) => {
    setSelectedProduct(product);
  };

  const ProductRow = ({ product }: { product: StoreProductWithCategory }) => {
    const outOfStock = !isProductInStock(product);
    return (
      <div
        onClick={() => handleProductClick(product)}
        className={`group flex items-center gap-3 p-3 rounded-xl bg-card/60 dark:bg-card/40 backdrop-blur-sm border border-border
                   hover:bg-card/80 dark:hover:bg-card/70 hover:shadow-md cursor-pointer transition-all duration-200
                   ${outOfStock ? 'opacity-60' : ''}`}
      >
        <div className="shrink-0 w-10 h-10 rounded-lg bg-muted/50 flex items-center justify-center overflow-hidden">
          {product.image_url ? (
            <img src={product.image_url} alt={product.name ?? ''} className="w-full h-full object-cover" />
          ) : (
            <Package className="h-5 w-5 text-muted-foreground/50" />
          )}
        </div>
        <div className="flex-1 min-w-0">
          <h4 className="text-sm font-medium text-foreground line-clamp-1 group-hover:text-primary transition-colors">
            {product.name}
          </h4>
          {product.short_description && (
            <p className="text-[10px] text-muted-foreground line-clamp-1 mt-0.5">
              {product.short_description}
            </p>
          )}
        </div>
        <div className="shrink-0 text-right">
          <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400">
            R$ {product.price}
          </span>
        </div>
      </div>
    );
  };

  if (isLoading || isLoadingProducts) {
    return (
      <section className="w-full animate-auth-field opacity-0" style={{ animationDelay: '0.6s' }}>
        {!hideHeader && (
          <div className="text-center mb-4">
            <h2 className="text-lg font-bold text-foreground">Loja Nova Era</h2>
          </div>
        )}
        <div className="flex items-center justify-center py-6">
          <div className="w-5 h-5 border-2 border-primary border-t-transparent rounded-full animate-spin" />
        </div>
      </section>
    );
  }

  if (categories.length === 0 && allProducts.length === 0) {
    return (
      <section className="w-full animate-auth-field opacity-0" style={{ animationDelay: '0.6s' }}>
        {!hideHeader && (
          <div className="text-center mb-4">
            <div className="flex items-center justify-center gap-2 mb-2">
              <Store className="h-5 w-5 text-primary" />
              <h2 className="text-lg font-bold text-foreground">Loja Nova Era</h2>
            </div>
          </div>
        )}
        <div className="p-6 rounded-xl bg-card/60 dark:bg-card/40 backdrop-blur-sm border border-border text-center">
          <Package className="h-10 w-10 mx-auto mb-3 text-muted-foreground/50" />
          <p className="text-sm text-muted-foreground">Nenhum produto disponível ainda.</p>
        </div>
      </section>
    );
  }

  return (
    <section className="w-full animate-auth-field opacity-0" style={{ animationDelay: '0.6s' }}>
      {!hideHeader && (
        <div className="text-center mb-4">
          <div className="flex items-center justify-center gap-2 mb-2">
            <Store className="h-5 w-5 text-primary" />
            <h2 className="text-lg font-bold text-foreground">Loja Nova Era</h2>
          </div>
          <p className="text-sm text-muted-foreground">
            Produtos digitais para sua operação.
          </p>
        </div>
      )}

      {/* First 3 products always visible */}
      <div className="grid grid-cols-1 gap-3">
        {firstThree.map((product) => (
          <ProductRow key={product.id} product={product} />
        ))}
      </div>

      {/* Expandable rest */}
      {rest.length > 0 && (
        <>
          <div
            className={`grid grid-cols-1 gap-3 overflow-hidden transition-all duration-500 ease-in-out ${
              expanded ? 'max-h-[2000px] opacity-100 mt-3' : 'max-h-0 opacity-0 mt-0'
            }`}
          >
            {rest.map((product) => (
              <ProductRow key={product.id} product={product} />
            ))}
          </div>

          <button
            onClick={() => setExpanded(!expanded)}
            className="mt-3 w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-emerald-600/10 dark:bg-emerald-500/10 border border-emerald-500/20 hover:bg-emerald-600/20 transition-colors text-sm font-medium text-emerald-700 dark:text-emerald-400"
          >
            {expanded ? 'Ver menos' : 'Ver todos os produtos'}
            <ArrowRight className={`h-4 w-4 transition-transform duration-300 ${expanded ? 'rotate-[-90deg]' : ''}`} />
          </button>
        </>
      )}

      {/* Product Detail Modal */}
      <ProductDetailModal
        product={selectedProduct}
        open={showModal}
        onOpenChange={setShowModal}
        relatedProducts={allProducts}
        onSelectProduct={handleSelectRelatedProduct}
      />
    </section>
  );
}
