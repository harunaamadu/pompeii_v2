import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  ArrowRight,
  Calendar,
  Check,
  ChevronRight,
  Copy,
  CreditCard,
  Gift,
  Mail,
  Package,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { formatMoney } from '../data/catalog';
import {
  createGiftCardPreviewCode,
  GIFT_CARD_DENOMINATIONS_CENTS,
  GIFT_CARD_DESIGNS,
  GIFT_CARD_OCCASIONS,
  GIFT_CARD_THEME_STYLES,
  type GiftCardDesign,
  type GiftCardFormat,
  type GiftCardOccasion,
  type GiftCardReservation,
} from '../data/giftCards';
import type { CurrencyCode } from '../types/store';
import type { ToastVariant } from './ToastContainer';

interface GiftCardsPageProps {
  currency: CurrencyCode;
  userEmail?: string | null;
  userName?: string | null;
  onGoHome: () => void;
  onGoShop: () => void;
  onGoRegistry: () => void;
  onNotify: (message: string, variant?: ToastVariant) => void;
}

const STORAGE_GIFT_REQUESTS_KEY = 'pompeii-gift-cards-v1';

function loadGiftReservations(): GiftCardReservation[] {
  try {
    const raw = localStorage.getItem(STORAGE_GIFT_REQUESTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function GiftCardArtwork({
  design,
  amountLabel,
  recipientName,
  compact = false,
}: {
  design: GiftCardDesign;
  amountLabel: string;
  recipientName?: string;
  compact?: boolean;
}) {
  const styles = GIFT_CARD_THEME_STYLES[design.theme];
  return (
    <div
      className={`relative w-full aspect-[16/10] rounded-xl overflow-hidden flex flex-col justify-between ${styles.surface} ${
        compact ? 'p-4' : 'p-5 sm:p-6'
      } shadow-sm select-none`}
    >
      <div
        className="pointer-events-none absolute -right-10 -top-10 w-36 h-36 rounded-full bg-white/10 blur-2xl"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -left-8 -bottom-10 w-28 h-28 rounded-full bg-black/15 blur-2xl"
        aria-hidden="true"
      />

      <div className="relative flex items-start justify-between gap-3">
        <div>
          <p className={`font-display font-extrabold tracking-tight ${compact ? 'text-base' : 'text-lg'} ${styles.ink}`}>
            pompeii
          </p>
          <p className={`text-[10px] font-mono uppercase tracking-[0.16em] ${styles.muted}`}>
            Studio Gift Card
          </p>
        </div>
        <span
          className={`px-2 py-0.5 rounded text-[10px] font-mono font-semibold uppercase tracking-wide ${styles.chip}`}
        >
          {design.format === 'physical' ? 'Physical' : 'eGift'}
        </span>
      </div>

      <div className="relative flex items-end justify-between gap-3">
        <div className="min-w-0">
          <p className={`text-[10px] font-mono uppercase tracking-wider ${styles.muted}`}>
            {recipientName?.trim() ? `For ${recipientName.trim()}` : design.title}
          </p>
          <p className={`mt-0.5 font-mono text-[10px] ${styles.muted}`}>{design.sku}</p>
        </div>
        <p
          className={`font-display font-bold tabular-nums tracking-tight ${compact ? 'text-xl' : 'text-2xl sm:text-3xl'} ${styles.ink}`}
        >
          {amountLabel}
        </p>
      </div>
    </div>
  );
}

export function GiftCardsPage({
  currency,
  userEmail,
  userName,
  onGoHome,
  onGoShop,
  onGoRegistry,
  onNotify,
}: GiftCardsPageProps) {
  const [formatFilter, setFormatFilter] = useState<'all' | GiftCardFormat>('all');
  const [occasionFilter, setOccasionFilter] = useState<GiftCardOccasion>('All Occasions');
  const [selectedCardId, setSelectedCardId] = useState<string>(GIFT_CARD_DESIGNS[0].id);
  const [chosenFormat, setChosenFormat] = useState<GiftCardFormat>(GIFT_CARD_DESIGNS[0].format);
  const [amountCents, setAmountCents] = useState<number>(GIFT_CARD_DESIGNS[0].defaultCents);
  const [recipientName, setRecipientName] = useState('');
  const [recipientEmail, setRecipientEmail] = useState('');
  const [senderName, setSenderName] = useState(userName ?? '');
  const [deliveryDate, setDeliveryDate] = useState('');
  const [note, setNote] = useState('');
  const [reservations, setReservations] = useState<GiftCardReservation[]>(() => loadGiftReservations());

  const configuratorRef = useRef<HTMLElement | null>(null);
  const catalogRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_GIFT_REQUESTS_KEY, JSON.stringify(reservations.slice(0, 12)));
    } catch {
      // Ignore storage errors
    }
  }, [reservations]);

  useEffect(() => {
    if (userName && !senderName) {
      setSenderName(userName);
    }
  }, [userName, senderName]);

  const selectedCard = useMemo(
    () => GIFT_CARD_DESIGNS.find((c) => c.id === selectedCardId) ?? GIFT_CARD_DESIGNS[0],
    [selectedCardId],
  );

  const filteredCards = useMemo(() => {
    return GIFT_CARD_DESIGNS.filter((card) => {
      if (formatFilter !== 'all' && card.format !== formatFilter) return false;
      if (
        occasionFilter !== 'All Occasions' &&
        !card.occasions.includes(occasionFilter)
      ) {
        return false;
      }
      return true;
    });
  }, [formatFilter, occasionFilter]);

  const handleSelectCard = (card: GiftCardDesign, scroll = true) => {
    setSelectedCardId(card.id);
    setChosenFormat(card.format);
    setAmountCents(card.defaultCents);
    if (scroll) {
      window.setTimeout(() => {
        configuratorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 40);
    }
  };

  const handleSubmitReservation = (e: FormEvent) => {
    e.preventDefault();
    const cleanRecipient = recipientName.trim();
    const cleanEmail = recipientEmail.trim();
    const cleanSender = senderName.trim() || userEmail?.split('@')[0] || 'A friend';

    if (cleanRecipient.length < 2) {
      onNotify('Enter the recipient name to personalize this gift card.', 'warning');
      return;
    }
    if (chosenFormat === 'digital' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      onNotify('Enter a valid email address for digital eGift delivery.', 'warning');
      return;
    }

    const entry: GiftCardReservation = {
      id: `gcr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      cardId: selectedCard.id,
      cardTitle: selectedCard.title,
      format: chosenFormat,
      amountCents,
      recipientName: cleanRecipient,
      recipientEmail: cleanEmail,
      senderName: cleanSender,
      deliveryDate: deliveryDate || 'Immediate',
      note: note.trim().slice(0, 140),
      codePreview: createGiftCardPreviewCode(selectedCard.sku),
      createdAt: new Date().toISOString(),
    };

    setReservations((prev) => [entry, ...prev].slice(0, 12));
    setRecipientName('');
    setRecipientEmail('');
    setNote('');
    onNotify(`Saved ${selectedCard.title} (${formatMoney(amountCents, currency)}) for ${cleanRecipient}.`, 'success');
  };

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      onNotify(`Copied gift card code ${code}.`, 'info');
    } catch {
      onNotify(`Gift card code: ${code}`, 'info');
    }
  };

  const handleRemoveReservation = (id: string) => {
    setReservations((prev) => prev.filter((item) => item.id !== id));
    onNotify('Removed saved gift card draft.', 'info');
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
        <span className="font-medium text-[#141517] dark:text-[#F3F4F6]">Gift Cards</span>
      </nav>

      {/* Hero Section */}
      <section className="rounded-2xl bg-[#FAF4EE] dark:bg-[#171920] border border-[#E8DFD4] dark:border-[#262B36] p-6 sm:p-10 lg:p-12 overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          <div className="lg:col-span-7 space-y-4">
            <p className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-amber-700 dark:text-amber-400">
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              Pompeii Studio Credit
            </p>
            <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-[#141517] dark:text-[#F3F4F6] leading-[1.08]">
              Gift cards built for thoughtful spaces.
            </h1>
            <p className="text-sm sm:text-base text-[#5E626A] dark:text-[#A1A7B3] max-w-xl leading-relaxed">
              Send an instant digital eGift or a numbered travertine physical card redeemable across
              Audio, Lighting, Kitchen, and Workspace editions. Zero expiration, zero fees.
            </p>
            <div className="pt-2 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => catalogRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
                className="h-10 px-5 rounded-lg bg-[#141517] text-white dark:bg-amber-500 dark:text-[#111317] text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer inline-flex items-center gap-2"
              >
                <Gift className="w-3.5 h-3.5" aria-hidden="true" />
                Browse {GIFT_CARD_DESIGNS.length} gift cards
              </button>
              <button
                type="button"
                onClick={onGoRegistry}
                className="h-10 px-5 rounded-lg border border-[#D4CFC7] dark:border-[#323846] text-[#141517] dark:text-[#F3F4F6] text-xs font-semibold hover:border-amber-600 dark:hover:border-amber-400 transition-colors cursor-pointer inline-flex items-center gap-2"
              >
                Explore Registry &amp; Gifting
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="relative max-w-md mx-auto">
              <div className="hidden sm:block absolute -top-4 -left-4 w-full rotate-[-4deg] opacity-65 pointer-events-none">
                <GiftCardArtwork
                  design={GIFT_CARD_DESIGNS[1]}
                  amountLabel={formatMoney(25000, currency)}
                  compact
                />
              </div>
              <div className="relative rotate-[1.5deg] shadow-2xl rounded-xl">
                <GiftCardArtwork
                  design={GIFT_CARD_DESIGNS[0]}
                  amountLabel={formatMoney(15000, currency)}
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Listed Gift Cards Catalog */}
      <section ref={catalogRef} id="card-catalog" className="scroll-mt-24 space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight text-[#141517] dark:text-[#F3F4F6]">
              Available gift cards
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-[#5E626A] dark:text-[#9CA3AF]">
              Choose a studio edition design, then personalize the denomination and delivery details below.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: 'all', label: 'All formats' },
                { id: 'digital', label: 'Digital eGift' },
                { id: 'physical', label: 'Physical card' },
              ] as const
            ).map((tab) => {
              const active = formatFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFormatFilter(tab.id)}
                  className={`h-8 px-3 rounded-md text-xs font-semibold border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#141517] text-white border-[#141517] dark:bg-amber-500 dark:text-[#111317] dark:border-amber-500'
                      : 'bg-white dark:bg-[#16181D] border-[#E5E5E0] dark:border-[#2B303B] text-[#52565E] dark:text-[#B4BAC6] hover:border-[#A8A8A0]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Occasion filter strip */}
        <div className="flex flex-wrap items-center gap-2 pb-2 border-b border-[#ECECE6] dark:border-[#232730]">
          {GIFT_CARD_OCCASIONS.map((occasion) => {
            const active = occasionFilter === occasion;
            return (
              <button
                key={occasion}
                type="button"
                onClick={() => setOccasionFilter(occasion)}
                className={`h-7 px-3 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-amber-500/15 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300 font-semibold'
                    : 'text-[#5E626A] dark:text-[#9CA3AF] hover:text-[#141517] dark:hover:text-[#F3F4F6] hover:bg-[#F4F5F6] dark:hover:bg-[#1A1D24]'
                }`}
              >
                {occasion}
              </button>
            );
          })}
          {(formatFilter !== 'all' || occasionFilter !== 'All Occasions') && (
            <button
              type="button"
              onClick={() => {
                setFormatFilter('all');
                setOccasionFilter('All Occasions');
              }}
              className="ml-auto text-[11px] font-semibold text-amber-700 dark:text-amber-400 hover:underline cursor-pointer"
            >
              Reset filters
            </button>
          )}
        </div>

        {filteredCards.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#DCDCD6] dark:border-[#2C313C] py-14 text-center">
            <p className="text-sm font-semibold text-[#141517] dark:text-[#F3F4F6]">
              No gift cards match those filters
            </p>
            <p className="mt-1 text-xs text-[#5E626A] dark:text-[#9CA3AF]">
              Try showing all formats or another occasion.
            </p>
          </div>
        ) : (
          <div data-reveal-stagger className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredCards.map((card) => {
              const isSelected = card.id === selectedCard.id;
              return (
                <article
                  key={card.id}
                  className={`group flex flex-col rounded-2xl p-4 border bg-white dark:bg-[#14161B] transition-all duration-200 ${
                    isSelected
                      ? 'border-amber-600 dark:border-amber-400 shadow-md'
                      : 'border-[#E5E5E0] dark:border-[#242831] hover:border-[#B8B8B0] dark:hover:border-[#3A404E]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleSelectCard(card)}
                    className="text-left w-full cursor-pointer transition-transform duration-200 group-hover:-translate-y-0.5"
                  >
                    <GiftCardArtwork
                      design={card}
                      amountLabel={`${formatMoney(card.minCents, currency)}+`}
                      compact
                    />
                  </button>

                  <div className="mt-4 flex-1 flex flex-col">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-display text-base font-bold text-[#141517] dark:text-[#F3F4F6]">
                          {card.title}
                        </h3>
                        <p className="text-xs text-[#5E626A] dark:text-[#9CA3AF]">{card.subtitle}</p>
                      </div>
                      <span className="shrink-0 px-2 py-0.5 rounded bg-[#F4F5F6] dark:bg-[#1E222B] text-[10px] font-semibold text-[#52565E] dark:text-[#C5CBD6]">
                        {card.badge}
                      </span>
                    </div>

                    <p className="mt-2.5 text-xs text-[#5E626A] dark:text-[#9CA3AF] leading-relaxed">
                      {card.description}
                    </p>

                    <div className="mt-3 pt-3 border-t border-[#F0F0EC] dark:border-[#222630] space-y-1 text-[11px] text-[#52565E] dark:text-[#A1A7B3]">
                      <p className="flex items-center justify-between gap-2">
                        <span>Range</span>
                        <span className="font-mono font-semibold text-[#141517] dark:text-[#F3F4F6] tabular-nums">
                          {formatMoney(card.minCents, currency)} – {formatMoney(card.maxCents, currency)}
                        </span>
                      </p>
                      <p className="flex items-center justify-between gap-2">
                        <span>Delivery</span>
                        <span className="truncate">{card.deliveryNote}</span>
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleSelectCard(card)}
                      className={`mt-4 h-9 w-full rounded-lg text-xs font-semibold transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5 ${
                        isSelected
                          ? 'bg-amber-500 text-[#111317]'
                          : 'bg-[#141517] text-white dark:bg-[#F3F4F6] dark:text-[#111317] hover:opacity-90'
                      }`}
                    >
                      {isSelected ? (
                        <>
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                          Selected — Personalize below
                        </>
                      ) : (
                        <>
                          Select this card
                          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                        </>
                      )}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Gift Card Personalizer */}
      <section
        ref={configuratorRef}
        id="personalize-card"
        className="scroll-mt-24 rounded-2xl bg-[#F6F6F3] dark:bg-[#14161B] border border-[#E5E5E0] dark:border-[#242831] p-6 sm:p-8"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-5 space-y-4">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-amber-700 dark:text-amber-400">
              Live Preview
            </p>
            <h2 className="font-display text-2xl font-bold tracking-tight text-[#141517] dark:text-[#F3F4F6]">
              Personalize {selectedCard.title}
            </h2>
            <GiftCardArtwork
              design={{ ...selectedCard, format: chosenFormat }}
              amountLabel={formatMoney(amountCents, currency)}
              recipientName={recipientName}
            />
            {note.trim() && (
              <div className="rounded-xl bg-white dark:bg-[#1B1E26] border border-[#E5E5E0] dark:border-[#2B303B] p-4">
                <p className="text-[11px] font-mono uppercase tracking-wider text-[#7A7F87]">
                  Gift message preview
                </p>
                <p className="mt-1 text-sm text-[#141517] dark:text-[#F3F4F6] leading-relaxed">
                  &ldquo;{note.trim()}&rdquo;
                </p>
                <p className="mt-2 text-xs text-[#5E626A] dark:text-[#9CA3AF]">
                  — {senderName.trim() || 'Your name'}
                </p>
              </div>
            )}
            <p className="text-[11px] text-[#5E626A] dark:text-[#9CA3AF] leading-relaxed">
              Saved gift card requests are stored locally in your browser as ready-to-send drafts
              with a preview serial code. No payment is charged in this preview step.
            </p>
          </div>

          <form onSubmit={handleSubmitReservation} className="lg:col-span-7 space-y-5">
            {/* Format choice */}
            {selectedCard.allowFormatChoice && (
              <div>
                <label className="block text-xs font-semibold text-[#141517] dark:text-[#F3F4F6] mb-2">
                  Delivery format
                </label>
                <div className="grid grid-cols-2 gap-3">
                  {(
                    [
                      { id: 'digital', label: 'Digital eGift', desc: 'Email delivery', icon: Mail },
                      { id: 'physical', label: 'Physical Card', desc: 'Travertine sleeve', icon: Package },
                    ] as const
                  ).map((opt) => {
                    const Icon = opt.icon;
                    const active = chosenFormat === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setChosenFormat(opt.id)}
                        className={`flex items-center gap-3 p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                          active
                            ? 'bg-white dark:bg-[#1E222B] border-amber-600 dark:border-amber-400'
                            : 'bg-white/60 dark:bg-[#1A1D24] border-[#DCDCD6] dark:border-[#2B303B] hover:border-[#A8A8A0]'
                        }`}
                      >
                        <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-amber-700 dark:text-amber-400' : 'text-[#5E626A]'}`} aria-hidden="true" />
                        <div>
                          <p className="text-xs font-semibold text-[#141517] dark:text-[#F3F4F6]">
                            {opt.label}
                          </p>
                          <p className="text-[11px] text-[#5E626A] dark:text-[#9CA3AF]">
                            {opt.desc}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Amount selector */}
            <div>
              <label className="block text-xs font-semibold text-[#141517] dark:text-[#F3F4F6] mb-2">
                Select amount
              </label>
              <div className="flex flex-wrap gap-2">
                {GIFT_CARD_DENOMINATIONS_CENTS.filter(
                  (v) => v >= selectedCard.minCents && v <= selectedCard.maxCents,
                ).map((value) => {
                  const active = amountCents === value;
                  return (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setAmountCents(value)}
                      className={`h-10 px-4 rounded-lg border font-mono text-xs font-semibold tabular-nums transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#141517] text-white border-[#141517] dark:bg-amber-500 dark:text-[#111317] dark:border-amber-500'
                          : 'bg-white dark:bg-[#1A1D24] border-[#DCDCD6] dark:border-[#2B303B] text-[#141517] dark:text-[#F3F4F6] hover:border-amber-600'
                      }`}
                    >
                      {formatMoney(value, currency)}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Recipient fields */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="gc-recipient-name" className="block text-xs font-semibold text-[#141517] dark:text-[#F3F4F6] mb-1.5">
                  Recipient name
                </label>
                <input
                  id="gc-recipient-name"
                  type="text"
                  required
                  value={recipientName}
                  onChange={(e) => setRecipientName(e.target.value)}
                  placeholder="Alex Rivera"
                  className="w-full h-10 px-3 rounded-lg bg-white dark:bg-[#1A1D24] border border-[#DCDCD6] dark:border-[#2B303B] text-xs text-[#141517] dark:text-[#F3F4F6] focus:outline-none focus:border-amber-600 dark:focus:border-amber-400"
                />
              </div>

              <div>
                <label htmlFor="gc-sender-name" className="block text-xs font-semibold text-[#141517] dark:text-[#F3F4F6] mb-1.5">
                  From
                </label>
                <input
                  id="gc-sender-name"
                  type="text"
                  value={senderName}
                  onChange={(e) => setSenderName(e.target.value)}
                  placeholder="Your name"
                  className="w-full h-10 px-3 rounded-lg bg-white dark:bg-[#1A1D24] border border-[#DCDCD6] dark:border-[#2B303B] text-xs text-[#141517] dark:text-[#F3F4F6] focus:outline-none focus:border-amber-600 dark:focus:border-amber-400"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="gc-recipient-email" className="block text-xs font-semibold text-[#141517] dark:text-[#F3F4F6] mb-1.5">
                  {chosenFormat === 'digital' ? 'Recipient email' : 'Confirmation email (optional)'}
                </label>
                <input
                  id="gc-recipient-email"
                  type="email"
                  required={chosenFormat === 'digital'}
                  value={recipientEmail}
                  onChange={(e) => setRecipientEmail(e.target.value)}
                  placeholder="recipient@example.com"
                  className="w-full h-10 px-3 rounded-lg bg-white dark:bg-[#1A1D24] border border-[#DCDCD6] dark:border-[#2B303B] text-xs text-[#141517] dark:text-[#F3F4F6] focus:outline-none focus:border-amber-600 dark:focus:border-amber-400"
                />
              </div>

              <div>
                <label htmlFor="gc-delivery-date" className="block text-xs font-semibold text-[#141517] dark:text-[#F3F4F6] mb-1.5">
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="w-3 h-3" aria-hidden="true" />
                    Delivery date (optional)
                  </span>
                </label>
                <input
                  id="gc-delivery-date"
                  type="date"
                  value={deliveryDate}
                  onChange={(e) => setDeliveryDate(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg bg-white dark:bg-[#1A1D24] border border-[#DCDCD6] dark:border-[#2B303B] text-xs text-[#141517] dark:text-[#F3F4F6] focus:outline-none focus:border-amber-600 dark:focus:border-amber-400"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="gc-note" className="text-xs font-semibold text-[#141517] dark:text-[#F3F4F6]">
                  Personal message (optional)
                </label>
                <span className="font-mono text-[10px] text-[#7A7F87] tabular-nums">
                  {note.length}/140
                </span>
              </div>
              <textarea
                id="gc-note"
                rows={3}
                maxLength={140}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Enjoy something calm and well-made for your studio..."
                className="w-full p-3 rounded-lg bg-white dark:bg-[#1A1D24] border border-[#DCDCD6] dark:border-[#2B303B] text-xs text-[#141517] dark:text-[#F3F4F6] resize-none focus:outline-none focus:border-amber-600 dark:focus:border-amber-400"
              />
            </div>

            <div className="pt-1 flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-[11px] text-[#5E626A] dark:text-[#9CA3AF]">Selected credit</p>
                <p className="font-display text-xl font-bold text-[#141517] dark:text-[#F3F4F6] tabular-nums">
                  {formatMoney(amountCents, currency)}
                </p>
              </div>
              <button
                type="submit"
                className="h-11 px-6 rounded-lg bg-[#141517] text-white dark:bg-amber-500 dark:text-[#111317] text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer inline-flex items-center gap-2"
              >
                <CreditCard className="w-4 h-4" aria-hidden="true" />
                Save gift card draft
              </button>
            </div>
          </form>
        </div>
      </section>

      {/* Saved Gift Card Drafts */}
      {reservations.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-xl font-bold text-[#141517] dark:text-[#F3F4F6]">
              Your saved gift card drafts ({reservations.length})
            </h2>
            <button
              type="button"
              onClick={() => {
                setReservations([]);
                onNotify('Cleared saved gift card drafts.', 'info');
              }}
              className="text-xs font-semibold text-[#5E626A] dark:text-[#9CA3AF] hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
            >
              Clear all
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {reservations.map((item) => (
              <div
                key={item.id}
                className="rounded-xl border border-[#E5E5E0] dark:border-[#242831] bg-white dark:bg-[#14161B] p-4 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#141517] dark:text-[#F3F4F6] truncate">
                      {item.cardTitle}
                    </p>
                    <p className="text-xs text-[#5E626A] dark:text-[#9CA3AF]">
                      For {item.recipientName} · {item.format === 'physical' ? 'Physical' : 'eGift'}
                    </p>
                  </div>
                  <span className="font-mono text-sm font-bold text-amber-700 dark:text-amber-400 tabular-nums shrink-0">
                    {formatMoney(item.amountCents, currency)}
                  </span>
                </div>
                {item.note && (
                  <p className="text-xs italic text-[#52565E] dark:text-[#B4BAC6] line-clamp-2">
                    &ldquo;{item.note}&rdquo;
                  </p>
                )}
                <div className="pt-2 border-t border-[#F0F0EC] dark:border-[#222630] flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => void handleCopyCode(item.codePreview)}
                    className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold text-[#141517] dark:text-[#E5E7EB] hover:text-amber-700 dark:hover:text-amber-400 cursor-pointer"
                  >
                    <Copy className="w-3 h-3" aria-hidden="true" />
                    {item.codePreview}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRemoveReservation(item.id)}
                    aria-label={`Remove gift card for ${item.recipientName}`}
                    className="p-1 text-[#7A7F87] hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Benefits Strip */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {[
          {
            icon: Mail,
            title: 'Instant or scheduled delivery',
            detail: 'Send immediately to an inbox or schedule up to 90 days ahead for birthdays and launches.',
          },
          {
            icon: Package,
            title: 'Physical travertine sleeves',
            detail: 'Printed keepsake cards ship free worldwide in neutral cotton-ribbon presentation folios.',
          },
          {
            icon: ShieldCheck,
            title: 'No expiration, zero fees',
            detail: 'Redeem across Audio, Lighting, Kitchen, and Workspace goods whenever stock arrives.',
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

      {/* Cross-link to Registry & Gifting */}
      <section className="rounded-2xl bg-[#141517] text-white dark:bg-[#1A1D24] border border-[#262A33] p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        <div className="space-y-1.5 max-w-xl">
          <h2 className="font-display text-xl font-bold">
            Planning a housewarming, wedding, or studio launch?
          </h2>
          <p className="text-xs sm:text-sm text-white/70">
            Build a live-stock registry list from our catalog and pair it with complimentary cotton gift wrap.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onGoRegistry}
            className="h-10 px-5 rounded-lg bg-amber-500 text-[#111317] text-xs font-semibold hover:bg-amber-400 transition-colors cursor-pointer inline-flex items-center gap-2"
          >
            Open Registry &amp; Gifting
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onGoShop}
            className="h-10 px-4 rounded-lg border border-white/20 text-white text-xs font-semibold hover:border-white/50 transition-colors cursor-pointer"
          >
            Browse catalog
          </button>
        </div>
      </section>
    </div>
  );
}
