import { Heart, Star } from 'lucide-react';
import { formatMoney, getStockMeta } from '../data/catalog';
import type { CurrencyCode, Product } from '../types/store';
import { ProductArtwork } from './ProductArtwork';

interface ProductCardProps {
  product: Product;
  currency?: CurrencyCode;
  stock: number;
  lowStockThreshold: number;
  isWishlisted: boolean;
  reason?: string;
  onInspect: (product: Product) => void;
  onQuickAdd: (product: Product) => void;
  onToggleWishlist: (productId: string) => void;
}

export function ProductCard({
  product,
  currency = 'USD',
  stock,
  lowStockThreshold,
  isWishlisted,
  reason,
  onInspect,
  onQuickAdd,
  onToggleWishlist,
}: ProductCardProps) {
  const stockMeta = getStockMeta(stock, lowStockThreshold);
  const outOfStock = stock <= 0;

  return (
    <article className="group flex flex-col h-full bg-white dark:bg-[#16181D] border border-[#E5E5E0] dark:border-[#262A33] rounded-xl overflow-hidden transition-transform duration-200 ease-out hover:-translate-y-0.5 hover:border-[#CFCFC8] dark:hover:border-[#373D4A]">
      <div className="relative aspect-[4/3] bg-[#ECECE7] dark:bg-[#1C1F26] overflow-hidden">
        <button
          type="button"
          onClick={() => onInspect(product)}
          aria-label={`Inspect ${product.name}`}
          className="block w-full h-full cursor-pointer focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-amber-500"
        >
          <ProductArtwork
            product={product}
            className="transition-transform duration-300 ease-out group-hover:scale-[1.03]"
          />
        </button>

        <button
          type="button"
          onClick={() => onToggleWishlist(product.id)}
          aria-label={isWishlisted ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`}
          className="absolute top-3 right-3 w-9 h-9 rounded-lg flex items-center justify-center bg-white/90 dark:bg-[#16181D]/90 border border-[#E5E5E0] dark:border-[#2D323E] text-[#5E626A] dark:text-[#9CA3AF] hover:text-amber-600 dark:hover:text-amber-400 transition-colors cursor-pointer"
        >
          <Heart
            className="w-4 h-4"
            fill={isWishlisted ? 'currentColor' : 'none'}
            aria-hidden="true"
          />
        </button>
      </div>

      <div className="flex flex-col flex-1 p-5">
        <div className="flex items-center justify-between gap-2 text-xs text-[#5E626A] dark:text-[#9CA3AF]">
          <span className="truncate">
            {product.category}
            <span aria-hidden="true"> · </span>
            <span className="font-mono">{product.sku}</span>
          </span>
          <span className="inline-flex items-center gap-1 shrink-0 tabular-nums text-[#141517] dark:text-[#E5E7EB]">
            <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" aria-hidden="true" />
            {product.rating.toFixed(1)}
          </span>
        </div>

        <button
          type="button"
          onClick={() => onInspect(product)}
          className="mt-2 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-500 rounded-sm"
        >
          <h3 className="font-display text-base font-semibold text-[#141517] dark:text-[#F3F4F6] group-hover:text-amber-700 dark:group-hover:text-amber-400 transition-colors leading-snug">
            {product.name}
          </h3>
        </button>

        <p className="mt-1.5 text-sm text-[#5E626A] dark:text-[#9CA3AF] line-clamp-2 leading-relaxed">
          {reason ? reason : product.material}
        </p>

        <div className="mt-auto pt-4 flex items-center justify-between gap-3 border-t border-[#EFEFEA] dark:border-[#232730]">
          <div>
            <div className="flex items-baseline gap-2">
              <span className="font-mono text-base font-semibold tabular-nums text-[#141517] dark:text-[#F3F4F6]">
                {formatMoney(product.priceCents, currency)}
              </span>
              {product.compareAtCents && (
                <span className="font-mono text-xs line-through tabular-nums text-[#7A7F87] dark:text-[#6B7280]">
                  {formatMoney(product.compareAtCents, currency)}
                </span>
              )}
            </div>
            <p className={`mt-0.5 text-xs font-medium tabular-nums ${stockMeta.tone}`}>
              {stockMeta.shortLabel}
            </p>
          </div>

          <button
            type="button"
            disabled={outOfStock}
            onClick={() => onQuickAdd(product)}
            className={`px-3.5 py-2 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              outOfStock
                ? 'bg-[#ECECE7] text-[#7A7F87] dark:bg-[#232730] dark:text-[#6B7280] cursor-not-allowed'
                : 'bg-[#141517] text-white hover:bg-amber-600 dark:bg-[#F3F4F6] dark:text-[#111317] dark:hover:bg-amber-400'
            }`}
          >
            {outOfStock ? 'Sold out' : 'Add to bag'}
          </button>
        </div>
      </div>
    </article>
  );
}
