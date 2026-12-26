import { useState, type FormEvent } from 'react';
import { ArrowRight, CheckCircle2, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { HERO_IMAGE_URL } from '../data/catalog';
import type { CurrencyCode, Product, ProductCategory, ThemeMode } from '../types/store';
import type { InfoModalType } from './Header';
import { ProductArtwork } from './ProductArtwork';

interface ShopByCategoriesProps {
  products: Product[];
  onSelectCategory: (cat: 'All' | ProductCategory) => void;
}

export function ShopByCategoriesSection({ products, onSelectCategory }: ShopByCategoriesProps) {
  const categoryCards: Array<{ category: ProductCategory; label: string; productId: string }> = [
    { category: 'Audio', label: 'Audio & Acoustics', productId: 'obsidian-nc1' },
    { category: 'Workspace', label: 'Workspace & Keyboards', productId: 'strata-75-keyboard' },
    { category: 'Lighting', label: 'Lighting & Stone', productId: 'alabaster-dome-lamp' },
    { category: 'Kitchen', label: 'Espresso & Kitchen', productId: 'vesuvio-espresso-mk2' },
  ];

  return (
    <section className="max-w-[1280px] mx-auto px-4 sm:px-6 pt-12">
      <div className="flex items-center justify-between gap-4 mb-5">
        <h2 className="font-display text-lg font-bold text-[#141517] dark:text-[#F3F4F6]">
          Shop by categories
        </h2>
        <button
          type="button"
          onClick={() => onSelectCategory('All')}
          className="inline-flex items-center gap-2 text-xs font-medium text-[#141517] dark:text-[#E5E7EB] hover:text-amber-700 dark:hover:text-amber-400 cursor-pointer"
        >
          <span>All Departments</span>
          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>

      <div data-reveal-stagger className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
        {categoryCards.map(({ category, label, productId }) => {
          const item = products.find((p) => p.id === productId);
          return (
            <button
              key={category}
              type="button"
              onClick={() => onSelectCategory(category)}
              className="group text-left bg-[#F4F5F6] dark:bg-[#16181D] border border-[#EAEAE4] dark:border-[#242831] rounded-lg overflow-hidden hover:border-amber-500/60 transition-colors cursor-pointer"
            >
              <div className="aspect-[4/4] bg-[#ECECE7] dark:bg-[#1C1F26] overflow-hidden">
                {item && (
                  <ProductArtwork
                    product={item}
                    className="transition-transform duration-300 group-hover:scale-[1.04]"
                  />
                )}
              </div>
              <div className="px-4 py-3.5">
                <p className="font-display text-sm font-semibold text-[#141517] dark:text-[#F3F4F6] group-hover:text-amber-700 dark:group-hover:text-amber-400">
                  {label}
                </p>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}

interface DualPromoBannersProps {
  products: Product[];
  onSelectCategory: (cat: 'All' | ProductCategory) => void;
  onSelectDeals: () => void;
}

export function DualPromoBanners({ products, onSelectCategory, onSelectDeals }: DualPromoBannersProps) {
  const speaker = products.find((p) => p.id === 'solis-wool-speaker');
  const lamp = products.find((p) => p.id === 'alabaster-dome-lamp');

  return (
    <section className="max-w-[1280px] mx-auto px-4 sm:px-6 pt-8">
      <div data-reveal-stagger className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="flex items-center justify-between gap-4 bg-[#FAF4EE] dark:bg-[#191614] border border-[#ECE4DC] dark:border-[#2A2622] rounded-xl p-6 overflow-hidden">
          <div className="space-y-2 max-w-[240px]">
            <h3 className="font-display text-base font-bold text-[#141517] dark:text-[#F3F4F6]">
              Pompeii Essentials
            </h3>
            <p className="text-xs text-[#5E626A] dark:text-[#9CA3AF] leading-relaxed">
              Shop everyday audio monitors, aluminum hubs, and limited studio releases.
            </p>
            <button
              type="button"
              onClick={() => onSelectCategory('Audio')}
              className="pt-1 inline-flex items-center gap-2 text-xs font-semibold text-[#141517] dark:text-[#F3F4F6] hover:text-amber-700 dark:hover:text-amber-400 cursor-pointer"
            >
              <span>See more</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
          <div className="w-32 sm:w-40 aspect-[4/3] rounded-lg overflow-hidden bg-[#ECECE7] dark:bg-[#232730] shrink-0">
            {speaker && <ProductArtwork product={speaker} />}
          </div>
        </div>

        <div className="flex items-center justify-between gap-4 bg-[#F4F5F6] dark:bg-[#15181E] border border-[#E5E7EB] dark:border-[#252A34] rounded-xl p-6 overflow-hidden">
          <div className="space-y-2 max-w-[240px]">
            <h3 className="font-display text-base font-bold text-[#141517] dark:text-[#F3F4F6]">
              Deals &amp; Promotions
            </h3>
            <p className="text-xs text-[#5E626A] dark:text-[#9CA3AF] leading-relaxed">
              Explore live savings across lighting, keyboards, and countertop espresso.
            </p>
            <button
              type="button"
              onClick={onSelectDeals}
              className="pt-1 inline-flex items-center gap-2 text-xs font-semibold text-[#141517] dark:text-[#F3F4F6] hover:text-amber-700 dark:hover:text-amber-400 cursor-pointer"
            >
              <span>See more</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
          <div className="w-32 sm:w-40 aspect-[4/3] rounded-lg overflow-hidden bg-[#ECECE7] dark:bg-[#232730] shrink-0">
            {lamp && <ProductArtwork product={lamp} />}
          </div>
        </div>
      </div>
    </section>
  );
}

interface DeliveryTrustBannerProps {
  totalUnitsInStock: number;
  lowStockCount: number;
  onExplore: () => void;
}

export function DeliveryTrustBanner({
  totalUnitsInStock,
  lowStockCount,
  onExplore,
}: DeliveryTrustBannerProps) {
  return (
    <section className="max-w-[1280px] mx-auto px-4 sm:px-6 pt-8">
      <div className="grid grid-cols-1 lg:grid-cols-12 items-center gap-6 bg-[#F4F5F6] dark:bg-[#15181E] border border-[#EAEAE4] dark:border-[#232730] rounded-xl overflow-hidden">
        <div className="lg:col-span-5 p-8 sm:p-10 space-y-3">
          <p className="text-[11px] font-medium text-[#5E626A] dark:text-[#9CA3AF]">
            Discover Pompeii
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold leading-tight tracking-tight text-[#141517] dark:text-[#F3F4F6]">
            POMPEII DELIVERS TO YOU
          </h2>
          <p className="text-xs sm:text-sm text-[#5E626A] dark:text-[#9CA3AF] leading-relaxed max-w-[38ch] tabular-nums">
            Worldwide express shipping. {totalUnitsInStock} units tracked live across hubs ({lowStockCount} low-stock SKUs).
          </p>
          <button
            type="button"
            onClick={onExplore}
            className="mt-1 px-6 py-2 text-xs font-semibold rounded-sm border border-[#141517] dark:border-[#E5E7EB] text-[#141517] dark:text-[#F3F4F6] hover:bg-[#141517] hover:text-white dark:hover:bg-[#F3F4F6] dark:hover:text-[#111317] transition-colors cursor-pointer"
          >
            View more
          </button>
        </div>

        <div className="lg:col-span-7 h-56 sm:h-64 lg:h-72 relative bg-[#E9E6DE] dark:bg-[#1C1F26]">
          <img
            src={HERO_IMAGE_URL}
            alt="Pompeii curated products prepared for global express delivery"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>
      </div>
    </section>
  );
}

interface DualEditorialSplitProps {
  products: Product[];
  onSelectCategory: (cat: 'All' | ProductCategory) => void;
  onInspectProduct: (product: Product) => void;
}

export function DualEditorialSplit({
  products,
  onSelectCategory,
  onInspectProduct,
}: DualEditorialSplitProps) {
  const keyboard = products.find((p) => p.id === 'strata-75-keyboard');
  const dock = products.find((p) => p.id === 'datum-usb-dock');
  const espresso = products.find((p) => p.id === 'vesuvio-espresso-mk2');
  const stand = products.find((p) => p.id === 'monolith-headphone-stand');

  return (
    <section className="max-w-[1280px] mx-auto px-4 sm:px-6 pt-12">
      <div data-reveal-stagger className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="bg-[#FAF4EE] dark:bg-[#191614] border border-[#ECE4DC] dark:border-[#2A2622] rounded-xl p-6 sm:p-7 flex items-center justify-between gap-5">
          <div className="space-y-3 flex-1 min-w-0">
            <h3 className="font-display text-lg font-bold text-[#141517] dark:text-[#F3F4F6]">
              Curated for Workspace
            </h3>
            <p className="text-xs text-[#5E626A] dark:text-[#9CA3AF] leading-relaxed">
              CNC aluminum keyboards, Thunderbolt hubs, and calm studio acoustics.
            </p>
            <button
              type="button"
              onClick={() => onSelectCategory('Workspace')}
              className="inline-flex items-center gap-2 text-xs font-semibold text-[#141517] dark:text-[#F3F4F6] hover:text-amber-700 dark:hover:text-amber-400 cursor-pointer"
            >
              <span>See more</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            {dock && (
              <button
                type="button"
                onClick={() => onInspectProduct(dock)}
                className="mt-3 w-full max-w-[230px] flex items-center justify-between gap-2.5 p-2 rounded-lg bg-white/80 dark:bg-[#23201D] border border-[#E6DDD3] dark:border-[#342F2A] hover:border-amber-500 transition-colors cursor-pointer"
              >
                <div className="w-10 h-8 rounded overflow-hidden shrink-0">
                  <ProductArtwork product={dock} />
                </div>
                <div className="text-left min-w-0 flex-1">
                  <p className="text-[11px] font-semibold text-[#141517] dark:text-[#F3F4F6] truncate">
                    {dock.name}
                  </p>
                  <p className="text-[10px] text-[#5E626A] dark:text-[#9CA3AF]">Workspace pick</p>
                </div>
                <ChevronRight className="w-3.5 h-3.5 text-[#5E626A] shrink-0" />
              </button>
            )}
          </div>
          <div className="hidden sm:block w-36 aspect-[3/4] rounded-lg overflow-hidden bg-[#ECECE7] dark:bg-[#232730] shrink-0">
            {keyboard && <ProductArtwork product={keyboard} />}
          </div>
        </div>

        <div className="bg-[#F4F5F6] dark:bg-[#15181E] border border-[#E5E7EB] dark:border-[#252A34] rounded-xl p-6 sm:p-7 flex items-center justify-between gap-5">
          <div className="space-y-3 flex-1 min-w-0">
            <h3 className="font-display text-lg font-bold text-[#141517] dark:text-[#F3F4F6]">
              Curated for Home
            </h3>
            <p className="text-xs text-[#5E626A] dark:text-[#9CA3AF] leading-relaxed">
              Graphite espresso craft, warm alabaster illumination, and weighted stands.
            </p>
            <button
              type="button"
              onClick={() => onSelectCategory('Kitchen')}
              className="inline-flex items-center gap-2 text-xs font-semibold text-[#141517] dark:text-[#F3F4F6] hover:text-amber-700 dark:hover:text-amber-400 cursor-pointer"
            >
              <span>See more</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            {stand && (
              <button
                type="button"
                onClick={() => onInspectProduct(stand)}
                className="mt-3 w-full max-w-[230px] flex items-center justify-between gap-2.5 p-2 rounded-lg bg-white/80 dark:bg-[#1D2129] border border-[#E5E7EB] dark:border-[#2F3542] hover:border-amber-500 transition-colors cursor-pointer"
              >
                <div className="w-10 h-8 rounded overflow-hidden shrink-0">
                  <ProductArtwork product={stand} />
                </div>
                <div className="text-left min-w-0 flex-1">
                  <p className="text-[11px] font-semibold text-[#141517] dark:text-[#F3F4F6] truncate">
                    {stand.name}
                  </p>
                  <p className="text-[10px] text-[#5E626A] dark:text-[#9CA3AF]">Save 18%</p>
                </div>
                <ChevronRight className="w-3.5 h-3.5 text-[#5E626A] shrink-0" />
              </button>
            )}
          </div>
          <div className="hidden sm:block w-36 aspect-[3/4] rounded-lg overflow-hidden bg-[#ECECE7] dark:bg-[#232730] shrink-0">
            {espresso && <ProductArtwork product={espresso} />}
          </div>
        </div>
      </div>
    </section>
  );
}

interface QuickDealsStripProps {
  products: Product[];
  onInspectProduct: (product: Product) => void;
}

export function QuickDealsStrip({ products, onInspectProduct }: QuickDealsStripProps) {
  const [offset, setOffset] = useState(0);
  const stripItems = [
    { id: 'obsidian-nc1', title: 'ANC Headphones', subtitle: 'Save 13%' },
    { id: 'alabaster-dome-lamp', title: 'Alabaster Lamps', subtitle: 'Save 15%' },
    { id: 'solis-wool-speaker', title: 'Portable Speakers', subtitle: 'Save 13%' },
    { id: 'vesuvio-espresso-mk2', title: 'Espresso Machines', subtitle: 'Limited Run' },
    { id: 'strata-75-keyboard', title: '75% Keyboards', subtitle: 'Save 14%' },
    { id: 'monolith-headphone-stand', title: 'Audio Stands', subtitle: 'Save 18%' },
  ];

  const visible = Array.from({ length: 4 }).map(
    (_, idx) => stripItems[(offset + idx) % stripItems.length],
  );

  return (
    <section className="max-w-[1280px] mx-auto px-4 sm:px-6 pt-10">
      <div className="bg-[#FAF4EE] dark:bg-[#191614] border border-[#ECE4DC] dark:border-[#2A2622] rounded-xl px-3 sm:px-5 py-4 flex items-center gap-3">
        <button
          type="button"
          onClick={() => setOffset((o) => (o - 1 + stripItems.length) % stripItems.length)}
          aria-label="Previous quick deals"
          className="w-8 h-8 rounded-full border border-[#D4CFC7] dark:border-[#3A3530] flex items-center justify-center text-[#141517] dark:text-[#F3F4F6] hover:border-amber-500 shrink-0 cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 flex-1 min-w-0">
          {visible.map((entry) => {
            const product = products.find((p) => p.id === entry.id);
            if (!product) return null;
            return (
              <button
                key={entry.id}
                type="button"
                onClick={() => onInspectProduct(product)}
                className="flex items-center gap-3 p-2 rounded-lg hover:bg-white/70 dark:hover:bg-[#23201D] transition-colors text-left cursor-pointer"
              >
                <div className="w-12 h-10 rounded-md overflow-hidden bg-[#ECECE7] dark:bg-[#232730] shrink-0">
                  <ProductArtwork product={product} />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#141517] dark:text-[#F3F4F6] truncate">
                    {entry.title}
                  </p>
                  <p className="text-[11px] text-[#5E626A] dark:text-[#9CA3AF]">
                    {entry.subtitle}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setOffset((o) => (o + 1) % stripItems.length)}
          aria-label="Next quick deals"
          className="w-8 h-8 rounded-full border border-[#D4CFC7] dark:border-[#3A3530] flex items-center justify-center text-[#141517] dark:text-[#F3F4F6] hover:border-amber-500 shrink-0 cursor-pointer"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </section>
  );
}

const NEWSLETTER_STORAGE_KEY = 'pompeii-newsletter-v1';

const NEWSLETTER_TOPICS = [
  { id: 'drops', label: 'New drops' },
  { id: 'restocks', label: 'Restocks & deals' },
  { id: 'journal', label: 'Studio notes' },
] as const;

type NewsletterTopicId = (typeof NEWSLETTER_TOPICS)[number]['id'];

interface SavedSubscription {
  email: string;
  topics: NewsletterTopicId[];
  subscribedAt: string;
}

function readNewsletterState(): SavedSubscription | null {
  try {
    const raw = localStorage.getItem(NEWSLETTER_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedSubscription;
    if (parsed && typeof parsed.email === 'string' && Array.isArray(parsed.topics)) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function NewsletterBanner({
  onNotify,
}: {
  onNotify: (msg: string, variant?: 'success' | 'error' | 'warning' | 'info') => void;
}) {
  const [saved, setSaved] = useState<SavedSubscription | null>(() => readNewsletterState());
  const [editing, setEditing] = useState(false);
  const [email, setEmail] = useState(() => readNewsletterState()?.email ?? '');
  const [topics, setTopics] = useState<NewsletterTopicId[]>(
    () => readNewsletterState()?.topics ?? ['drops', 'restocks'],
  );
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const toggleTopic = (id: NewsletterTopicId) => {
    setTopics((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const cleaned = email.trim().toLowerCase();
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    if (!emailPattern.test(cleaned)) {
      setError('Please enter a valid email address.');
      onNotify('Please enter a valid email address.', 'warning');
      return;
    }
    if (topics.length === 0) {
      setError('Select at least one update preference.');
      onNotify('Choose at least one newsletter topic.', 'warning');
      return;
    }

    setSubmitting(true);
    window.setTimeout(() => {
      const next: SavedSubscription = {
        email: cleaned,
        topics,
        subscribedAt: new Date().toISOString(),
      };
      try {
        localStorage.setItem(NEWSLETTER_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage restrictions
      }
      setSaved(next);
      setEditing(false);
      setSubmitting(false);
      onNotify(
        editing
          ? `Preferences updated for ${cleaned}.`
          : `Subscribed ${cleaned} to Pompeii Studio Dispatch.`,
        'success',
      );
    }, 280);
  };

  const handleUnsubscribe = () => {
    try {
      localStorage.removeItem(NEWSLETTER_STORAGE_KEY);
    } catch {
      // Ignore
    }
    setSaved(null);
    setEditing(false);
    setEmail('');
    setTopics(['drops', 'restocks']);
    setError(null);
    onNotify('Unsubscribed from Pompeii newsletter.', 'info');
  };

  const showForm = !saved || editing;

  return (
    <section className="max-w-[1280px] mx-auto px-4 sm:px-6 pt-12 pb-12">
      <div className="grid grid-cols-1 lg:grid-cols-12 items-center gap-8 bg-[#FAF4EE] dark:bg-[#191614] border border-[#ECE4DC] dark:border-[#2A2622] rounded-xl px-6 sm:px-10 lg:px-12 py-10">
        <div className="lg:col-span-5 space-y-3">
          <p className="text-[11px] font-medium text-[#5E626A] dark:text-[#9CA3AF]">
            Pompeii Studio Dispatch
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold leading-tight tracking-tight text-[#141517] dark:text-[#F3F4F6]">
            SUBSCRIBE TO THE NEWS
          </h2>
          <p className="text-xs sm:text-sm text-[#5E626A] dark:text-[#9CA3AF] leading-relaxed max-w-[38ch]">
            Get early access to restocks, limited runs, and member pricing. Unsubscribe anytime in one click.
          </p>
        </div>

        <div className="lg:col-span-7">
          {showForm ? (
            <form onSubmit={handleSubmit} noValidate className="space-y-4 max-w-lg lg:ml-auto">
              <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Newsletter topics">
                {NEWSLETTER_TOPICS.map((topic) => {
                  const selected = topics.includes(topic.id);
                  return (
                    <button
                      key={topic.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => toggleTopic(topic.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                        selected
                          ? 'bg-[#141517] text-white border-[#141517] dark:bg-amber-500 dark:text-[#111317] dark:border-amber-500'
                          : 'bg-white dark:bg-[#221F1C] text-[#52565E] dark:text-[#D1D5DB] border-[#DFD8CF] dark:border-[#342F2A] hover:border-amber-500'
                      }`}
                    >
                      {topic.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5">
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="you@example.com"
                  aria-label="Email address"
                  aria-invalid={Boolean(error)}
                  className="flex-1 h-11 px-4 rounded-lg border border-[#D8D0C6] dark:border-[#342F2A] bg-white dark:bg-[#221F1C] text-sm text-[#141517] dark:text-[#F3F4F6] placeholder:text-[#7A7F87] dark:placeholder:text-[#8E95A2] focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                />
                <button
                  type="submit"
                  disabled={submitting}
                  className="h-11 px-6 rounded-lg bg-amber-600 hover:bg-amber-700 text-white dark:bg-amber-500 dark:text-[#111317] dark:hover:bg-amber-400 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
                >
                  {submitting
                    ? 'Saving...'
                    : editing
                      ? 'Save preferences'
                      : 'Subscribe'}
                </button>
              </div>

              <div className="flex items-center justify-between gap-4 min-h-[18px]">
                {error ? (
                  <p className="text-xs font-medium text-rose-700 dark:text-rose-400">
                    {error}
                  </p>
                ) : (
                  <p className="text-[11px] text-[#7A7F87] dark:text-[#8E95A2]">
                    No spam · Maximum 1–2 concise emails per month.
                  </p>
                )}
                {editing && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(false);
                      setError(null);
                    }}
                    className="text-xs font-medium text-[#5E626A] dark:text-[#9CA3AF] hover:underline cursor-pointer"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </form>
          ) : (
            <div className="max-w-lg lg:ml-auto bg-white dark:bg-[#221F1C] border border-[#E6DDD3] dark:border-[#342F2A] rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3 min-w-0">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#141517] dark:text-[#F3F4F6] truncate">
                    Subscribed: {saved.email}
                  </p>
                  <p className="mt-0.5 text-xs text-[#5E626A] dark:text-[#9CA3AF]">
                    Topics:{' '}
                    {saved.topics
                      .map((id) => NEWSLETTER_TOPICS.find((t) => t.id === id)?.label ?? id)
                      .join(' · ')}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3 shrink-0 text-xs font-medium">
                <button
                  type="button"
                  onClick={() => {
                    setEmail(saved.email);
                    setTopics(saved.topics);
                    setEditing(true);
                  }}
                  className="text-[#141517] dark:text-[#F3F4F6] hover:text-amber-700 dark:hover:text-amber-400 cursor-pointer"
                >
                  Preferences
                </button>
                <button
                  type="button"
                  onClick={handleUnsubscribe}
                  className="text-rose-700 dark:text-rose-400 hover:underline cursor-pointer"
                >
                  Unsubscribe
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

interface StoreFooterProps {
  currency: CurrencyCode;
  theme: ThemeMode;
  isAdmin: boolean;
  onSelectCategory: (cat: 'All' | ProductCategory) => void;
  onOpenOrders: () => void;
  onOpenWishlist: () => void;
  onOpenInventory: () => void;
  onOpenInfoModal: (type: InfoModalType) => void;
  onSelectGiftCards: () => void;
  onSelectRegistry: () => void;
  onChangeCurrency: (currency: CurrencyCode) => void;
  onToggleTheme: () => void;
}

export function StoreFooter({
  currency,
  theme,
  isAdmin,
  onSelectCategory,
  onOpenOrders,
  onOpenWishlist,
  onOpenInventory,
  onOpenInfoModal,
  onSelectGiftCards,
  onSelectRegistry,
  onChangeCurrency,
  onToggleTheme,
}: StoreFooterProps) {
  const [expanded, setExpanded] = useState(false);

  return (
    <footer className="bg-[#F6F1EA] dark:bg-[#111318] border-t border-[#E8DFD4] dark:border-[#22262F]">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 pt-12 pb-8">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-8 text-xs">
          <div className="space-y-2.5">
            <h3 className="font-display font-bold text-[#141517] dark:text-[#F3F4F6]">
              Get to Know Us
            </h3>
            <ul className="space-y-2 text-[#5E626A] dark:text-[#9CA3AF]">
              <li><button type="button" onClick={() => onSelectCategory('All')} className="hover:text-[#141517] dark:hover:text-white cursor-pointer">All Editions</button></li>
              <li><button type="button" onClick={() => onSelectCategory('Audio')} className="hover:text-[#141517] dark:hover:text-white cursor-pointer">Audio Studio</button></li>
              <li><button type="button" onClick={() => onSelectCategory('Lighting')} className="hover:text-[#141517] dark:hover:text-white cursor-pointer">Architectural Lighting</button></li>
              <li><button type="button" onClick={() => onSelectCategory('Kitchen')} className="hover:text-[#141517] dark:hover:text-white cursor-pointer">Espresso &amp; Kitchen</button></li>
              <li><button type="button" onClick={() => onSelectCategory('Workspace')} className="hover:text-[#141517] dark:hover:text-white cursor-pointer">Workspace Hardware</button></li>
            </ul>
          </div>

          <div className="space-y-2.5">
            <h3 className="font-display font-bold text-[#141517] dark:text-[#F3F4F6]">
              Make More with Pompeii
            </h3>
            <ul className="space-y-2 text-[#5E626A] dark:text-[#9CA3AF]">
              <li><button type="button" onClick={() => (isAdmin ? onOpenInventory() : onOpenInfoModal('sell'))} className="hover:text-[#141517] dark:hover:text-white cursor-pointer">{isAdmin ? 'Admin Console' : 'Sell on Pompeii'}</button></li>
              <li><button type="button" onClick={onSelectGiftCards} className="hover:text-[#141517] dark:hover:text-white cursor-pointer">Gift Cards</button></li>
              <li><button type="button" onClick={onSelectRegistry} className="hover:text-[#141517] dark:hover:text-white cursor-pointer">Registry &amp; Gifting</button></li>
            </ul>
          </div>

          <div className="space-y-2.5">
            <h3 className="font-display font-bold text-[#141517] dark:text-[#F3F4F6]">
              Let Us Help You
            </h3>
            <ul className="space-y-2 text-[#5E626A] dark:text-[#9CA3AF]">
              <li><button type="button" onClick={onOpenOrders} className="hover:text-[#141517] dark:hover:text-white cursor-pointer">Your Orders</button></li>
              <li><button type="button" onClick={onOpenWishlist} className="hover:text-[#141517] dark:hover:text-white cursor-pointer">Saved Items</button></li>
              <li><button type="button" onClick={() => onOpenInfoModal('customer-service')} className="hover:text-[#141517] dark:hover:text-white cursor-pointer">Shipping Rates &amp; Policies</button></li>
              <li><button type="button" onClick={() => onOpenInfoModal('customer-service')} className="hover:text-[#141517] dark:hover:text-white cursor-pointer">Returns &amp; Warranty</button></li>
              <li><button type="button" onClick={() => onOpenInfoModal('customer-service')} className="hover:text-[#141517] dark:hover:text-white cursor-pointer">Customer Service</button></li>
            </ul>
          </div>

          <div className="space-y-2.5">
            <h3 className="font-display font-bold text-[#141517] dark:text-[#F3F4F6]">
              Payment &amp; Preferences
            </h3>
            <ul className="space-y-2 text-[#5E626A] dark:text-[#9CA3AF]">
              <li>Card Express Checkout</li>
              <li>Cash on Delivery</li>
              <li>
                <button
                  type="button"
                  onClick={onToggleTheme}
                  className="hover:text-[#141517] dark:hover:text-white cursor-pointer"
                >
                  Appearance: {theme === 'dark' ? 'Dark' : 'Light'}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() =>
                    onChangeCurrency(currency === 'USD' ? 'EUR' : currency === 'EUR' ? 'GBP' : 'USD')
                  }
                  className="hover:text-[#141517] dark:hover:text-white cursor-pointer tabular-nums"
                >
                  Currency: {currency}
                </button>
              </li>
            </ul>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setExpanded((e) => !e)}
          className="mt-8 inline-flex items-center gap-1.5 text-xs font-semibold text-[#141517] dark:text-[#F3F4F6] cursor-pointer"
        >
          <span>View more information</span>
          <ChevronDown className={`w-3.5 h-3.5 transition-transform ${expanded ? 'rotate-180' : ''}`} />
        </button>

        {expanded && (
          <p className="mt-3 text-xs text-[#5E626A] dark:text-[#9CA3AF] max-w-2xl leading-relaxed">
            Pompeii synchronizes product availability in real time using Firestore transactions across Milan (EU-MIL-01) and Newark (US-EWR-02) warehouses. Prices update live for USD, EUR, and GBP display.
          </p>
        )}

        <div className="mt-8 pt-6 border-t border-[#E4DACD] dark:border-[#22262F] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-[11px] text-[#7A7F87] dark:text-[#6B7280]">
          <div className="flex flex-wrap gap-5">
            <span>Conditions of Use</span>
            <span>Privacy Notice</span>
            <span>Live Inventory Terms</span>
          </div>
          <span>© 2026 Pompeii. All rights reserved.</span>
        </div>
      </div>
    </footer>
  );
}
