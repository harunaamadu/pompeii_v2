import { useState } from 'react';
import { ArrowRight, ChevronRight, Package, Star } from 'lucide-react';
import type { User } from 'firebase/auth';
import { formatMoney, getDiscountPercent } from '../data/catalog';
import type { CurrencyCode, Product, ProductCategory } from '../types/store';
import { ProductArtwork } from './ProductArtwork';

interface HeroCarouselProps {
  products: Product[];
  currency: CurrencyCode;
  user: User | null;
  onInspectProduct: (product: Product) => void;
  onSelectCategory: (category: 'All' | ProductCategory) => void;
  onOpenOrders: () => void;
  onViewRecommended: () => void;
}

const SLIDE_IDS = ['obsidian-nc1', 'alabaster-dome-lamp', 'vesuvio-espresso-mk2'];

export function HeroCarousel({
  products,
  currency,
  user,
  onInspectProduct,
  onSelectCategory,
  onOpenOrders,
  onViewRecommended,
}: HeroCarouselProps) {
  const [slideIndex, setSlideIndex] = useState(0);

  const slides = SLIDE_IDS.map((id) => products.find((p) => p.id === id)).filter(
    (p): p is Product => Boolean(p),
  );
  const current = slides[slideIndex] ?? products[0];
  const discount = getDiscountPercent(current.priceCents, current.compareAtCents);
  const audioThumb = products.find((p) => p.id === 'solis-wool-speaker');
  const kitchenThumb = products.find((p) => p.id === 'vesuvio-espresso-mk2');

  const headlineMap: Record<ProductCategory, string> = {
    Audio: 'SHOP AUDIO &\nACCESSORIES',
    Lighting: 'SCULPTURAL\nDESK LIGHTING',
    Kitchen: 'PRECISION\nESPRESSO GEAR',
    Workspace: 'MODERN DESK\nESSENTIALS',
  };

  const firstName = user?.displayName?.split(' ')[0] || 'Guest';

  return (
    <section className="max-w-[1280px] mx-auto px-4 sm:px-6 pt-5">
      <div className="rounded-xl overflow-hidden border border-[#EAEAE4] dark:border-[#232730]">
        {/* Hero banner */}
        <div className="relative bg-[#F4F5F6] dark:bg-[#15181E] px-6 sm:px-10 py-10 sm:py-12 min-h-[340px] flex items-center">
          {/* Left vertical slide indicator dots */}
          <div
            className="hidden sm:flex flex-col items-center gap-3 mr-8 shrink-0"
            role="tablist"
            aria-label="Featured slides"
          >
            {slides.map((slide, idx) => {
              const active = idx === slideIndex;
              return (
                <button
                  key={slide.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-label={`Show slide ${idx + 1}: ${slide.name}`}
                  onClick={() => setSlideIndex(idx)}
                  className={`transition-all cursor-pointer rounded-full ${
                    active
                      ? 'w-4 h-4 border-2 border-amber-500 flex items-center justify-center'
                      : 'w-2 h-2 bg-[#C8CBD0] dark:bg-[#3A404D] hover:bg-amber-400'
                  }`}
                >
                  {active && <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center flex-1 min-w-0">
            {/* Headline column */}
            <div className="lg:col-span-4 space-y-4">
              <h1 className="font-display text-3xl sm:text-4xl font-extrabold leading-[1.08] tracking-tight text-[#141517] dark:text-[#F3F4F6] whitespace-pre-line">
                {headlineMap[current.category]}
              </h1>
              <p className="text-xs sm:text-sm text-[#5E626A] dark:text-[#9CA3AF] leading-relaxed max-w-[34ch]">
                {current.summary}
              </p>
              <button
                type="button"
                onClick={() => onSelectCategory(current.category)}
                className="px-6 py-2 text-xs font-semibold rounded-sm border border-[#141517] dark:border-[#E5E7EB] text-[#141517] dark:text-[#F3F4F6] hover:bg-[#141517] hover:text-white dark:hover:bg-[#F3F4F6] dark:hover:text-[#111317] transition-colors cursor-pointer"
              >
                View more
              </button>
            </div>

            {/* Floating spotlight card */}
            <div className="lg:col-span-4 flex justify-center lg:justify-end">
              <div className="w-full max-w-[270px] bg-white dark:bg-[#1B1F27] border border-[#EAEAE4] dark:border-[#2A2F3A] rounded-lg p-5 shadow-sm">
                <p className="text-[11px] text-[#5E626A] dark:text-[#9CA3AF]">
                  {current.category}
                </p>
                <p className="mt-1 font-display text-sm font-bold text-[#141517] dark:text-[#F3F4F6]">
                  {current.name}
                </p>
                <div className="mt-2 flex items-center gap-1.5 text-[11px]">
                  <span className="inline-flex items-center gap-0.5 text-amber-500">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star key={i} className="w-3 h-3 fill-amber-500" aria-hidden="true" />
                    ))}
                  </span>
                  <span className="text-[#5E626A] dark:text-[#9CA3AF] tabular-nums">
                    {current.reviewCount.toLocaleString()} reviews
                  </span>
                </div>
                <div className="mt-3 flex items-baseline gap-2">
                  <span className="font-mono text-base font-bold tabular-nums text-[#141517] dark:text-[#F3F4F6]">
                    {formatMoney(current.priceCents, currency)}
                  </span>
                  {current.compareAtCents && (
                    <span className="font-mono text-xs line-through tabular-nums text-[#7A7F87] dark:text-[#6B7280]">
                      {formatMoney(current.compareAtCents, currency)}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => onInspectProduct(current)}
                  className="mt-3 inline-flex items-center gap-2 text-xs font-medium text-[#141517] dark:text-[#F3F4F6] hover:text-amber-700 dark:hover:text-amber-400 cursor-pointer"
                >
                  <span>View more</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Hero studio visual with circular amber discount tag */}
            <div className="lg:col-span-4 relative flex justify-center">
              <button
                type="button"
                onClick={() => onInspectProduct(current)}
                aria-label={`Inspect ${current.name}`}
                className="relative w-full max-w-[340px] aspect-[4/3] rounded-xl overflow-hidden bg-[#EAEAE4] dark:bg-[#21252F] cursor-pointer group"
              >
                <ProductArtwork
                  product={current}
                  className="transition-transform duration-300 group-hover:scale-[1.04]"
                />
              </button>
              {discount && (
                <span className="absolute -top-2 right-2 sm:right-6 w-12 h-12 rounded-full bg-amber-400 text-[#141517] font-mono text-xs font-bold flex items-center justify-center shadow-md tabular-nums">
                  -{discount}%
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Attached personalization & quick-access bar */}
        <div className="bg-[#FAF4EE] dark:bg-[#191614] border-t border-[#ECE4DC] dark:border-[#2A2622] px-4 sm:px-8 py-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-center">
          <button
            type="button"
            onClick={onViewRecommended}
            className="flex items-center gap-3 text-left group cursor-pointer"
          >
            <div className="w-11 h-11 rounded-full bg-[#141517] dark:bg-amber-500 text-white dark:text-[#111317] font-display font-bold text-sm flex items-center justify-center shrink-0">
              {firstName.slice(0, 1).toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#141517] dark:text-[#F3F4F6] group-hover:text-amber-700 dark:group-hover:text-amber-400 leading-snug">
                Hi, {firstName}, recommendations for you
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={onOpenOrders}
            className="flex items-center gap-3 text-left group cursor-pointer"
          >
            <div className="w-11 h-11 rounded-lg bg-[#E7D8C5] dark:bg-[#2A241E] text-[#5C442B] dark:text-amber-300 flex items-center justify-center shrink-0">
              <Package className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <p className="text-xs font-semibold text-[#141517] dark:text-[#F3F4F6] group-hover:text-amber-700 dark:group-hover:text-amber-400">
                Your Orders
              </p>
              <p className="text-[11px] text-[#5E626A] dark:text-[#9CA3AF]">
                View your orders
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onSelectCategory('Audio')}
            className="flex items-center gap-3 text-left group cursor-pointer"
          >
            <div className="w-11 h-11 rounded-lg overflow-hidden bg-[#ECECE7] dark:bg-[#232730] shrink-0">
              {audioThumb && <ProductArtwork product={audioThumb} />}
            </div>
            <div>
              <p className="text-xs font-semibold text-[#141517] dark:text-[#F3F4F6] group-hover:text-amber-700 dark:group-hover:text-amber-400">
                Audio Gear
              </p>
              <p className="text-[11px] text-[#5E626A] dark:text-[#9CA3AF]">
                Save up to 15%
              </p>
            </div>
          </button>

          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => onSelectCategory('Kitchen')}
              className="flex items-center gap-3 text-left group cursor-pointer"
            >
              <div className="w-11 h-11 rounded-lg overflow-hidden bg-[#ECECE7] dark:bg-[#232730] shrink-0">
                {kitchenThumb && <ProductArtwork product={kitchenThumb} />}
              </div>
              <div>
                <p className="text-xs font-semibold text-[#141517] dark:text-[#F3F4F6] group-hover:text-amber-700 dark:group-hover:text-amber-400">
                  Home &amp; Kitchen
                </p>
                <p className="text-[11px] text-[#5E626A] dark:text-[#9CA3AF]">
                  Espresso editions
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setSlideIndex((i) => (i + 1) % slides.length)}
              aria-label="Next featured slide"
              className="w-8 h-8 rounded-full border border-[#D4CFC7] dark:border-[#3A3530] flex items-center justify-center text-[#141517] dark:text-[#F3F4F6] hover:border-amber-500 shrink-0 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
