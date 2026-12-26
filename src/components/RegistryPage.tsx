import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  ChevronRight,
  Copy,
  Gift,
  HeartHandshake,
  PackageCheck,
  RefreshCw,
  ShoppingBag,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { formatMoney, getStockMeta } from '../data/catalog';
import { GIFT_CARD_DESIGNS } from '../data/giftCards';
import type { CurrencyCode, Product } from '../types/store';
import { GiftCardArtwork } from './GiftCardsPage';
import { ProductArtwork } from './ProductArtwork';
import { ShelfProductCard } from './ShelfProductCard';
import type { ToastVariant } from './ToastContainer';

type RegistryOccasionKey = 'all' | 'housewarming' | 'workspace' | 'wedding' | 'under-150';

interface RegistryPageProps {
  products: Product[];
  currency: CurrencyCode;
  inventoryCounts: Record<string, number>;
  inventoryThresholds: Record<string, number>;
  shippingCity: string;
  wishlistIds: string[];
  onGoHome: () => void;
  onGoShop: () => void;
  onGoGiftCards: () => void;
  onInspectProduct: (product: Product) => void;
  onAddToCart: (product: Product) => void;
  onToggleWishlist: (productId: string) => void;
  onNotify: (message: string, variant?: ToastVariant) => void;
}

const STORAGE_REGISTRY_IDS_KEY = 'pompeii-registry-v1';

const OCCASION_COLLECTIONS: Array<{
  key: RegistryOccasionKey;
  title: string;
  subtitle: string;
}> = [
  { key: 'all', title: 'All Curated Gifts', subtitle: 'Full live catalog' },
  { key: 'housewarming', title: 'Housewarming', subtitle: 'Lighting & Kitchen' },
  { key: 'workspace', title: 'Studio & Desk', subtitle: 'Workspace & Audio' },
  { key: 'wedding', title: 'Milestones', subtitle: 'Featured heirloom picks' },
  { key: 'under-150', title: 'Under $150', subtitle: 'Thoughtful essentials' },
];

function loadRegistryIds(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_REGISTRY_IDS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string') : [];
  } catch {
    return [];
  }
}

export function RegistryPage({
  products,
  currency,
  inventoryCounts,
  inventoryThresholds,
  shippingCity,
  wishlistIds,
  onGoHome,
  onGoShop,
  onGoGiftCards,
  onInspectProduct,
  onAddToCart,
  onToggleWishlist,
  onNotify,
}: RegistryPageProps) {
  const [occasion, setOccasion] = useState<RegistryOccasionKey>('all');
  const [registryIds, setRegistryIds] = useState<string[]>(() => loadRegistryIds());
  const [registryTitle, setRegistryTitle] = useState('My Pompeii Registry');

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_REGISTRY_IDS_KEY, JSON.stringify(registryIds.slice(0, 30)));
    } catch {
      // Ignore storage errors
    }
  }, [registryIds]);

  const curatedProducts = useMemo(() => {
    return products.filter((p) => {
      if (occasion === 'housewarming') return p.category === 'Lighting' || p.category === 'Kitchen';
      if (occasion === 'workspace') return p.category === 'Workspace' || p.category === 'Audio';
      if (occasion === 'wedding') return p.featured || p.priceCents >= 20000;
      if (occasion === 'under-150') return p.priceCents <= 15000;
      return true;
    });
  }, [products, occasion]);

  const savedRegistryProducts = useMemo(() => {
    const map = new Map(products.map((p) => [p.id, p]));
    return registryIds
      .map((id) => map.get(id))
      .filter((p): p is Product => Boolean(p));
  }, [products, registryIds]);

  const featuredGiftCards = useMemo(
    () => [GIFT_CARD_DESIGNS[0], GIFT_CARD_DESIGNS[1], GIFT_CARD_DESIGNS[5]],
    [],
  );

  const toggleRegistryItem = (product: Product) => {
    const exists = registryIds.includes(product.id);
    setRegistryIds((prev) =>
      exists ? prev.filter((id) => id !== product.id) : [product.id, ...prev].slice(0, 30),
    );
    onNotify(
      exists
        ? `Removed ${product.name} from your registry.`
        : `Added ${product.name} to your registry.`,
      exists ? 'info' : 'success',
    );
  };

  const handleCopyRegistrySummary = async () => {
    if (savedRegistryProducts.length === 0) {
      onNotify('Add at least one item to your registry before copying.', 'warning');
      return;
    }
    const lines = [
      registryTitle.trim() || 'My Pompeii Registry',
      '---',
      ...savedRegistryProducts.map((p) => {
        const stock = inventoryCounts[p.id] ?? p.defaultStock;
        return `• ${p.name} — ${formatMoney(p.priceCents, currency)} (${stock > 0 ? `${stock} in stock` : 'Out of stock'})`;
      }),
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      onNotify('Registry list copied to clipboard.', 'success');
    } catch {
      onNotify('Unable to copy automatically. Select items manually.', 'warning');
    }
  };

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-12">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs text-[#5E626A] dark:text-[#9CA3AF]">
        <button
          type="button"
          onClick={onGoHome}
          className="hover:text-[#141517] dark:hover:text-[#F3F4F6] cursor-pointer"
        >
          Home
        </button>
        <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
        <span className="font-medium text-[#141517] dark:text-[#F3F4F6]">
          Registry &amp; Gifting
        </span>
      </nav>

      {/* Hero Banner */}
      <section className="rounded-2xl bg-[#FAF4EE] dark:bg-[#171920] border border-[#E8DFD4] dark:border-[#262B36] p-6 sm:p-10 lg:p-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-4">
            <p className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-amber-700 dark:text-amber-400">
              <HeartHandshake className="w-3.5 h-3.5" aria-hidden="true" />
              Registry &amp; Gifting
            </p>
            <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-[#141517] dark:text-[#F3F4F6] leading-[1.08]">
              Curate gifts with live stock availability.
            </h1>
            <p className="text-sm sm:text-base text-[#5E626A] dark:text-[#A1A7B3] max-w-xl leading-relaxed">
              Build a housewarming, wedding, or studio registry from Pompeii editions, or pair any
              list with digital and physical gift cards. Every order ships with complimentary cotton wrap.
            </p>
            <div className="pt-2 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onGoGiftCards}
                className="h-10 px-5 rounded-lg bg-[#141517] text-white dark:bg-amber-500 dark:text-[#111317] text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer inline-flex items-center gap-2"
              >
                <Gift className="w-3.5 h-3.5" aria-hidden="true" />
                Browse Gift Cards
              </button>
              <button
                type="button"
                onClick={onGoShop}
                className="h-10 px-5 rounded-lg border border-[#D4CFC7] dark:border-[#323846] text-[#141517] dark:text-[#F3F4F6] text-xs font-semibold hover:border-amber-600 dark:hover:border-amber-400 transition-colors cursor-pointer inline-flex items-center gap-2"
              >
                Explore full shop
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="rounded-xl bg-white dark:bg-[#14161B] border border-[#E5E5E0] dark:border-[#242831] p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-[#141517] dark:text-[#F3F4F6] inline-flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                  Quick registry overview
                </p>
                <span className="font-mono text-xs font-bold text-amber-700 dark:text-amber-400 tabular-nums">
                  {savedRegistryProducts.length} saved
                </span>
              </div>
              <input
                type="text"
                value={registryTitle}
                onChange={(e) => setRegistryTitle(e.target.value)}
                aria-label="Registry title"
                placeholder="Name your registry"
                className="w-full h-9 px-3 rounded-lg bg-[#F6F6F3] dark:bg-[#1A1D24] border border-[#DCDCD6] dark:border-[#2B303B] text-xs text-[#141517] dark:text-[#F3F4F6] focus:outline-none focus:border-amber-600"
              />
              <div className="flex items-center justify-between gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => void handleCopyRegistrySummary()}
                  className="flex-1 h-9 px-3 rounded-lg bg-[#141517] text-white dark:bg-[#F3F4F6] dark:text-[#111317] text-xs font-semibold hover:opacity-90 cursor-pointer inline-flex items-center justify-center gap-1.5"
                >
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  Copy shareable list
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Occasion Selector */}
      <section className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight text-[#141517] dark:text-[#F3F4F6]">
              Curated gift collections
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-[#5E626A] dark:text-[#9CA3AF]">
              Pick an occasion to filter giftable editions and add them straight to your registry or bag.
            </p>
          </div>
        </div>

        <div data-reveal-stagger className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {OCCASION_COLLECTIONS.map((col) => {
            const active = occasion === col.key;
            return (
              <button
                key={col.key}
                type="button"
                onClick={() => setOccasion(col.key)}
                className={`p-4 rounded-xl border text-left transition-all cursor-pointer ${
                  active
                    ? 'bg-[#141517] text-white border-[#141517] dark:bg-amber-500 dark:text-[#111317] dark:border-amber-500'
                    : 'bg-white dark:bg-[#14161B] border-[#E5E5E0] dark:border-[#242831] hover:border-amber-500/60'
                }`}
              >
                <p className="font-display text-sm font-bold">{col.title}</p>
                <p
                  className={`mt-1 text-[11px] ${
                    active ? 'text-white/75 dark:text-[#111317]/75' : 'text-[#5E626A] dark:text-[#9CA3AF]'
                  }`}
                >
                  {col.subtitle}
                </p>
              </button>
            );
          })}
        </div>

        {/* Product Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 pt-2">
          {curatedProducts.map((product) => {
            const inRegistry = registryIds.includes(product.id);
            return (
              <div key={product.id} className="flex flex-col gap-2">
                <ShelfProductCard
                  product={product}
                  currency={currency}
                  stock={inventoryCounts[product.id] ?? product.defaultStock}
                  lowStockThreshold={inventoryThresholds[product.id] ?? product.lowStockThreshold}
                  shippingCity={shippingCity}
                  isWishlisted={wishlistIds.includes(product.id)}
                  onInspect={onInspectProduct}
                  onQuickAdd={(p) => onAddToCart(p)}
                  onToggleWishlist={onToggleWishlist}
                />
                <button
                  type="button"
                  onClick={() => toggleRegistryItem(product)}
                  className={`h-8 w-full rounded-lg border text-[11px] font-semibold transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5 ${
                    inRegistry
                      ? 'bg-amber-500/15 border-amber-500/60 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300'
                      : 'bg-white dark:bg-[#14161B] border-[#DCDCD6] dark:border-[#2B303B] text-[#52565E] dark:text-[#B4BAC6] hover:border-amber-600'
                  }`}
                >
                  {inRegistry ? (
                    <>
                      <BookmarkCheck className="w-3.5 h-3.5" aria-hidden="true" />
                      In my registry
                    </>
                  ) : (
                    <>
                      <Bookmark className="w-3.5 h-3.5" aria-hidden="true" />
                      Add to registry
                    </>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Saved Registry List */}
      <section className="rounded-2xl bg-[#F6F6F3] dark:bg-[#14161B] border border-[#E5E5E0] dark:border-[#242831] p-6 sm:p-8 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-bold text-[#141517] dark:text-[#F3F4F6]">
              {registryTitle.trim() || 'My Pompeii Registry'}
            </h2>
            <p className="text-xs text-[#5E626A] dark:text-[#9CA3AF]">
              {savedRegistryProducts.length === 0
                ? 'Save editions above to keep track of gift ideas and live inventory.'
                : `${savedRegistryProducts.length} ${savedRegistryProducts.length === 1 ? 'edition' : 'editions'} saved locally with real-time stock status.`}
            </p>
          </div>
          {savedRegistryProducts.length > 0 && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void handleCopyRegistrySummary()}
                className="h-9 px-3.5 rounded-lg bg-[#141517] text-white dark:bg-[#F3F4F6] dark:text-[#111317] text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5"
              >
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                Copy list
              </button>
              <button
                type="button"
                onClick={() => {
                  setRegistryIds([]);
                  onNotify('Cleared your registry list.', 'info');
                }}
                className="h-9 px-3 rounded-lg border border-[#DCDCD6] dark:border-[#2B303B] text-xs font-medium text-[#5E626A] hover:text-rose-600 cursor-pointer"
              >
                Clear
              </button>
            </div>
          )}
        </div>

        {savedRegistryProducts.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#D4D4CC] dark:border-[#2C313C] py-10 text-center">
            <Bookmark className="w-6 h-6 mx-auto text-[#7A7F87]" aria-hidden="true" />
            <p className="mt-2 text-sm font-semibold text-[#141517] dark:text-[#F3F4F6]">
              Your registry is empty
            </p>
            <p className="mt-1 text-xs text-[#5E626A] dark:text-[#9CA3AF]">
              Click &ldquo;Add to registry&rdquo; on any product above to start curating your list.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {savedRegistryProducts.map((item) => {
              const stock = inventoryCounts[item.id] ?? item.defaultStock;
              const threshold = inventoryThresholds[item.id] ?? item.lowStockThreshold;
              const stockMeta = getStockMeta(stock, threshold);
              return (
                <div
                  key={`reg-${item.id}`}
                  className="flex items-center gap-4 p-3 rounded-xl bg-white dark:bg-[#1A1D24] border border-[#E5E5E0] dark:border-[#262B36]"
                >
                  <button
                    type="button"
                    onClick={() => onInspectProduct(item)}
                    className="w-20 h-16 rounded-lg overflow-hidden bg-[#ECECE7] dark:bg-[#232730] shrink-0 cursor-pointer"
                  >
                    <ProductArtwork product={item} />
                  </button>
                  <div className="flex-1 min-w-0">
                    <button
                      type="button"
                      onClick={() => onInspectProduct(item)}
                      className="text-left text-sm font-semibold text-[#141517] dark:text-[#F3F4F6] hover:text-amber-700 dark:hover:text-amber-400 truncate block w-full cursor-pointer"
                    >
                      {item.name}
                    </button>
                    <p className="text-xs font-mono font-semibold text-[#141517] dark:text-[#F3F4F6] tabular-nums">
                      {formatMoney(item.priceCents, currency)}
                    </p>
                    <p className={`text-[11px] font-medium ${stockMeta.tone}`}>
                      {stockMeta.label}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onAddToCart(item)}
                      disabled={stock <= 0}
                      aria-label={`Add ${item.name} to bag`}
                      className="h-8 px-2.5 rounded-lg bg-[#141517] text-white dark:bg-amber-500 dark:text-[#111317] text-[11px] font-semibold disabled:opacity-40 cursor-pointer inline-flex items-center gap-1"
                    >
                      <ShoppingBag className="w-3 h-3" aria-hidden="true" />
                      Add
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleRegistryItem(item)}
                      aria-label={`Remove ${item.name} from registry`}
                      className="w-8 h-8 rounded-lg flex items-center justify-center text-[#7A7F87] hover:text-rose-600 dark:hover:text-rose-400 hover:bg-[#F4F5F6] dark:hover:bg-[#232730] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Listed Gift Cards Pairing Section */}
      <section className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight text-[#141517] dark:text-[#F3F4F6]">
              Pair with a Pompeii Gift Card
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-[#5E626A] dark:text-[#9CA3AF]">
              Let recipients choose their preferred finish, hub, or studio edition anytime.
            </p>
          </div>
          <button
            type="button"
            onClick={onGoGiftCards}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 dark:text-amber-400 hover:underline cursor-pointer"
          >
            <span>View all {GIFT_CARD_DESIGNS.length} gift cards</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        <div data-reveal-stagger className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {featuredGiftCards.map((card) => (
            <button
              key={card.id}
              type="button"
              onClick={onGoGiftCards}
              className="group text-left rounded-2xl border border-[#E5E5E0] dark:border-[#242831] bg-white dark:bg-[#14161B] p-4 hover:border-amber-500/70 transition-all cursor-pointer"
            >
              <div className="transition-transform duration-200 group-hover:-translate-y-0.5">
                <GiftCardArtwork
                  design={card}
                  amountLabel={`${formatMoney(card.minCents, currency)}+`}
                  compact
                />
              </div>
              <div className="mt-3 flex items-center justify-between gap-2">
                <div>
                  <p className="font-display text-sm font-bold text-[#141517] dark:text-[#F3F4F6]">
                    {card.title}
                  </p>
                  <p className="text-[11px] text-[#5E626A] dark:text-[#9CA3AF]">{card.subtitle}</p>
                </div>
                <ArrowRight className="w-4 h-4 text-[#7A7F87] group-hover:text-amber-600 transition-colors shrink-0" aria-hidden="true" />
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Gifting Perks Strip */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {[
          {
            icon: PackageCheck,
            title: 'Real-time stock reservation',
            detail: 'Registry orders reserve directly from our live Firestore inventory ledger.',
          },
          {
            icon: Gift,
            title: 'Complimentary cotton gift wrap',
            detail: 'Every gifting order arrives in neutral matte wrapping with a printed note card.',
          },
          {
            icon: RefreshCw,
            title: '45-day flexible exchanges',
            detail: 'Recipients can exchange finishes or editions easily with prepaid courier pickup.',
          },
        ].map(({ icon: Icon, title, detail }) => (
          <div
            key={title}
            className="rounded-xl border border-[#E5E5E0] dark:border-[#242831] bg-white dark:bg-[#14161B] p-5 space-y-2"
          >
            <Icon className="w-5 h-5 text-amber-700 dark:text-amber-400" aria-hidden="true" />
            <h3 className="font-display text-sm font-bold text-[#141517] dark:text-[#F3F4F6]">
              {title}
            </h3>
            <p className="text-xs text-[#5E626A] dark:text-[#9CA3AF] leading-relaxed">{detail}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
