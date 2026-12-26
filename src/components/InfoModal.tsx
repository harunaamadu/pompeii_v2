import { useEffect } from 'react';
import { X } from 'lucide-react';
import type { InfoModalType } from './Header';

interface InfoModalProps {
  type: InfoModalType;
  isAdmin: boolean;
  onClose: () => void;
  onOpenInventory: () => void;
}

const CONTENT: Record<Exclude<InfoModalType, null>, { title: string; subtitle: string; items: Array<{ heading: string; detail: string }> }> = {
  'gift-cards': {
    title: 'Pompeii Gift Cards',
    subtitle: 'Send studio credit for audio, lighting, espresso, and workspace editions.',
    items: [
      { heading: 'Digital eGift Delivery', detail: 'Arrives immediately with no expiration date and zero hidden fees.' },
      { heading: 'Physical Travertine Card', detail: 'Presented in a numbered matte sleeve shipped free worldwide.' },
      { heading: 'Balance Protection', detail: 'Credits stay linked directly to your Pompeii Google account.' },
    ],
  },
  registry: {
    title: 'Registry & Gifting',
    subtitle: 'Curate cohesive home, studio, or wedding object lists with live stock status.',
    items: [
      { heading: 'Real-Time Reservation', detail: 'Gifts reserve automatically from Firestore inventory when purchased.' },
      { heading: 'Complimentary Gift Wrap', detail: 'Every order includes neutral cotton ribbon and a printed note card.' },
      { heading: 'Flexible Exchanges', detail: 'Recipients enjoy 45-day returns with prepaid courier pickup.' },
    ],
  },
  'customer-service': {
    title: 'Customer Service',
    subtitle: 'Fast answers for shipping, live stock reservations, and returns.',
    items: [
      { heading: 'Express Shipping', detail: 'Free courier delivery on orders over $150; $12 flat express rate otherwise.' },
      { heading: '2-Year Studio Warranty', detail: 'Full hardware coverage for all audio, lighting, kitchen, and desk goods.' },
      { heading: 'Order Cancellations', detail: 'Cancel any confirmed or preparing order directly from your Orders drawer.' },
    ],
  },
  sell: {
    title: 'Sell on Pompeii',
    subtitle: 'Partner with Pompeii to publish limited-run industrial design editions.',
    items: [
      { heading: 'Shared Live Ledger', detail: 'Connect your SKU counts directly to Firestore for instant global stock visibility.' },
      { heading: 'Global Fulfillment', detail: 'Ship from Milan (EU-MIL-01) and Newark (US-EWR-02) express hubs.' },
      { heading: 'Admin Access', detail: 'Authorized store operators can open the Admin Console from the header.' },
    ],
  },
};

export function InfoModal({ type, isAdmin, onClose, onOpenInventory }: InfoModalProps) {
  useEffect(() => {
    if (!type) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [type, onClose]);

  if (!type) return null;
  const info = CONTENT[type];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={info.title}
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#16181D] border border-[#E5E5E0] dark:border-[#262A33] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-[#E5E5E0] dark:border-[#262A33] flex items-center justify-between">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#141517] dark:text-[#F3F4F6]">
              {info.title}
            </h2>
            <p className="text-xs text-[#5E626A] dark:text-[#9CA3AF]">{info.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-9 h-9 rounded-lg flex items-center justify-center text-[#5E626A] hover:bg-[#F6F6F3] dark:hover:bg-[#232730] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {info.items.map((item) => (
            <div key={item.heading} className="pb-4 border-b border-[#EFEFEA] dark:border-[#232730] last:border-b-0 last:pb-0">
              <h3 className="text-sm font-semibold text-[#141517] dark:text-[#F3F4F6]">
                {item.heading}
              </h3>
              <p className="mt-1 text-sm text-[#5E626A] dark:text-[#9CA3AF] leading-relaxed">
                {item.detail}
              </p>
            </div>
          ))}

          <div className="pt-2 flex justify-end gap-2">
            {type === 'sell' && isAdmin && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenInventory();
                }}
                className="px-4 py-2 rounded-lg bg-amber-500 text-[#111317] text-xs font-semibold cursor-pointer"
              >
                Open Admin Console
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg bg-[#141517] text-white dark:bg-[#F3F4F6] dark:text-[#111317] text-xs font-semibold cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
