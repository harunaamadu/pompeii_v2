export type GiftCardFormat = 'digital' | 'physical';
export type GiftCardOccasion =
  | 'All Occasions'
  | 'Housewarming'
  | 'Birthday'
  | 'Studio Launch'
  | 'Thank You';

export interface GiftCardDesign {
  id: string;
  sku: string;
  title: string;
  subtitle: string;
  format: GiftCardFormat;
  allowFormatChoice: boolean;
  occasions: Exclude<GiftCardOccasion, 'All Occasions'>[];
  minCents: number;
  maxCents: number;
  defaultCents: number;
  theme: 'obsidian' | 'travertine' | 'amber' | 'alabaster' | 'espresso' | 'slate';
  badge: string;
  description: string;
  deliveryNote: string;
  redemptionNote: string;
}

export interface GiftCardReservation {
  id: string;
  cardId: string;
  cardTitle: string;
  format: GiftCardFormat;
  amountCents: number;
  recipientName: string;
  recipientEmail: string;
  senderName: string;
  deliveryDate: string;
  note: string;
  codePreview: string;
  createdAt: string;
}

export const GIFT_CARD_DENOMINATIONS_CENTS = [5000, 10000, 15000, 25000, 50000] as const;

export const GIFT_CARD_OCCASIONS: readonly GiftCardOccasion[] = [
  'All Occasions',
  'Housewarming',
  'Birthday',
  'Studio Launch',
  'Thank You',
];

export const GIFT_CARD_DESIGNS: readonly GiftCardDesign[] = [
  {
    id: 'gc-obsidian-egift',
    sku: 'GC-OBS-01',
    title: 'Obsidian Digital eGift',
    subtitle: 'Instant studio credit',
    format: 'digital',
    allowFormatChoice: true,
    occasions: ['Birthday', 'Thank You', 'Studio Launch'],
    minCents: 5000,
    maxCents: 50000,
    defaultCents: 15000,
    theme: 'obsidian',
    badge: 'Best Seller',
    description:
      'Our signature matte-black studio pass, redeemable immediately across Audio, Lighting, Kitchen, and Workspace editions with zero expiration.',
    deliveryNote: 'Sent by email on your chosen date',
    redemptionNote: 'No expiration · Zero fees',
  },
  {
    id: 'gc-travertine-card',
    sku: 'GC-TRV-02',
    title: 'Travertine Physical Card',
    subtitle: 'Numbered matte keepsake sleeve',
    format: 'physical',
    allowFormatChoice: false,
    occasions: ['Housewarming', 'Thank You'],
    minCents: 10000,
    maxCents: 50000,
    defaultCents: 25000,
    theme: 'travertine',
    badge: 'Physical Edition',
    description:
      'Printed on heavyweight stone-textured card stock and presented in a cotton-ribbon sleeve. Ships free worldwide from our Milan and Newark hubs.',
    deliveryNote: 'Free express courier delivery',
    redemptionNote: 'Includes blank printed note card',
  },
  {
    id: 'gc-audio-studio',
    sku: 'GC-AUD-03',
    title: 'Audio Studio Pass',
    subtitle: 'For reference sound & acoustics',
    format: 'digital',
    allowFormatChoice: true,
    occasions: ['Birthday', 'Studio Launch'],
    minCents: 5000,
    maxCents: 50000,
    defaultCents: 15000,
    theme: 'slate',
    badge: 'Audio Pick',
    description:
      'Tailored for listeners upgrading to noise-cancelling headphones, wool-wrapped studio speakers, or machined headphone stands.',
    deliveryNote: 'Instant digital delivery',
    redemptionNote: 'Valid across the entire Pompeii catalog',
  },
  {
    id: 'gc-alabaster-home',
    sku: 'GC-LGT-04',
    title: 'Alabaster Home & Light',
    subtitle: 'Warm architectural essentials',
    format: 'digital',
    allowFormatChoice: true,
    occasions: ['Housewarming', 'Thank You'],
    minCents: 5000,
    maxCents: 50000,
    defaultCents: 10000,
    theme: 'alabaster',
    badge: 'Housewarming',
    description:
      'Designed for new apartments and calm interiors. Pairs naturally with alabaster table lamps and minimalist studio objects.',
    deliveryNote: 'Schedule up to 90 days ahead',
    redemptionNote: 'Stackable with seasonal offers',
  },
  {
    id: 'gc-espresso-ritual',
    sku: 'GC-ESP-05',
    title: 'Espresso Ritual Card',
    subtitle: 'Morning craft & kitchen objects',
    format: 'physical',
    allowFormatChoice: true,
    occasions: ['Birthday', 'Housewarming'],
    minCents: 5000,
    maxCents: 50000,
    defaultCents: 10000,
    theme: 'espresso',
    badge: 'Limited Sleeve',
    description:
      'Ideal for coffee enthusiasts and home hosts. Delivered in a warm espresso-toned folio or instantly as a digital eGift.',
    deliveryNote: 'Digital or gift-boxed physical mail',
    redemptionNote: 'Global currency auto-conversion',
  },
  {
    id: 'gc-workspace-pass',
    sku: 'GC-WRK-06',
    title: 'Workspace Upgrade Pass',
    subtitle: 'Keyboards, hubs & desk craft',
    format: 'digital',
    allowFormatChoice: true,
    occasions: ['Studio Launch', 'Thank You'],
    minCents: 10000,
    maxCents: 50000,
    defaultCents: 25000,
    theme: 'amber',
    badge: 'Team Favorite',
    description:
      'Popular for client appreciation, new hires, and creative team milestones. Lets recipients choose their exact anodized finish and layout.',
    deliveryNote: 'Instant delivery or scheduled send',
    redemptionNote: 'Corporate & multi-card ready',
  },
];

export const GIFT_CARD_THEME_STYLES: Record<
  GiftCardDesign['theme'],
  { surface: string; ink: string; muted: string; chip: string; accent: string }
> = {
  obsidian: {
    surface: 'bg-gradient-to-br from-[#1B1E26] via-[#111318] to-[#0B0C0F] border border-[#2C313C]',
    ink: 'text-white',
    muted: 'text-white/60',
    chip: 'bg-amber-400/90 text-[#111317]',
    accent: 'text-amber-400',
  },
  travertine: {
    surface: 'bg-gradient-to-br from-[#EDE5D9] via-[#E2D6C5] to-[#D4C5AF] border border-[#CBBBA3]',
    ink: 'text-[#1C1917]',
    muted: 'text-[#57534E]',
    chip: 'bg-[#1C1917] text-[#F5EFE6]',
    accent: 'text-[#92400E]',
  },
  amber: {
    surface: 'bg-gradient-to-br from-[#F59E0B] via-[#D97706] to-[#92400E] border border-[#B45309]',
    ink: 'text-[#141517]',
    muted: 'text-[#141517]/75',
    chip: 'bg-[#141517] text-amber-300',
    accent: 'text-[#141517]',
  },
  alabaster: {
    surface: 'bg-gradient-to-br from-[#FAF9F6] via-[#F2EFE9] to-[#E7E2D8] border border-[#DDD6C9]',
    ink: 'text-[#141517]',
    muted: 'text-[#5E626A]',
    chip: 'bg-[#141517] text-white',
    accent: 'text-amber-700',
  },
  espresso: {
    surface: 'bg-gradient-to-br from-[#4A3228] via-[#34211A] to-[#211410] border border-[#5B3F33]',
    ink: 'text-[#FAF4EE]',
    muted: 'text-[#FAF4EE]/65',
    chip: 'bg-[#E7C9A9] text-[#211410]',
    accent: 'text-[#E7C9A9]',
  },
  slate: {
    surface: 'bg-gradient-to-br from-[#334155] via-[#1E293B] to-[#0F172A] border border-[#475569]',
    ink: 'text-[#F8FAFC]',
    muted: 'text-[#CBD5E1]/75',
    chip: 'bg-sky-300/90 text-[#0F172A]',
    accent: 'text-sky-300',
  },
};

export function createGiftCardPreviewCode(sku: string): string {
  const segment = () => Math.random().toString(36).slice(2, 6).toUpperCase();
  return `PMP-${sku.slice(3, 6)}-${segment()}-${segment()}`;
}
