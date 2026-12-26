import { useEffect, useMemo, useState } from 'react';
import {
  ChevronRight,
  Heart,
  LayoutGrid,
  List,
  Search,
  SlidersHorizontal,
  Star,
  X,
} from 'lucide-react';
import {
  CATEGORIES,
  CURRENCY_RATES,
  formatMoney,
  getDiscountPercent,
  getStockMeta,
} from '../data/catalog';
import type { CurrencyCode, Product, ProductCategory } from '../types/store';
import { ProductArtwork } from './ProductArtwork';
import { ProductCard } from './ProductCard';

export type ShopSortOption =
  | 'featured'
  | 'price-asc'
  | 'price-desc'
  | 'rating'
  | 'reviews'
  | 'discount';

export type AvailabilityFilter = 'all' | 'in-stock' | 'low-stock' | 'deals';

export interface ShopFilterState {
  category: 'All' | ProductCategory;
  searchQuery: string;
  availability: AvailabilityFilter;
  sortBy: ShopSortOption;
  minPrice: number | null;
  maxPrice: number | null;
  minRating: number;
  warehouse: string;
  selectedTags: string[];
}

interface ShopPageProps {
  products: Product[];
  currency: CurrencyCode;
  inventoryCounts: Record<string, number>;
  inventoryThresholds: Record<string, number>;
  wishlistIds: string[];
  liveSyncState: 'connecting' | 'live' | 'catalog';
  filters: ShopFilterState;
  onUpdateFilters: (patch: Partial<ShopFilterState>) => void;
  onClearFilters: () => void;
  onGoHome: () => void;
  onInspectProduct: (product: Product) => void;
  onQuickAdd: (product: Product) => void;
  onToggleWishlist: (productId: string) => void;
}

const PRICE_PRESETS = [
  { label: 'Any price', min: null, max: null },
  { label: 'Under $100', min: null, max: 100 },
  { label: '$100 – $300', min: 100, max: 300 },
  { label: '$300+', min: 300, max: null },
];

export function ShopPage({
  products,
  currency,
  inventoryCounts,
  inventoryThresholds,
  wishlistIds,
  liveSyncState,
  filters,
  onUpdateFilters,
  onClearFilters,
  onGoHome,
  onInspectProduct,
  onQuickAdd,
  onToggleWishlist,
}: ShopPageProps) {
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const rate = CURRENCY_RATES[currency] ?? 1;

  useEffect(() => {
    if (!mobileFiltersOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileFiltersOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileFiltersOpen]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { All: products.length };
    for (const p of products) {
      counts[p.category] = (counts[p.category] ?? 0) + 1;
    }
    return counts;
  }, [products]);

  const warehouses = useMemo(() => {
    const set = new Set<string>();
    for (const p of products) {
      if (p.warehouseCode) set.add(p.warehouseCode);
    }
    return Array.from(set).sort();
  }, [products]);

  const popularTags = useMemo(() => {
    const freq = new Map<string, number>();
    for (const p of products) {
      for (const raw of p.tags) {
        const tag = raw.toLowerCase();
        freq.set(tag, (freq.get(tag) ?? 0) + 1);
      }
    }
    return Array.from(freq.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 12)
      .map(([tag]) => tag);
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = filters.searchQuery.trim().toLowerCase();
    const list = products.filter((product) => {
      const stock = inventoryCounts[product.id] ?? product.defaultStock;
      const threshold = inventoryThresholds[product.id] ?? product.lowStockThreshold;
      const isDeal = Boolean(product.compareAtCents && product.compareAtCents > product.priceCents);
      const displayPrice = (product.priceCents * rate) / 100;

      if (filters.category !== 'All' && product.category !== filters.category) return false;
      if (filters.availability === 'in-stock' && stock <= 0) return false;
      if (filters.availability === 'low-stock' && !(stock > 0 && stock <= threshold)) return false;
      if (filters.availability === 'deals' && !isDeal) return false;
      if (filters.minPrice !== null && displayPrice < filters.minPrice) return false;
      if (filters.maxPrice !== null && displayPrice > filters.maxPrice) return false;
      if (filters.minRating > 0 && product.rating < filters.minRating) return false;
      if (filters.warehouse !== 'ALL' && product.warehouseCode !== filters.warehouse) return false;
      if (
        filters.selectedTags.length > 0 &&
        !filters.selectedTags.every((t) => product.tags.some((pt) => pt.toLowerCase() === t))
      ) {
        return false;
      }

      if (!q) return true;
      return (
        product.name.toLowerCase().includes(q) ||
        product.sku.toLowerCase().includes(q) ||
        product.category.toLowerCase().includes(q) ||
        product.material.toLowerCase().includes(q) ||
        product.summary.toLowerCase().includes(q) ||
        product.tags.some((tag) => tag.toLowerCase().includes(q))
      );
    });

    return [...list].sort((a, b) => {
      if (filters.sortBy === 'price-asc') return a.priceCents - b.priceCents;
      if (filters.sortBy === 'price-desc') return b.priceCents - a.priceCents;
      if (filters.sortBy === 'rating') return b.rating - a.rating || b.reviewCount - a.reviewCount;
      if (filters.sortBy === 'reviews') return b.reviewCount - a.reviewCount;
      if (filters.sortBy === 'discount') {
        const da = getDiscountPercent(a.priceCents, a.compareAtCents) ?? 0;
        const db = getDiscountPercent(b.priceCents, b.compareAtCents) ?? 0;
        return db - da || b.rating - a.rating;
      }
      return Number(b.featured) - Number(a.featured) || b.rating - a.rating;
    });
  }, [products, filters, inventoryCounts, inventoryThresholds, rate]);

  const activeFilterChips = useMemo(() => {
    const chips: Array<{ key: string; label: string; onRemove: () => void }> = [];
    if (filters.category !== 'All') {
      chips.push({
        key: 'category',
        label: filters.category,
        onRemove: () => onUpdateFilters({ category: 'All' }),
      });
    }
    if (filters.searchQuery.trim()) {
      chips.push({
        key: 'search',
        label: `"${filters.searchQuery.trim()}"`,
        onRemove: () => onUpdateFilters({ searchQuery: '' }),
      });
    }
    if (filters.availability !== 'all') {
      const labelMap: Record<AvailabilityFilter, string> = {
        all: '',
        'in-stock': 'In stock',
        'low-stock': 'Low stock',
        deals: "Today's deals",
      };
      chips.push({
        key: 'availability',
        label: labelMap[filters.availability],
        onRemove: () => onUpdateFilters({ availability: 'all' }),
      });
    }
    if (filters.minPrice !== null || filters.maxPrice !== null) {
      const minStr = filters.minPrice !== null ? `${currency} ${filters.minPrice}` : '0';
      const maxStr = filters.maxPrice !== null ? `${currency} ${filters.maxPrice}` : '∞';
      chips.push({
        key: 'price',
        label: `${minStr} – ${maxStr}`,
        onRemove: () => onUpdateFilters({ minPrice: null, maxPrice: null }),
      });
    }
    if (filters.minRating > 0) {
      chips.push({
        key: 'rating',
        label: `${filters.minRating.toFixed(1)}+ stars`,
        onRemove: () => onUpdateFilters({ minRating: 0 }),
      });
    }
    if (filters.warehouse !== 'ALL') {
      chips.push({
        key: 'warehouse',
        label: `Hub ${filters.warehouse}`,
        onRemove: () => onUpdateFilters({ warehouse: 'ALL' }),
      });
    }
    for (const tag of filters.selectedTags) {
      chips.push({
        key: `tag-${tag}`,
        label: `#${tag}`,
        onRemove: () =>
          onUpdateFilters({
            selectedTags: filters.selectedTags.filter((t) => t !== tag),
          }),
      });
    }
    return chips;
  }, [filters, currency, onUpdateFilters]);

  const toggleTag = (tag: string) => {
    const exists = filters.selectedTags.includes(tag);
    onUpdateFilters({
      selectedTags: exists
        ? filters.selectedTags.filter((t) => t !== tag)
        : [...filters.selectedTags, tag],
    });
  };

  const pageTitle =
    filters.availability === 'deals' && filters.category === 'All'
      ? "Today's Deals"
      : filters.category === 'All'
        ? 'Shop All Editions'
        : filters.category;

  const filterSidebarContent = (
    <div className="space-y-6">
      {/* Keyword search */}
      <div>
        <label
          htmlFor="shop-filter-search"
          className="block text-xs font-semibold uppercase tracking-wider text-[#5E626A] dark:text-[#9CA3AF] mb-2"
        >
          Search catalog
        </label>
        <div className="relative">
          <Search
            className="w-3.5 h-3.5 text-[#7A7F87] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            id="shop-filter-search"
            type="search"
            value={filters.searchQuery}
            onChange={(e) => onUpdateFilters({ searchQuery: e.target.value })}
            placeholder="Name, SKU, material..."
            className="w-full h-9 pl-8 pr-3 rounded-lg border border-[#DCDCD6] dark:border-[#2B303B] bg-[#F7F7F4] dark:bg-[#191C23] text-xs text-[#141517] dark:text-[#F3F4F6] focus:outline-none focus:ring-2 focus:ring-amber-500/40"
          />
        </div>
      </div>

      {/* Departments */}
      <div className="pt-5 border-t border-[#ECECE6] dark:border-[#232730]">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-[#5E626A] dark:text-[#9CA3AF] mb-2.5">
          Department
        </h3>
        <div className="space-y-1">
          {CATEGORIES.map((category) => {
            const active = filters.category === category;
            return (
              <button
                key={category}
                type="button"
                onClick={() => onUpdateFilters({ category })}
                className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#141517] text-white dark:bg-amber-500 dark:text-[#111317] font-semibold'
                    : 'text-[#3F434A] dark:text-[#C7CBD3] hover:bg-[#F5F5F1] dark:hover:bg-[#1D212A]'
                }`}
              >
                <span>{category === 'All' ? 'All departments' : category}</span>
                <span className="font-mono text-[11px] tabular-nums opacity-75">
                  {categoryCounts[category] ?? 0}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Availability */}
      <div className="pt-5 border-t border-[#ECECE6] dark:border-[#232730]">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-[#5E626A] dark:text-[#9CA3AF] mb-2.5">
          Availability &amp; Offers
        </h3>
        <div className="space-y-1.5">
          {(
            [
              { id: 'all', label: 'All editions' },
              { id: 'in-stock', label: 'In stock & ready to ship' },
              { id: 'low-stock', label: 'Limited run (low stock)' },
              { id: 'deals', label: 'On sale / Deals' },
            ] as Array<{ id: AvailabilityFilter; label: string }>
          ).map((option) => (
            <label
              key={option.id}
              className="flex items-center gap-2.5 text-xs text-[#3F434A] dark:text-[#C7CBD3] cursor-pointer py-1"
            >
              <input
                type="radio"
                name="shop-availability"
                checked={filters.availability === option.id}
                onChange={() => onUpdateFilters({ availability: option.id })}
                className="accent-amber-600 w-3.5 h-3.5"
              />
              <span>{option.label}</span>
            </label>
          ))}
        </div>
      </div>

      {/* Price range */}
      <div className="pt-5 border-t border-[#ECECE6] dark:border-[#232730]">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-[#5E626A] dark:text-[#9CA3AF] mb-2.5">
          Price ({currency})
        </h3>
        <div className="grid grid-cols-2 gap-2 mb-2.5">
          <input
            type="number"
            min="0"
            placeholder="Min"
            aria-label="Minimum price"
            value={filters.minPrice ?? ''}
            onChange={(e) =>
              onUpdateFilters({
                minPrice: e.target.value === '' ? null : Math.max(0, Number(e.target.value)),
              })
            }
            className="h-9 px-2.5 rounded-lg border border-[#DCDCD6] dark:border-[#2B303B] bg-[#F7F7F4] dark:bg-[#191C23] font-mono text-xs tabular-nums text-[#141517] dark:text-[#F3F4F6]"
          />
          <input
            type="number"
            min="0"
            placeholder="Max"
            aria-label="Maximum price"
            value={filters.maxPrice ?? ''}
            onChange={(e) =>
              onUpdateFilters({
                maxPrice: e.target.value === '' ? null : Math.max(0, Number(e.target.value)),
              })
            }
            className="h-9 px-2.5 rounded-lg border border-[#DCDCD6] dark:border-[#2B303B] bg-[#F7F7F4] dark:bg-[#191C23] font-mono text-xs tabular-nums text-[#141517] dark:text-[#F3F4F6]"
          />
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {PRICE_PRESETS.map((preset) => {
            const active = filters.minPrice === preset.min && filters.maxPrice === preset.max;
            return (
              <button
                key={preset.label}
                type="button"
                onClick={() => onUpdateFilters({ minPrice: preset.min, maxPrice: preset.max })}
                className={`h-8 px-2 rounded-md border text-[11px] font-medium transition-colors cursor-pointer ${
                  active
                    ? 'border-amber-600 bg-amber-50 text-[#141517] dark:border-amber-400 dark:bg-amber-500/15 dark:text-amber-200'
                    : 'border-[#DCDCD6] dark:border-[#2B303B] text-[#52565E] dark:text-[#A1A7B3] hover:border-amber-500'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Minimum rating */}
      <div className="pt-5 border-t border-[#ECECE6] dark:border-[#232730]">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-[#5E626A] dark:text-[#9CA3AF] mb-2.5">
          Customer Rating
        </h3>
        <div className="space-y-1">
          {[0, 4.8, 4.5, 4.0].map((val) => {
            const active = filters.minRating === val;
            return (
              <button
                key={val}
                type="button"
                onClick={() => onUpdateFilters({ minRating: val })}
                className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs transition-colors cursor-pointer ${
                  active
                    ? 'bg-amber-50 text-[#141517] dark:bg-amber-500/15 dark:text-amber-200 font-semibold'
                    : 'text-[#3F434A] dark:text-[#C7CBD3] hover:bg-[#F5F5F1] dark:hover:bg-[#1D212A]'
                }`}
              >
                {val === 0 ? (
                  <span>All ratings</span>
                ) : (
                  <>
                    <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" aria-hidden="true" />
                    <span className="tabular-nums">{val.toFixed(1)} &amp; up</span>
                  </>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Warehouse hub */}
      {warehouses.length > 1 && (
        <div className="pt-5 border-t border-[#ECECE6] dark:border-[#232730]">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#5E626A] dark:text-[#9CA3AF] mb-2.5">
            Fulfillment Hub
          </h3>
          <select
            aria-label="Filter by fulfillment hub"
            value={filters.warehouse}
            onChange={(e) => onUpdateFilters({ warehouse: e.target.value })}
            className="w-full h-9 px-2.5 rounded-lg border border-[#DCDCD6] dark:border-[#2B303B] bg-[#F7F7F4] dark:bg-[#191C23] font-mono text-xs text-[#141517] dark:text-[#F3F4F6] cursor-pointer"
          >
            <option value="ALL">All global hubs</option>
            {warehouses.map((hub) => (
              <option key={hub} value={hub}>
                {hub}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Material / Feature tags */}
      {popularTags.length > 0 && (
        <div className="pt-5 border-t border-[#ECECE6] dark:border-[#232730]">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#5E626A] dark:text-[#9CA3AF] mb-2.5">
            Attributes &amp; Materials
          </h3>
          <div className="flex flex-wrap gap-1.5">
            {popularTags.map((tag) => {
              const active = filters.selectedTags.includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => toggleTag(tag)}
                  className={`px-2.5 py-1 rounded-md border text-[11px] font-medium capitalize transition-colors cursor-pointer ${
                    active
                      ? 'border-[#141517] bg-[#141517] text-white dark:border-amber-400 dark:bg-amber-500 dark:text-[#111317]'
                      : 'border-[#DCDCD6] dark:border-[#2B303B] text-[#52565E] dark:text-[#A1A7B3] hover:border-amber-500'
                  }`}
                >
                  {tag}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {activeFilterChips.length > 0 && (
        <button
          type="button"
          onClick={onClearFilters}
          className="w-full h-9 rounded-lg border border-[#DCDCD6] dark:border-[#2B303B] text-xs font-semibold text-[#141517] dark:text-[#F3F4F6] hover:border-amber-500 cursor-pointer"
        >
          Reset all filters
        </button>
      )}
    </div>
  );

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-8 sm:py-10">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-[#5E626A] dark:text-[#9CA3AF] mb-4">
        <button
          type="button"
          onClick={onGoHome}
          className="hover:text-[#141517] dark:hover:text-[#F3F4F6] cursor-pointer"
        >
          Home
        </button>
        <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
        <span className="text-[#141517] dark:text-[#F3F4F6] font-medium">Shop</span>
        {filters.category !== 'All' && (
          <>
            <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="text-[#141517] dark:text-[#F3F4F6] font-medium">
              {filters.category}
            </span>
          </>
        )}
      </nav>

      {/* Page heading + toolbar */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#E5E5E0] dark:border-[#242831]">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-[#141517] dark:text-[#F3F4F6]">
            {pageTitle}
          </h1>
          <p className="mt-1.5 text-xs sm:text-sm text-[#5E626A] dark:text-[#9CA3AF] tabular-nums">
            Showing {filteredProducts.length} of {products.length} editions
            {liveSyncState === 'live' ? ' · Real-time warehouse stock synced' : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Mobile filter button */}
          <button
            type="button"
            onClick={() => setMobileFiltersOpen(true)}
            className="lg:hidden inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-[#DCDCD6] dark:border-[#2B303B] bg-white dark:bg-[#16181D] text-xs font-semibold text-[#141517] dark:text-[#F3F4F6] cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Filters</span>
            {activeFilterChips.length > 0 && (
              <span className="font-mono text-amber-700 dark:text-amber-400">
                ({activeFilterChips.length})
              </span>
            )}
          </button>

          {/* Sort dropdown */}
          <select
            aria-label="Sort products"
            value={filters.sortBy}
            onChange={(e) => onUpdateFilters({ sortBy: e.target.value as ShopSortOption })}
            className="h-9 px-3 rounded-lg border border-[#DCDCD6] dark:border-[#2B303B] bg-white dark:bg-[#16181D] text-xs font-medium text-[#141517] dark:text-[#F3F4F6] cursor-pointer"
          >
            <option value="featured">Sort: Featured</option>
            <option value="price-asc">Price: Low to high</option>
            <option value="price-desc">Price: High to low</option>
            <option value="rating">Highest rated</option>
            <option value="reviews">Most reviewed</option>
            <option value="discount">Biggest savings</option>
          </select>

          {/* View mode toggle */}
          <div className="inline-flex items-center rounded-lg border border-[#DCDCD6] dark:border-[#2B303B] bg-white dark:bg-[#16181D] p-0.5">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-label="Grid view"
              aria-pressed={viewMode === 'grid'}
              className={`w-8 h-8 rounded-md flex items-center justify-center cursor-pointer ${
                viewMode === 'grid'
                  ? 'bg-[#141517] text-white dark:bg-amber-500 dark:text-[#111317]'
                  : 'text-[#5E626A] dark:text-[#9CA3AF]'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              aria-label="List view"
              aria-pressed={viewMode === 'list'}
              className={`w-8 h-8 rounded-md flex items-center justify-center cursor-pointer ${
                viewMode === 'list'
                  ? 'bg-[#141517] text-white dark:bg-amber-500 dark:text-[#111317]'
                  : 'text-[#5E626A] dark:text-[#9CA3AF]'
              }`}
            >
              <List className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Desktop filter sidebar */}
        <aside className="hidden lg:block lg:col-span-3">
          <div className="sticky top-28 bg-white dark:bg-[#14161B] border border-[#E5E5E0] dark:border-[#242831] rounded-xl p-5">
            {filterSidebarContent}
          </div>
        </aside>

        {/* Results column */}
        <div className="lg:col-span-9 min-w-0">
          {/* Active filters bar */}
          {activeFilterChips.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 mb-5 pb-4 border-b border-[#EFEFEA] dark:border-[#232730]">
              <span className="text-[11px] font-medium text-[#5E626A] dark:text-[#9CA3AF] mr-1">
                Active filters:
              </span>
              {activeFilterChips.map((chip) => (
                <button
                  key={chip.key}
                  type="button"
                  onClick={chip.onRemove}
                  className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md bg-[#F4F4F0] dark:bg-[#1C2029] text-[11px] font-medium text-[#141517] dark:text-[#F3F4F6] hover:bg-[#EAEAE4] dark:hover:bg-[#262B37] cursor-pointer"
                >
                  <span>{chip.label}</span>
                  <X className="w-3 h-3 text-[#7A7F87]" aria-hidden="true" />
                </button>
              ))}
              <button
                type="button"
                onClick={onClearFilters}
                className="ml-auto text-xs font-semibold text-amber-700 dark:text-amber-400 hover:underline cursor-pointer"
              >
                Clear all
              </button>
            </div>
          )}

          {filteredProducts.length === 0 ? (
            <div className="py-20 px-6 text-center bg-[#FAFAF8] dark:bg-[#14161B] border border-[#E5E5E0] dark:border-[#242831] rounded-xl">
              <p className="font-display text-lg font-bold text-[#141517] dark:text-[#F3F4F6]">
                No editions match your filters
              </p>
              <p className="mt-2 text-sm text-[#5E626A] dark:text-[#9CA3AF] max-w-md mx-auto">
                Try adjusting your price range, clearing selected attributes, or browsing all departments.
              </p>
              <button
                type="button"
                onClick={onClearFilters}
                className="mt-5 h-10 px-5 rounded-lg bg-[#141517] text-white dark:bg-amber-500 dark:text-[#111317] text-xs font-semibold cursor-pointer"
              >
                Reset all filters
              </button>
            </div>
          ) : viewMode === 'grid' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
              {filteredProducts.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  currency={currency}
                  stock={inventoryCounts[product.id] ?? product.defaultStock}
                  lowStockThreshold={inventoryThresholds[product.id] ?? product.lowStockThreshold}
                  isWishlisted={wishlistIds.includes(product.id)}
                  onInspect={onInspectProduct}
                  onQuickAdd={onQuickAdd}
                  onToggleWishlist={onToggleWishlist}
                />
              ))}
            </div>
          ) : (
            <div className="space-y-4">
              {filteredProducts.map((product) => {
                const stock = inventoryCounts[product.id] ?? product.defaultStock;
                const threshold = inventoryThresholds[product.id] ?? product.lowStockThreshold;
                const stockMeta = getStockMeta(stock, threshold);
                const discount = getDiscountPercent(product.priceCents, product.compareAtCents);
                const isWishlisted = wishlistIds.includes(product.id);
                const outOfStock = stock <= 0;

                return (
                  <article
                    key={product.id}
                    className="flex flex-col sm:flex-row bg-white dark:bg-[#16181D] border border-[#E5E5E0] dark:border-[#262A33] rounded-xl overflow-hidden hover:border-amber-500/60 transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => onInspectProduct(product)}
                      className="sm:w-56 aspect-[4/3] sm:aspect-auto shrink-0 bg-[#ECECE7] dark:bg-[#1C1F26] relative overflow-hidden cursor-pointer"
                    >
                      <ProductArtwork product={product} />
                      {discount && (
                        <span className="absolute top-3 left-3 px-2 py-0.5 rounded bg-amber-500 text-[11px] font-bold text-[#111317] tabular-nums">
                          -{discount}%
                        </span>
                      )}
                    </button>

                    <div className="flex-1 p-5 flex flex-col justify-between gap-4">
                      <div>
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-[11px] font-medium text-[#5E626A] dark:text-[#9CA3AF]">
                              {product.category}
                              <span aria-hidden="true"> · </span>
                              <span className="font-mono">{product.sku}</span>
                            </p>
                            <button
                              type="button"
                              onClick={() => onInspectProduct(product)}
                              className="mt-1 text-left font-display text-lg font-bold text-[#141517] dark:text-[#F3F4F6] hover:text-amber-700 dark:hover:text-amber-400 cursor-pointer"
                            >
                              {product.name}
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={() => onToggleWishlist(product.id)}
                            aria-label={isWishlisted ? 'Remove from saved items' : 'Save item'}
                            className="w-9 h-9 rounded-lg border border-[#DCDCD6] dark:border-[#2B303B] flex items-center justify-center text-[#5E626A] hover:text-amber-600 dark:hover:text-amber-400 shrink-0 cursor-pointer"
                          >
                            <Heart className="w-4 h-4" fill={isWishlisted ? 'currentColor' : 'none'} />
                          </button>
                        </div>

                        <p className="mt-2 text-xs leading-relaxed text-[#52565E] dark:text-[#A1A7B3] line-clamp-2">
                          {product.summary}
                        </p>

                        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
                          <span className="inline-flex items-center gap-1 font-medium text-[#141517] dark:text-[#F3F4F6] tabular-nums">
                            <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" aria-hidden="true" />
                            {product.rating.toFixed(1)}
                            <span className="text-[#7A7F87] font-normal">
                              ({product.reviewCount})
                            </span>
                          </span>
                          <span className={`font-semibold tabular-nums ${stockMeta.tone}`}>
                            {stockMeta.shortLabel}
                          </span>
                          <span className="text-[#7A7F87] dark:text-[#6B7280]">
                            {product.material}
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#EFEFEA] dark:border-[#232730]">
                        <div className="flex items-baseline gap-2.5">
                          <span className="font-mono text-lg font-bold tabular-nums text-[#141517] dark:text-[#F3F4F6]">
                            {formatMoney(product.priceCents, currency)}
                          </span>
                          {product.compareAtCents && (
                            <span className="font-mono text-xs line-through tabular-nums text-[#7A7F87]">
                              {formatMoney(product.compareAtCents, currency)}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onInspectProduct(product)}
                            className="h-9 px-3.5 rounded-lg border border-[#DCDCD6] dark:border-[#2B303B] text-xs font-semibold text-[#141517] dark:text-[#F3F4F6] hover:border-amber-500 cursor-pointer"
                          >
                            View details
                          </button>
                          <button
                            type="button"
                            disabled={outOfStock}
                            onClick={() => onQuickAdd(product)}
                            className="h-9 px-4 rounded-lg bg-[#141517] text-white dark:bg-[#F3F4F6] dark:text-[#111317] text-xs font-semibold hover:opacity-90 disabled:opacity-40 cursor-pointer"
                          >
                            {outOfStock ? 'Sold out' : 'Add to bag'}
                          </button>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Mobile slide-over filter drawer */}
      {mobileFiltersOpen && (
        <div
          className="fixed inset-0 z-[65] lg:hidden bg-black/50 backdrop-blur-xs flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="Filter catalog"
          onClick={() => setMobileFiltersOpen(false)}
        >
          <div
            className="w-full max-w-xs h-full bg-white dark:bg-[#14161B] border-l border-[#E5E5E0] dark:border-[#242831] flex flex-col shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-[#E5E5E0] dark:border-[#242831] flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-[#141517] dark:text-[#F3F4F6]">
                Filters
              </h2>
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                aria-label="Close filters"
                className="w-9 h-9 rounded-lg flex items-center justify-center text-[#5E626A] hover:bg-[#F5F5F1] dark:hover:bg-[#1D212A] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5">{filterSidebarContent}</div>
            <div className="p-4 border-t border-[#E5E5E0] dark:border-[#242831]">
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                className="w-full h-10 rounded-lg bg-[#141517] text-white dark:bg-amber-500 dark:text-[#111317] text-xs font-semibold cursor-pointer tabular-nums"
              >
                Show {filteredProducts.length} edition{filteredProducts.length === 1 ? '' : 's'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
