import { Heart, Star } from 'lucide-react';
import { formatMoney, getStockMeta } from '../data/catalog';
import type { CurrencyCode, Product } from '../types/store';
import { ProductArtwork } from './ProductArtwork';

interface ShelfProductCardProps {
  product: Product;
  currency: CurrencyCode;
  stock: number;
  lowStockThreshold: number;
  shippingCity: string;
  isWishlisted: boolean;
  onInspect: (product: Product) => void;
  onQuickAdd: (product: Product) => void;
  onToggleWishlist: (productId: string) => void;
}

export function ShelfProductCard({
  product,
  currency,
  stock,
  lowStockThreshold,
  shippingCity,
  isWishlisted,
  onInspect,
  onQuickAdd,
  onToggleWishlist,
}: ShelfProductCardProps) {
  const stockMeta = getStockMeta(stock, lowStockThreshold);
  const outOfStock = stock <= 0;
  const savingsCents =
    product.compareAtCents && product.compareAtCents > product.priceCents
      ? product.compareAtCents - product.priceCents
      : 0;

  return (
    <article className="group flex flex-col h-full bg-white dark:bg-[#16181D] border border-[#EBEBE5] dark:border-[#242831] rounded-lg overflow-hidden hover:border-[#CFCFC7] dark:hover:border-[#373D4A] transition-colors">
      <div className="relative aspect-[4/3] bg-[#F5F5F2] dark:bg-[#1C1F26] overflow-hidden">
        <button
          type="button"
          onClick={() => onInspect(product)}
          aria-label={`Inspect ${product.name}`}
          className="block w-full h-full cursor-pointer"
        >
          <ProductArtwork
            product={product}
            className="transition-transform duration-300 group-hover:scale-[1.03]"
          />
        </button>

        {product.bestSeller && (
          <span className="absolute top-2.5 left-2.5 px-1.5 py-0.5 rounded-sm bg-amber-400 text-[#141517] text-[10px] font-bold tracking-wide">
            Best Seller
          </span>
        )}

        <button
          type="button"
          onClick={() => onToggleWishlist(product.id)}
          aria-label={isWishlisted ? `Remove ${product.name} from wishlist` : `Save ${product.name}`}
          className="absolute top-2 right-2 w-7 h-7 rounded-md flex items-center justify-center bg-white/90 dark:bg-[#16181D]/90 text-[#5E626A] dark:text-[#9CA3AF] hover:text-amber-600 dark:hover:text-amber-400 cursor-pointer"
        >
          <Heart className="w-3.5 h-3.5" fill={isWishlisted ? 'currentColor' : 'none'} aria-hidden="true" />
        </button>
      </div>

      <div className="flex flex-col flex-1 p-3.5">
        <p className="text-[10px] text-[#7A7F87] dark:text-[#8E95A2]">
          Ships to {shippingCity}
        </p>

        <button
          type="button"
          onClick={() => onInspect(product)}
          className="mt-1 text-left cursor-pointer"
        >
          <h3 className="text-xs font-semibold text-[#141517] dark:text-[#F3F4F6] group-hover:text-amber-700 dark:group-hover:text-amber-400 line-clamp-2 leading-snug">
            {product.name}
          </h3>
        </button>

        <div className="mt-1.5 flex items-center gap-1 text-[10px]">
          <span className="inline-flex items-center text-amber-500">
            {Array.from({ length: 5 }).map((_, idx) => (
              <Star key={idx} className="w-2.5 h-2.5 fill-amber-500" aria-hidden="true" />
            ))}
          </span>
          <span className="text-[#7A7F87] dark:text-[#8E95A2] tabular-nums">
            {product.reviewCount.toLocaleString()}
          </span>
        </div>

        <div className="mt-auto pt-3 space-y-1.5">
          <div className="flex items-baseline gap-1.5 flex-wrap">
            <span className="font-mono text-sm font-bold tabular-nums text-[#141517] dark:text-[#F3F4F6]">
              {formatMoney(product.priceCents, currency)}
            </span>
            {savingsCents > 0 && (
              <span className="text-[10px] text-[#7A7F87] dark:text-[#8E95A2] tabular-nums">
                Save {formatMoney(savingsCents, currency)}
              </span>
            )}
          </div>

          <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-[#F0F0EB] dark:border-[#232730]">
            <span className={`text-[10px] font-semibold tabular-nums ${stockMeta.tone}`}>
              {stockMeta.shortLabel}
            </span>
            <button
              type="button"
              disabled={outOfStock}
              onClick={() => onQuickAdd(product)}
              className="text-[10px] font-semibold text-[#141517] dark:text-amber-400 hover:underline disabled:opacity-40 disabled:no-underline cursor-pointer disabled:cursor-not-allowed"
            >
              {outOfStock ? 'Sold out' : '+ Add'}
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
