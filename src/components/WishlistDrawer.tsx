import { useEffect } from 'react';
import { Trash2, X } from 'lucide-react';
import { formatMoney, getStockMeta } from '../data/catalog';
import type { Product } from '../types/store';
import { ProductArtwork } from './ProductArtwork';

interface WishlistDrawerProps {
  open: boolean;
  products: Product[];
  wishlistIds: string[];
  inventoryCounts: Record<string, number>;
  inventoryThresholds: Record<string, number>;
  onClose: () => void;
  onInspect: (product: Product) => void;
  onAddToCart: (product: Product) => void;
  onRemove: (productId: string) => void;
}

export function WishlistDrawer({
  open,
  products,
  wishlistIds,
  inventoryCounts,
  inventoryThresholds,
  onClose,
  onInspect,
  onAddToCart,
  onRemove,
}: WishlistDrawerProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const savedProducts = wishlistIds
    .map((id) => products.find((p) => p.id === id))
    .filter((p): p is Product => Boolean(p));

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Saved items wishlist"
      onClick={onClose}
    >
      <aside
        className="w-full max-w-md h-full bg-white dark:bg-[#16181D] border-l border-[#E5E5E0] dark:border-[#262A33] flex flex-col shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-[#E5E5E0] dark:border-[#262A33] flex items-center justify-between">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#141517] dark:text-[#F3F4F6]">
              Saved items
            </h2>
            <p className="text-xs text-[#5E626A] dark:text-[#9CA3AF] tabular-nums">
              {savedProducts.length} {savedProducts.length === 1 ? 'edition' : 'editions'} in your wishlist
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close saved items"
            className="w-9 h-9 rounded-lg flex items-center justify-center text-[#5E626A] dark:text-[#9CA3AF] hover:bg-[#F6F6F3] dark:hover:bg-[#232730] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          {savedProducts.length === 0 ? (
            <div className="py-16 text-center">
              <p className="font-display text-base font-semibold text-[#141517] dark:text-[#F3F4F6]">
                No saved items yet
              </p>
              <p className="mt-2 text-sm text-[#5E626A] dark:text-[#9CA3AF]">
                Tap the heart icon on any product to bookmark it here and improve your recommendations.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-[#EFEFEA] dark:divide-[#232730]">
              {savedProducts.map((product) => {
                const stock = inventoryCounts[product.id] ?? product.defaultStock;
                const threshold = inventoryThresholds[product.id] ?? product.lowStockThreshold;
                const meta = getStockMeta(stock, threshold);
                const outOfStock = stock <= 0;

                return (
                  <li key={product.id} className="py-4 first:pt-0 flex gap-3.5">
                    <button
                      type="button"
                      onClick={() => {
                        onInspect(product);
                        onClose();
                      }}
                      aria-label={`Inspect ${product.name}`}
                      className="w-20 h-16 rounded-lg overflow-hidden bg-[#ECECE7] dark:bg-[#1C1F26] shrink-0 cursor-pointer"
                    >
                      <ProductArtwork product={product} />
                    </button>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            onInspect(product);
                            onClose();
                          }}
                          className="text-left text-sm font-semibold text-[#141517] dark:text-[#F3F4F6] hover:text-amber-700 dark:hover:text-amber-400 truncate cursor-pointer"
                        >
                          {product.name}
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemove(product.id)}
                          aria-label={`Remove ${product.name} from wishlist`}
                          className="p-1 text-[#7A7F87] hover:text-rose-600 dark:hover:text-rose-400 shrink-0 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <p className="text-xs text-[#5E626A] dark:text-[#9CA3AF]">
                        {product.category}
                        <span aria-hidden="true"> · </span>
                        <span className={meta.tone}>{meta.shortLabel}</span>
                      </p>
                      <div className="mt-2.5 flex items-center justify-between gap-2">
                        <span className="font-mono text-sm font-semibold tabular-nums text-[#141517] dark:text-[#F3F4F6]">
                          {formatMoney(product.priceCents)}
                        </span>
                        <button
                          type="button"
                          disabled={outOfStock}
                          onClick={() => {
                            onAddToCart(product);
                            onClose();
                          }}
                          className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                            outOfStock
                              ? 'bg-[#ECECE7] text-[#7A7F87] dark:bg-[#232730] dark:text-[#6B7280] cursor-not-allowed'
                              : 'bg-[#141517] text-white hover:bg-amber-600 dark:bg-[#F3F4F6] dark:text-[#111317] dark:hover:bg-amber-400'
                          }`}
                        >
                          {outOfStock ? 'Sold out' : 'Add to bag'}
                        </button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </aside>
    </div>
  );
}
