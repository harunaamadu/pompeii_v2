import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ChevronRight,
  Heart,
  Minus,
  Plus,
  RotateCcw,
  ShieldCheck,
  Star,
  Truck,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  formatMoney,
  getDiscountPercent,
  getSimilarProducts,
  getStockMeta,
} from '../data/catalog';
import type { CurrencyCode, Product, ProductCategory } from '../types/store';
import { ProductArtwork } from './ProductArtwork';
import { ProductReviews } from './ProductReviews';
import { ShelfProductCard } from './ShelfProductCard';
import type { ToastVariant } from './ToastContainer';

interface ProductPageProps {
  product: Product | undefined;
  allProducts: Product[];
  currency: CurrencyCode;
  inventoryCounts: Record<string, number>;
  inventoryThresholds: Record<string, number>;
  warehouseCode: string;
  shippingCity: string;
  wishlistIds: string[];
  recentIds: string[];
  user: User | null;
  isAdmin: boolean;
  onSignIn: () => void;
  onNotify: (message: string, variant?: ToastVariant) => void;
  onGoHome: () => void;
  onGoShop: (category?: 'All' | ProductCategory) => void;
  onInspectProduct: (product: Product) => void;
  onAddToCart: (product: Product, variant: string, quantity: number) => void;
  onBuyNow: (product: Product, variant: string, quantity: number) => void;
  onToggleWishlist: (productId: string) => void;
}

export function ProductPage({
  product,
  allProducts,
  currency,
  inventoryCounts,
  inventoryThresholds,
  warehouseCode,
  shippingCity,
  wishlistIds,
  recentIds,
  user,
  isAdmin,
  onSignIn,
  onNotify,
  onGoHome,
  onGoShop,
  onInspectProduct,
  onAddToCart,
  onBuyNow,
  onToggleWishlist,
}: ProductPageProps) {
  const [selectedVariant, setSelectedVariant] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [activeFrame, setActiveFrame] = useState<'studio' | 'detail' | 'scale'>('studio');
  const [liveReviewStats, setLiveReviewStats] = useState<{
    count: number;
    average: number | null;
  }>({ count: 0, average: null });

  useEffect(() => {
    if (product) {
      setSelectedVariant(product.variants[0] ?? 'Standard');
      setQuantity(1);
      setActiveFrame('studio');
      setLiveReviewStats({ count: 0, average: null });
    }
  }, [product?.id]);

  const similarProducts = useMemo(() => {
    if (!product) return [];
    return getSimilarProducts(product, allProducts, inventoryCounts, 4);
  }, [product, allProducts, inventoryCounts]);

  const recentAlsoViewed = useMemo(() => {
    if (!product) return [];
    const similarSet = new Set(similarProducts.map((s) => s.product.id));
    return recentIds
      .filter((id) => id !== product.id && !similarSet.has(id))
      .map((id) => allProducts.find((p) => p.id === id))
      .filter((p): p is Product => Boolean(p && p.active))
      .slice(0, 4);
  }, [product, recentIds, similarProducts, allProducts]);

  if (!product) {
    return (
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-24 text-center">
        <p className="font-mono text-xs uppercase tracking-widest text-amber-700 dark:text-amber-400">
          Edition unavailable
        </p>
        <h1 className="mt-3 font-display text-3xl font-bold text-[#141517] dark:text-[#F3F4F6]">
          We couldn&apos;t find this product
        </h1>
        <p className="mt-2 text-sm text-[#5E626A] dark:text-[#9CA3AF] max-w-md mx-auto">
          It may have been archived or moved from the live catalog. Explore our current editions in the shop.
        </p>
        <div className="mt-6 flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => onGoShop('All')}
            className="h-10 px-5 rounded-lg bg-[#141517] text-white dark:bg-amber-500 dark:text-[#111317] text-xs font-semibold cursor-pointer"
          >
            Browse shop
          </button>
          <button
            type="button"
            onClick={onGoHome}
            className="h-10 px-5 rounded-lg border border-[#DCDCD6] dark:border-[#2B303B] text-xs font-semibold text-[#141517] dark:text-[#F3F4F6] cursor-pointer"
          >
            Back to home
          </button>
        </div>
      </div>
    );
  }

  const stock = inventoryCounts[product.id] ?? product.defaultStock;
  const lowStockThreshold = inventoryThresholds[product.id] ?? product.lowStockThreshold;
  const stockMeta = getStockMeta(stock, lowStockThreshold);
  const discount = getDiscountPercent(product.priceCents, product.compareAtCents);
  const outOfStock = stock <= 0;
  const maxQty = Math.max(1, stock);
  const isWishlisted = wishlistIds.includes(product.id);
  const savingsCents =
    product.compareAtCents && product.compareAtCents > product.priceCents
      ? product.compareAtCents - product.priceCents
      : 0;

  const displayRating = liveReviewStats.average ?? product.rating;
  const displayReviewCount =
    liveReviewStats.count > 0 ? liveReviewStats.count : product.reviewCount;

  const frameClass =
    activeFrame === 'detail'
      ? 'scale-125 origin-center transition-transform duration-300'
      : activeFrame === 'scale'
        ? 'scale-90 transition-transform duration-300'
        : 'scale-100 transition-transform duration-300';

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-8 sm:py-10">
      {/* Breadcrumb bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs text-[#5E626A] dark:text-[#9CA3AF]">
          <button
            type="button"
            onClick={onGoHome}
            className="hover:text-[#141517] dark:hover:text-[#F3F4F6] cursor-pointer"
          >
            Home
          </button>
          <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
          <button
            type="button"
            onClick={() => onGoShop('All')}
            className="hover:text-[#141517] dark:hover:text-[#F3F4F6] cursor-pointer"
          >
            Shop
          </button>
          <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
          <button
            type="button"
            onClick={() => onGoShop(product.category)}
            className="hover:text-[#141517] dark:hover:text-[#F3F4F6] cursor-pointer"
          >
            {product.category}
          </button>
          <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
          <span className="text-[#141517] dark:text-[#F3F4F6] font-medium truncate max-w-[200px] sm:max-w-xs">
            {product.name}
          </span>
        </nav>

        <button
          type="button"
          onClick={() => onGoShop(product.category)}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5E626A] dark:text-[#9CA3AF] hover:text-[#141517] dark:hover:text-[#F3F4F6] cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          Back to {product.category}
        </button>
      </div>

      {/* Main 2-column product stage */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
        {/* Left gallery */}
        <div className="lg:col-span-7 space-y-4">
          <div className="relative aspect-[4/3] rounded-2xl bg-[#ECECE7] dark:bg-[#1A1D24] border border-[#E5E5E0] dark:border-[#242831] overflow-hidden">
            <div className={`w-full h-full ${frameClass}`}>
              <ProductArtwork product={product} />
            </div>
            {discount && (
              <span className="absolute top-4 left-4 px-2.5 py-1 rounded-md bg-amber-500 text-xs font-bold text-[#111317] tabular-nums">
                Save {discount}%
              </span>
            )}
            <button
              type="button"
              onClick={() => onToggleWishlist(product.id)}
              aria-label={isWishlisted ? 'Remove from saved items' : 'Save to wishlist'}
              className="absolute top-4 right-4 w-10 h-10 rounded-lg bg-white/90 dark:bg-[#14161B]/90 backdrop-blur-xs border border-[#E5E5E0] dark:border-[#2B303B] flex items-center justify-center text-[#141517] dark:text-[#F3F4F6] hover:text-amber-600 dark:hover:text-amber-400 cursor-pointer"
            >
              <Heart className="w-4 h-4" fill={isWishlisted ? 'currentColor' : 'none'} />
            </button>
          </div>

          {/* Thumbnail view selector */}
          <div className="grid grid-cols-3 gap-3">
            {(
              [
                { id: 'studio', label: 'Studio view', cls: '' },
                { id: 'detail', label: 'Material detail', cls: 'scale-125' },
                { id: 'scale', label: 'Profile scale', cls: 'scale-90' },
              ] as const
            ).map((frame) => {
              const active = activeFrame === frame.id;
              return (
                <button
                  key={frame.id}
                  type="button"
                  onClick={() => setActiveFrame(frame.id)}
                  className={`group rounded-xl overflow-hidden border bg-[#ECECE7] dark:bg-[#1A1D24] text-left cursor-pointer transition-colors ${
                    active
                      ? 'border-amber-600 dark:border-amber-400'
                      : 'border-[#E5E5E0] dark:border-[#242831] hover:border-[#A8A8A0]'
                  }`}
                >
                  <div className="aspect-[16/10] overflow-hidden">
                    <div className={`w-full h-full ${frame.cls}`}>
                      <ProductArtwork product={product} />
                    </div>
                  </div>
                  <p className="px-2.5 py-1.5 bg-white dark:bg-[#14161B] text-[11px] font-medium text-[#52565E] dark:text-[#A1A7B3]">
                    {frame.label}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right sticky purchase panel */}
        <div className="lg:col-span-5 lg:sticky lg:top-28 bg-white dark:bg-[#14161B] border border-[#E5E5E0] dark:border-[#242831] rounded-2xl p-6 sm:p-8 space-y-6">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#5E626A] dark:text-[#9CA3AF]">
              <button
                type="button"
                onClick={() => onGoShop(product.category)}
                className="font-semibold text-amber-700 dark:text-amber-400 hover:underline cursor-pointer"
              >
                {product.category}
              </button>
              <span aria-hidden="true">·</span>
              <span className="font-mono">{product.sku}</span>
              <span aria-hidden="true">·</span>
              <span>Hub {warehouseCode}</span>
            </div>

            <h1 className="mt-2 font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#141517] dark:text-[#F3F4F6] text-balance">
              {product.name}
            </h1>

            <div className="mt-3 flex items-center gap-3 text-sm">
              <span className="inline-flex items-center gap-1 font-semibold tabular-nums text-[#141517] dark:text-[#F3F4F6]">
                <Star className="w-4 h-4 text-amber-500 fill-amber-500" aria-hidden="true" />
                {displayRating.toFixed(1)}
              </span>
              <a
                href="#reviews"
                onClick={(e) => {
                  e.preventDefault();
                  document.getElementById('reviews')?.scrollIntoView({ behavior: 'smooth' });
                }}
                className="text-[#5E626A] dark:text-[#9CA3AF] hover:text-amber-700 dark:hover:text-amber-400 underline-offset-4 hover:underline tabular-nums"
              >
                {liveReviewStats.count > 0
                  ? `${displayReviewCount} customer review${displayReviewCount === 1 ? '' : 's'}`
                  : `${displayReviewCount.toLocaleString()} verified ratings`}
              </a>
              {product.bestSeller && (
                <span className="ml-auto text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                  Top Seller
                </span>
              )}
            </div>
          </div>

          {/* Pricing + live stock */}
          <div className="py-4 border-y border-[#EFEFEA] dark:border-[#232730]">
            <div className="flex items-baseline flex-wrap gap-3">
              <span className="font-mono text-3xl font-bold tabular-nums text-[#141517] dark:text-[#F3F4F6]">
                {formatMoney(product.priceCents, currency)}
              </span>
              {product.compareAtCents && (
                <span className="font-mono text-sm line-through tabular-nums text-[#7A7F87] dark:text-[#6B7280]">
                  {formatMoney(product.compareAtCents, currency)}
                </span>
              )}
              {savingsCents > 0 && (
                <span className="text-xs font-semibold text-amber-700 dark:text-amber-400 tabular-nums">
                  Save {formatMoney(savingsCents, currency)}
                </span>
              )}
            </div>
            <p className={`mt-2 text-xs font-semibold tabular-nums ${stockMeta.tone}`}>
              {stockMeta.label} · Ships to {shippingCity}
            </p>
          </div>

          <p className="text-sm leading-relaxed text-[#4B4F57] dark:text-[#B1B7C3]">
            {product.summary}
          </p>

          {/* Finish / Variant selector */}
          <div>
            <p className="text-xs font-medium text-[#5E626A] dark:text-[#9CA3AF] mb-2.5">
              Finish:{' '}
              <span className="text-[#141517] dark:text-[#F3F4F6] font-semibold">
                {selectedVariant}
              </span>
            </p>
            <div className="flex flex-wrap gap-2">
              {product.variants.map((variant) => {
                const active = variant === selectedVariant;
                return (
                  <button
                    key={variant}
                    type="button"
                    onClick={() => setSelectedVariant(variant)}
                    className={`px-3.5 py-2 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                      active
                        ? 'border-amber-600 bg-amber-50 text-[#141517] dark:border-amber-400 dark:bg-amber-500/15 dark:text-amber-200'
                        : 'border-[#DCDCD6] dark:border-[#2B303B] text-[#52565E] dark:text-[#A1A7B3] hover:border-[#A8A8A0]'
                    }`}
                  >
                    {variant}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quantity & CTAs */}
          <div className="space-y-2.5">
            <div className="flex items-center gap-3">
              <div className="inline-flex items-center border border-[#DCDCD6] dark:border-[#2B303B] rounded-lg h-12">
                <button
                  type="button"
                  disabled={outOfStock || quantity <= 1}
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  aria-label="Decrease quantity"
                  className="w-10 h-full flex items-center justify-center text-[#141517] dark:text-[#F3F4F6] disabled:opacity-40 cursor-pointer"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="w-10 text-center font-mono text-sm font-semibold tabular-nums text-[#141517] dark:text-[#F3F4F6]">
                  {outOfStock ? 0 : Math.min(quantity, maxQty)}
                </span>
                <button
                  type="button"
                  disabled={outOfStock || quantity >= maxQty}
                  onClick={() => setQuantity((q) => Math.min(maxQty, q + 1))}
                  aria-label="Increase quantity"
                  className="w-10 h-full flex items-center justify-center text-[#141517] dark:text-[#F3F4F6] disabled:opacity-40 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>

              <button
                type="button"
                disabled={outOfStock}
                onClick={() =>
                  onAddToCart(product, selectedVariant, Math.min(quantity, maxQty))
                }
                className="flex-1 h-12 px-5 rounded-lg bg-[#141517] text-white dark:bg-[#F3F4F6] dark:text-[#111317] text-sm font-semibold hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                {outOfStock ? 'Currently sold out' : 'Add to bag'}
              </button>
            </div>

            {!outOfStock && (
              <button
                type="button"
                onClick={() =>
                  onBuyNow(product, selectedVariant, Math.min(quantity, maxQty))
                }
                className="w-full h-12 rounded-lg bg-amber-600 hover:bg-amber-700 text-white dark:bg-amber-500 dark:text-[#111317] dark:hover:bg-amber-400 text-sm font-semibold transition-colors cursor-pointer"
              >
                Express buy now
              </button>
            )}
          </div>

          {/* Service guarantees */}
          <div className="pt-5 border-t border-[#EFEFEA] dark:border-[#232730] space-y-3 text-xs text-[#52565E] dark:text-[#A1A7B3]">
            <div className="flex items-center gap-3">
              <Truck className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" aria-hidden="true" />
              <span>Free express shipping on orders over {formatMoney(15000, currency)}</span>
            </div>
            <div className="flex items-center gap-3">
              <ShieldCheck className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" aria-hidden="true" />
              <span>2-year Pompeii architectural studio warranty</span>
            </div>
            <div className="flex items-center gap-3">
              <RotateCcw className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" aria-hidden="true" />
              <span>30-day complimentary returns from {warehouseCode}</span>
            </div>
          </div>

          {/* Tags */}
          {product.tags.length > 0 && (
            <div className="pt-4 border-t border-[#EFEFEA] dark:border-[#232730] flex flex-wrap gap-1.5">
              {product.tags.map((tag) => (
                <span
                  key={tag}
                  className="px-2.5 py-1 rounded-md bg-[#F5F5F1] dark:bg-[#1C2029] text-[11px] font-medium text-[#52565E] dark:text-[#A1A7B3] capitalize"
                >
                  {tag}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Specifications */}
      <section className="mt-14 bg-white dark:bg-[#14161B] border border-[#E5E5E0] dark:border-[#242831] rounded-2xl p-6 sm:p-8">
        <h2 className="font-display text-lg font-bold text-[#141517] dark:text-[#F3F4F6] mb-5">
          Specifications &amp; materials
        </h2>
        <dl className="grid grid-cols-1 md:grid-cols-2 gap-x-10 divide-y divide-[#EFEFEA] dark:divide-[#232730] md:divide-y-0 text-sm">
          <div className="py-3 flex justify-between gap-4 md:border-b md:border-[#EFEFEA] md:dark:border-[#232730]">
            <dt className="text-[#5E626A] dark:text-[#9CA3AF]">Material composition</dt>
            <dd className="text-right font-medium text-[#141517] dark:text-[#F3F4F6]">
              {product.material}
            </dd>
          </div>
          <div className="py-3 flex justify-between gap-4 md:border-b md:border-[#EFEFEA] md:dark:border-[#232730]">
            <dt className="text-[#5E626A] dark:text-[#9CA3AF]">Dimensions</dt>
            <dd className="text-right font-mono text-xs sm:text-sm tabular-nums text-[#141517] dark:text-[#F3F4F6]">
              {product.dimensions}
            </dd>
          </div>
          <div className="py-3 flex justify-between gap-4 md:border-b md:border-[#EFEFEA] md:dark:border-[#232730]">
            <dt className="text-[#5E626A] dark:text-[#9CA3AF]">Available finishes</dt>
            <dd className="text-right text-[#141517] dark:text-[#F3F4F6]">
              {product.variants.join(', ')}
            </dd>
          </div>
          <div className="py-3 flex justify-between gap-4 md:border-b md:border-[#EFEFEA] md:dark:border-[#232730]">
            <dt className="text-[#5E626A] dark:text-[#9CA3AF]">Edition SKU</dt>
            <dd className="text-right font-mono text-xs sm:text-sm text-[#141517] dark:text-[#F3F4F6]">
              {product.sku}
            </dd>
          </div>
          <div className="py-3 flex justify-between gap-4">
            <dt className="text-[#5E626A] dark:text-[#9CA3AF]">Fulfillment warehouse</dt>
            <dd className="text-right font-mono text-xs sm:text-sm text-[#141517] dark:text-[#F3F4F6]">
              {warehouseCode}
            </dd>
          </div>
          <div className="py-3 flex justify-between gap-4">
            <dt className="text-[#5E626A] dark:text-[#9CA3AF]">Live stock available</dt>
            <dd className={`text-right font-mono text-xs sm:text-sm font-semibold tabular-nums ${stockMeta.tone}`}>
              {stock} unit{stock === 1 ? '' : 's'}
            </dd>
          </div>
        </dl>
      </section>

      {/* Live Customer Reviews System */}
      <ProductReviews
        product={product}
        user={user}
        isAdmin={isAdmin}
        onSignIn={onSignIn}
        onNotify={onNotify}
        onLiveStatsChange={setLiveReviewStats}
      />

      {/* Similar products suggestion section */}
      {similarProducts.length > 0 && (
        <section className="mt-16 pt-12 border-t border-[#ECECE6] dark:border-[#232730]">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
            <div>
              <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#141517] dark:text-[#F3F4F6]">
                Similar products you may like
              </h2>
              <p className="mt-1 text-xs sm:text-sm text-[#5E626A] dark:text-[#9CA3AF]">
                Matched by department, material craft, and studio setup compatibility.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onGoShop(product.category)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#141517] dark:text-[#E5E7EB] hover:text-amber-700 dark:hover:text-amber-400 cursor-pointer"
            >
              <span>Shop all {product.category}</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          <div data-reveal-stagger className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {similarProducts.map(({ product: sim, reason }) => (
              <div key={sim.id} className="flex flex-col gap-2">
                <ShelfProductCard
                  product={sim}
                  currency={currency}
                  stock={inventoryCounts[sim.id] ?? sim.defaultStock}
                  lowStockThreshold={inventoryThresholds[sim.id] ?? sim.lowStockThreshold}
                  shippingCity={shippingCity}
                  isWishlisted={wishlistIds.includes(sim.id)}
                  onInspect={onInspectProduct}
                  onQuickAdd={(p) => onAddToCart(p, p.variants[0] ?? 'Standard', 1)}
                  onToggleWishlist={onToggleWishlist}
                />
                <p className="text-[11px] font-medium text-[#5E626A] dark:text-[#9CA3AF] px-1">
                  {reason}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Recently viewed distinct items */}
      {recentAlsoViewed.length > 0 && (
        <section className="mt-14 pt-10 border-t border-[#ECECE6] dark:border-[#232730]">
          <div className="flex items-center justify-between gap-4 mb-5">
            <h2 className="font-display text-lg font-bold text-[#141517] dark:text-[#F3F4F6]">
              Recently viewed
            </h2>
            <button
              type="button"
              onClick={() => onGoShop('All')}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#141517] dark:text-[#E5E7EB] hover:text-amber-700 dark:hover:text-amber-400 cursor-pointer"
            >
              <span>Explore shop</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
          <div data-reveal-stagger className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {recentAlsoViewed.map((item) => (
              <ShelfProductCard
                key={`recent-${item.id}`}
                product={item}
                currency={currency}
                stock={inventoryCounts[item.id] ?? item.defaultStock}
                lowStockThreshold={inventoryThresholds[item.id] ?? item.lowStockThreshold}
                shippingCity={shippingCity}
                isWishlisted={wishlistIds.includes(item.id)}
                onInspect={onInspectProduct}
                onQuickAdd={(p) => onAddToCart(p, p.variants[0] ?? 'Standard', 1)}
                onToggleWishlist={onToggleWishlist}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
