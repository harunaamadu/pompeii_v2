import { useEffect } from 'react';
import {
  Check,
  CheckCircle2,
  Home,
  Package,
  Truck,
  X,
  XCircle,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { formatMoney } from '../data/catalog';
import type { OrderRecord, OrderStatus } from '../types/store';

interface OrdersDrawerProps {
  open: boolean;
  user: User | null;
  isAdmin: boolean;
  orders: OrderRecord[];
  loading: boolean;
  onClose: () => void;
  onSignIn: () => void;
  onUpdateStatus: (orderId: string, status: OrderStatus) => Promise<void>;
}

const STATUS_LABEL: Record<OrderStatus, string> = {
  confirmed: 'Confirmed',
  preparing: 'Preparing',
  shipped: 'Shipped',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};

const STATUS_TONE: Record<OrderStatus, string> = {
  confirmed: 'text-amber-700 dark:text-amber-400',
  preparing: 'text-amber-700 dark:text-amber-400',
  shipped: 'text-sky-700 dark:text-sky-400',
  delivered: 'text-emerald-700 dark:text-emerald-400',
  cancelled: 'text-rose-700 dark:text-rose-400',
};

const TRACKING_STEPS = [
  { key: 'confirmed', label: 'Confirmed', icon: CheckCircle2 },
  { key: 'preparing', label: 'Preparing', icon: Package },
  { key: 'shipped', label: 'Shipped', icon: Truck },
  { key: 'delivered', label: 'Delivered', icon: Home },
] as const;

type ActiveOrderStatus = (typeof TRACKING_STEPS)[number]['key'];

const STEP_ACCENT: Record<
  ActiveOrderStatus,
  { fill: string; ring: string; label: string; iconInk: string }
> = {
  confirmed: {
    fill: 'bg-amber-500 dark:bg-amber-400',
    ring: 'ring-amber-500/20 dark:ring-amber-400/25',
    label: 'text-amber-700 dark:text-amber-400',
    iconInk: 'text-[#111317]',
  },
  preparing: {
    fill: 'bg-amber-500 dark:bg-amber-400',
    ring: 'ring-amber-500/20 dark:ring-amber-400/25',
    label: 'text-amber-700 dark:text-amber-400',
    iconInk: 'text-[#111317]',
  },
  shipped: {
    fill: 'bg-sky-500 dark:bg-sky-400',
    ring: 'ring-sky-500/20 dark:ring-sky-400/25',
    label: 'text-sky-700 dark:text-sky-400',
    iconInk: 'text-white dark:text-[#0B1220]',
  },
  delivered: {
    fill: 'bg-emerald-500 dark:bg-emerald-400',
    ring: 'ring-emerald-500/20 dark:ring-emerald-400/25',
    label: 'text-emerald-700 dark:text-emerald-400',
    iconInk: 'text-white dark:text-[#091B12]',
  },
};

function getStepCaption(order: OrderRecord, status: ActiveOrderStatus): string {
  const destination = order.city ? ` · ${order.city}` : '';
  switch (status) {
    case 'confirmed':
      return `Order reserved from live inventory${destination}`;
    case 'preparing':
      return `Packing items for express courier pickup${destination}`;
    case 'shipped':
      return `Shipment in transit to${order.city ? ` ${order.city}` : ' destination'}`;
    case 'delivered':
      return `Delivered to${order.city ? ` ${order.city}` : ' destination'}`;
  }
}

function ShipmentTracker({ order }: { order: OrderRecord }) {
  if (order.status === 'cancelled') {
    return (
      <div className="flex items-center gap-2 rounded-lg bg-rose-50/70 dark:bg-rose-500/10 border border-rose-200/70 dark:border-rose-500/25 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
        <XCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>This order was cancelled and will not ship.</span>
      </div>
    );
  }

  const activeIndex = Math.max(
    0,
    TRACKING_STEPS.findIndex((step) => step.key === order.status),
  );
  const progressPercent = (activeIndex / (TRACKING_STEPS.length - 1)) * 100;
  const accent = STEP_ACCENT[order.status];

  return (
    <div className="rounded-xl bg-[#F8F8F5] dark:bg-[#1C1F27] border border-[#EAEAE4] dark:border-[#262B36] px-3.5 py-3.5 space-y-3">
      <div className="relative">
        {/* Background track connecting centers of first and last step */}
        <div
          className="absolute top-3.5 left-[12.5%] right-[12.5%] h-0.5 rounded-full bg-[#DFDFD8] dark:bg-[#2F3542]"
          aria-hidden="true"
        >
          <div
            className={`h-full rounded-full transition-all duration-500 ease-out ${accent.fill}`}
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        <ol
          aria-label="Shipment tracking progress"
          className="relative grid grid-cols-4 gap-1"
        >
          {TRACKING_STEPS.map((step, index) => {
            const Icon = step.icon;
            const isCompleted = index < activeIndex || (order.status === 'delivered' && index === activeIndex);
            const isCurrent = index === activeIndex && order.status !== 'delivered';
            const isHighlighted = index <= activeIndex;

            return (
              <li
                key={step.key}
                aria-current={index === activeIndex ? 'step' : undefined}
                className="flex flex-col items-center text-center"
              >
                <span
                  className={`flex h-7 w-7 items-center justify-center rounded-full transition-all duration-300 ${
                    isHighlighted
                      ? `${accent.fill} ${accent.iconInk} ${
                          index === activeIndex ? `ring-4 ${accent.ring}` : ''
                        }`
                      : 'bg-white dark:bg-[#16181D] border border-[#D4D4CC] dark:border-[#343A47] text-[#8E939B] dark:text-[#6B7280]'
                  }`}
                >
                  {isCompleted && index < activeIndex ? (
                    <Check className="w-3.5 h-3.5 stroke-[2.75]" aria-hidden="true" />
                  ) : (
                    <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                </span>
                <span
                  className={`mt-1.5 text-[10px] leading-tight ${
                    index === activeIndex
                      ? `font-bold ${accent.label}`
                      : isCurrent || isCompleted
                        ? 'font-semibold text-[#2A2D33] dark:text-[#D1D5DB]'
                        : 'font-medium text-[#7A7F87] dark:text-[#7E8592]'
                  }`}
                >
                  {step.label}
                  <span className="sr-only">
                    {index < activeIndex
                      ? ' (completed)'
                      : index === activeIndex
                        ? ' (current step)'
                        : ' (upcoming)'}
                  </span>
                </span>
              </li>
            );
          })}
        </ol>
      </div>

      <p className="text-[11px] text-[#52565E] dark:text-[#A1A7B3] leading-snug text-center">
        {getStepCaption(order, order.status)}
      </p>
    </div>
  );
}

export function OrdersDrawer({
  open,
  user,
  isAdmin,
  orders,
  loading,
  onClose,
  onSignIn,
  onUpdateStatus,
}: OrdersDrawerProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Order history"
      onClick={onClose}
    >
      <aside
        className="w-full max-w-lg h-full bg-white dark:bg-[#16181D] border-l border-[#E5E5E0] dark:border-[#262A33] flex flex-col shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-[#E5E5E0] dark:border-[#262A33] flex items-center justify-between">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#141517] dark:text-[#F3F4F6]">
              {isAdmin ? 'All customer orders' : 'Your orders'}
            </h2>
            <p className="text-xs text-[#5E626A] dark:text-[#9CA3AF]">
              Private order receipts stored in Firestore
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close orders drawer"
            className="w-9 h-9 rounded-lg flex items-center justify-center text-[#5E626A] dark:text-[#9CA3AF] hover:bg-[#F6F6F3] dark:hover:bg-[#232730] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          {!user ? (
            <div className="py-16 text-center space-y-4">
              <p className="font-display text-base font-semibold text-[#141517] dark:text-[#F3F4F6]">
                Sign in to view your orders
              </p>
              <p className="text-sm text-[#5E626A] dark:text-[#9CA3AF]">
                Order receipts and saved delivery addresses are strictly private to your account.
              </p>
              <button
                type="button"
                onClick={onSignIn}
                className="px-5 py-2.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white dark:bg-amber-500 dark:text-[#111317] text-sm font-semibold cursor-pointer"
              >
                Sign in with Google
              </button>
            </div>
          ) : loading ? (
            <p className="py-12 text-center text-sm text-[#5E626A] dark:text-[#9CA3AF]">
              Loading orders...
            </p>
          ) : orders.length === 0 ? (
            <div className="py-16 text-center">
              <p className="font-display text-base font-semibold text-[#141517] dark:text-[#F3F4F6]">
                No orders yet
              </p>
              <p className="mt-2 text-sm text-[#5E626A] dark:text-[#9CA3AF]">
                Completed express checkouts appear here immediately.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-[#E5E5E0] dark:divide-[#262A33]">
              {orders.map((order) => {
                const canCancel =
                  order.status === 'confirmed' || order.status === 'preparing';
                return (
                  <li key={order.id} className="py-5 first:pt-0 space-y-3">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <p className="font-mono text-sm font-semibold text-[#141517] dark:text-[#F3F4F6] tabular-nums">
                          {order.orderNumber}
                        </p>
                        <p className="text-xs text-[#5E626A] dark:text-[#9CA3AF]">
                          {order.customerName}
                          <span aria-hidden="true"> · </span>
                          {order.createdAt ? order.createdAt.toLocaleDateString() : 'Just now'}
                        </p>
                        {order.phoneNumber && (
                          <p className="text-[11px] font-mono text-[#7A7F87] dark:text-[#8E95A2] tabular-nums">
                            {order.phoneNumber}
                          </p>
                        )}
                      </div>
                      <span className={`text-xs font-semibold ${STATUS_TONE[order.status]}`}>
                        {STATUS_LABEL[order.status]}
                      </span>
                    </div>

                    <ShipmentTracker order={order} />

                    <div className="space-y-1 text-xs text-[#52565E] dark:text-[#A1A7B3]">
                      {order.itemsSummary.map((line) => (
                        <div key={`${order.id}-${line.productId}-${line.variant}`} className="flex justify-between gap-3">
                          <span>
                            {line.qty}× {line.name} ({line.variant})
                          </span>
                          <span className="font-mono tabular-nums">
                            {formatMoney(line.qty * line.unitPriceCents)}
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="flex items-center justify-between pt-1">
                      <span className="font-mono text-sm font-semibold tabular-nums text-[#141517] dark:text-[#F3F4F6]">
                        {formatMoney(order.totalCents)}
                      </span>
                      <div className="flex items-center gap-2">
                        {isAdmin && (
                          <select
                            aria-label={`Update status for order ${order.orderNumber}`}
                            value={order.status}
                            onChange={(e) =>
                              void onUpdateStatus(order.id, e.target.value as OrderStatus)
                            }
                            className="h-8 px-2 rounded-md border border-[#DCDCD6] dark:border-[#2B303B] bg-[#F6F6F3] dark:bg-[#191C23] text-xs text-[#141517] dark:text-[#F3F4F6]"
                          >
                            <option value="confirmed">Confirmed</option>
                            <option value="preparing">Preparing</option>
                            <option value="shipped">Shipped</option>
                            <option value="delivered">Delivered</option>
                            <option value="cancelled">Cancelled</option>
                          </select>
                        )}
                        {!isAdmin && canCancel && (
                          <button
                            type="button"
                            onClick={() => void onUpdateStatus(order.id, 'cancelled')}
                            className="h-8 px-3 rounded-md border border-[#DCDCD6] dark:border-[#2B303B] text-xs font-medium text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 cursor-pointer"
                          >
                            Cancel
                          </button>
                        )}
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
