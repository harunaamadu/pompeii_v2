import { useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, Minus, Plus, Trash2, X } from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  calculateCartTotals,
  formatMoney,
  FREE_SHIPPING_THRESHOLD_CENTS,
} from '../data/catalog';
import type {
  CartItem,
  CheckoutFormInput,
  OrderRecord,
  PaymentMethod,
  Product,
} from '../types/store';
import { ProductArtwork } from './ProductArtwork';

interface CartCheckoutDrawerProps {
  open: boolean;
  cartItems: CartItem[];
  products: Product[];
  inventoryCounts: Record<string, number>;
  user: User | null;
  defaultAddress?: string;
  defaultCity?: string;
  defaultPostalCode?: string;
  defaultPhone?: string;
  maintenanceMode?: boolean;
  lastOrder: OrderRecord | null;
  onClose: () => void;
  onUpdateQty: (productId: string, variant: string, delta: number) => void;
  onRemoveItem: (productId: string, variant: string) => void;
  onSignIn: () => Promise<void>;
  onPlaceOrder: (form: CheckoutFormInput) => Promise<void>;
  onDismissReceipt: () => void;
}

export function CartCheckoutDrawer({
  open,
  cartItems,
  products,
  inventoryCounts,
  user,
  defaultAddress,
  defaultCity,
  defaultPostalCode,
  defaultPhone,
  maintenanceMode = false,
  lastOrder,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onSignIn,
  onPlaceOrder,
  onDismissReceipt,
}: CartCheckoutDrawerProps) {
  const [customerName, setCustomerName] = useState('');
  const [shippingAddress, setShippingAddress] = useState('');
  const [city, setCity] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('card');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (user?.displayName && !customerName) {
      setCustomerName(user.displayName);
    }
    if (defaultAddress && !shippingAddress) setShippingAddress(defaultAddress);
    if (defaultCity && !city) setCity(defaultCity);
    if (defaultPostalCode && !postalCode) setPostalCode(defaultPostalCode);
    if (defaultPhone && !phoneNumber) setPhoneNumber(defaultPhone);
  }, [user, defaultAddress, defaultCity, defaultPostalCode, defaultPhone, customerName, shippingAddress, city, postalCode, phoneNumber]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const productMap = new Map(products.map((p) => [p.id, p]));
  const detailedItems = cartItems
    .map((item) => ({
      ...item,
      product: productMap.get(item.productId),
      liveStock: inventoryCounts[item.productId] ?? productMap.get(item.productId)?.defaultStock ?? 0,
    }))
    .filter((entry): entry is typeof entry & { product: Product } => Boolean(entry.product));

  const subtotalRaw = detailedItems.reduce(
    (sum, entry) => sum + entry.product.priceCents * entry.quantity,
    0,
  );
  const totals = calculateCartTotals(subtotalRaw);
  const freeShippingRemaining = Math.max(0, FREE_SHIPPING_THRESHOLD_CENTS - totals.subtotalCents);
  const hasStockConflict = detailedItems.some((entry) => entry.quantity > entry.liveStock);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErrorMessage(null);
    if (hasStockConflict) {
      setErrorMessage('One or more items exceed live available stock. Adjust quantities before checkout.');
      return;
    }
    if (customerName.trim().length < 2 || shippingAddress.trim().length < 4 || city.trim().length < 2 || postalCode.trim().length < 3) {
      setErrorMessage('Please enter complete shipping details.');
      return;
    }
    const cleanPhone = phoneNumber.trim();
    if (!/^[0-9+\-\s()]{7,24}$/.test(cleanPhone) || cleanPhone.replace(/\D/g, '').length < 7) {
      setErrorMessage('Please enter a valid contact phone number (7–24 characters).');
      return;
    }
    setSubmitting(true);
    try {
      await onPlaceOrder({
        customerName: customerName.trim(),
        shippingAddress: shippingAddress.trim(),
        city: city.trim(),
        postalCode: postalCode.trim(),
        phoneNumber: cleanPhone,
        paymentMethod,
      });
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to complete order.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping bag and fast checkout"
      onClick={onClose}
    >
      <aside
        className="w-full max-w-md h-full bg-white dark:bg-[#16181D] border-l border-[#E5E5E0] dark:border-[#262A33] flex flex-col shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-[#E5E5E0] dark:border-[#262A33] flex items-center justify-between">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#141517] dark:text-[#F3F4F6]">
              {lastOrder ? 'Order confirmed' : 'Bag & fast checkout'}
            </h2>
            {!lastOrder && detailedItems.length > 0 && (
              <p className="text-xs text-[#5E626A] dark:text-[#9CA3AF]">
                {freeShippingRemaining === 0
                  ? 'Free express shipping unlocked'
                  : `Add ${formatMoney(freeShippingRemaining)} for free express shipping`}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close bag drawer"
            className="w-9 h-9 rounded-lg flex items-center justify-center text-[#5E626A] dark:text-[#9CA3AF] hover:bg-[#F6F6F3] dark:hover:bg-[#232730] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {lastOrder ? (
            <div className="py-4 space-y-5">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="w-6 h-6 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <p className="font-display text-lg font-semibold text-[#141517] dark:text-[#F3F4F6]">
                    Order {lastOrder.orderNumber} placed
                  </p>
                  <p className="mt-1 text-sm text-[#5E626A] dark:text-[#9CA3AF]">
                    Confirmed and reserved from live inventory. Preparing shipment for {lastOrder.customerName}.
                  </p>
                </div>
              </div>

              <div className="border-t border-b border-[#E5E5E0] dark:border-[#262A33] py-4 space-y-2.5 text-sm">
                {lastOrder.itemsSummary.map((line) => (
                  <div key={`${line.productId}-${line.variant}`} className="flex justify-between gap-4">
                    <span className="text-[#141517] dark:text-[#F3F4F6]">
                      {line.qty}× {line.name} <span className="text-[#5E626A] dark:text-[#9CA3AF]">({line.variant})</span>
                    </span>
                    <span className="font-mono tabular-nums text-[#141517] dark:text-[#F3F4F6]">
                      {formatMoney(line.qty * line.unitPriceCents)}
                    </span>
                  </div>
                ))}
              </div>

              <dl className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <dt className="text-[#5E626A] dark:text-[#9CA3AF]">Payment</dt>
                  <dd className="text-[#141517] dark:text-[#F3F4F6]">
                    {lastOrder.paymentMethod === 'cod' ? 'Cash on Delivery' : 'Card Express'}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[#5E626A] dark:text-[#9CA3AF]">Ship to</dt>
                  <dd className="text-right text-[#141517] dark:text-[#F3F4F6]">
                    {lastOrder.shippingAddress}, {lastOrder.city} {lastOrder.postalCode}
                  </dd>
                </div>
                {lastOrder.phoneNumber && (
                  <div className="flex justify-between">
                    <dt className="text-[#5E626A] dark:text-[#9CA3AF]">Phone</dt>
                    <dd className="font-mono text-[#141517] dark:text-[#F3F4F6] tabular-nums">
                      {lastOrder.phoneNumber}
                    </dd>
                  </div>
                )}
                <div className="flex justify-between pt-2 border-t border-[#E5E5E0] dark:border-[#262A33] font-semibold">
                  <dt className="text-[#141517] dark:text-[#F3F4F6]">Total</dt>
                  <dd className="font-mono tabular-nums text-[#141517] dark:text-[#F3F4F6]">
                    {formatMoney(lastOrder.totalCents)}
                  </dd>
                </div>
              </dl>

              <button
                type="button"
                onClick={() => {
                  onDismissReceipt();
                  onClose();
                }}
                className="w-full h-11 rounded-lg bg-[#141517] text-white dark:bg-[#F3F4F6] dark:text-[#111317] text-sm font-semibold cursor-pointer"
              >
                Continue shopping
              </button>
            </div>
          ) : detailedItems.length === 0 ? (
            <div className="py-16 text-center">
              <p className="font-display text-base font-semibold text-[#141517] dark:text-[#F3F4F6]">
                Your bag is empty
              </p>
              <p className="mt-2 text-sm text-[#5E626A] dark:text-[#9CA3AF]">
                Add an edition from the catalog to check out with live stock reservation.
              </p>
            </div>
          ) : (
            <>
              <ul className="divide-y divide-[#EFEFEA] dark:divide-[#232730]">
                {detailedItems.map((entry) => {
                  const exceeds = entry.quantity > entry.liveStock;
                  return (
                    <li key={`${entry.productId}-${entry.variant}`} className="py-4 first:pt-0 flex gap-3.5">
                      <div className="w-20 h-16 rounded-lg overflow-hidden bg-[#ECECE7] dark:bg-[#1C1F26] shrink-0">
                        <ProductArtwork product={entry.product} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-sm font-semibold text-[#141517] dark:text-[#F3F4F6] truncate">
                            {entry.product.name}
                          </p>
                          <button
                            type="button"
                            onClick={() => onRemoveItem(entry.productId, entry.variant)}
                            aria-label={`Remove ${entry.product.name}`}
                            className="p-1 text-[#7A7F87] hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <p className="text-xs text-[#5E626A] dark:text-[#9CA3AF]">
                          {entry.variant} · {entry.liveStock} in stock
                        </p>
                        {exceeds && (
                          <p className="mt-1 text-xs font-medium text-rose-700 dark:text-rose-400">
                            Exceeds live stock ({entry.liveStock} available)
                          </p>
                        )}
                        <div className="mt-2.5 flex items-center justify-between">
                          <div className="inline-flex items-center border border-[#DCDCD6] dark:border-[#2B303B] rounded-md h-8">
                            <button
                              type="button"
                              onClick={() => onUpdateQty(entry.productId, entry.variant, -1)}
                              aria-label="Decrease quantity"
                              className="w-7 h-full flex items-center justify-center text-[#141517] dark:text-[#F3F4F6] cursor-pointer"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="w-7 text-center font-mono text-xs tabular-nums text-[#141517] dark:text-[#F3F4F6]">
                              {entry.quantity}
                            </span>
                            <button
                              type="button"
                              disabled={entry.quantity >= entry.liveStock}
                              onClick={() => onUpdateQty(entry.productId, entry.variant, 1)}
                              aria-label="Increase quantity"
                              className="w-7 h-full flex items-center justify-center text-[#141517] dark:text-[#F3F4F6] disabled:opacity-40 cursor-pointer"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                          <span className="font-mono text-sm font-semibold tabular-nums text-[#141517] dark:text-[#F3F4F6]">
                            {formatMoney(entry.product.priceCents * entry.quantity)}
                          </span>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>

              <dl className="pt-4 border-t border-[#E5E5E0] dark:border-[#262A33] space-y-2 text-sm">
                <div className="flex justify-between">
                  <dt className="text-[#5E626A] dark:text-[#9CA3AF]">Subtotal</dt>
                  <dd className="font-mono tabular-nums text-[#141517] dark:text-[#F3F4F6]">
                    {formatMoney(totals.subtotalCents)}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[#5E626A] dark:text-[#9CA3AF]">Express shipping</dt>
                  <dd className="font-mono tabular-nums text-[#141517] dark:text-[#F3F4F6]">
                    {totals.shippingCents === 0 ? 'Free' : formatMoney(totals.shippingCents)}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[#5E626A] dark:text-[#9CA3AF]">Estimated tax (8%)</dt>
                  <dd className="font-mono tabular-nums text-[#141517] dark:text-[#F3F4F6]">
                    {formatMoney(totals.taxCents)}
                  </dd>
                </div>
                <div className="flex justify-between pt-2.5 border-t border-[#E5E5E0] dark:border-[#262A33] text-base font-semibold">
                  <dt className="text-[#141517] dark:text-[#F3F4F6]">Total</dt>
                  <dd className="font-mono tabular-nums text-[#141517] dark:text-[#F3F4F6]">
                    {formatMoney(totals.totalCents)}
                  </dd>
                </div>
              </dl>

              {!user ? (
                <div className="pt-4 border-t border-[#E5E5E0] dark:border-[#262A33] space-y-3">
                  <p className="text-sm text-[#5E626A] dark:text-[#9CA3AF]">
                    Sign in with Google to reserve live inventory and save your order receipt.
                  </p>
                  <button
                    type="button"
                    onClick={() => void onSignIn()}
                    className="w-full h-11 rounded-lg bg-amber-600 hover:bg-amber-700 text-white dark:bg-amber-500 dark:text-[#111317] dark:hover:bg-amber-400 text-sm font-semibold transition-colors cursor-pointer"
                  >
                    Sign in with Google to check out
                  </button>
                </div>
              ) : (
                <form id="pompeii-checkout-form" onSubmit={(e) => void handleSubmit(e)} className="pt-4 border-t border-[#E5E5E0] dark:border-[#262A33] space-y-3">
                  <p className="text-xs font-medium text-[#5E626A] dark:text-[#9CA3AF]">
                    Express delivery details
                  </p>
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Full name"
                    className="w-full h-10 px-3 rounded-lg border border-[#DCDCD6] dark:border-[#2B303B] bg-[#F6F6F3] dark:bg-[#191C23] text-sm text-[#141517] dark:text-[#F3F4F6] focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                  />
                  <input
                    type="text"
                    required
                    value={shippingAddress}
                    onChange={(e) => setShippingAddress(e.target.value)}
                    placeholder="Street address"
                    className="w-full h-10 px-3 rounded-lg border border-[#DCDCD6] dark:border-[#2B303B] bg-[#F6F6F3] dark:bg-[#191C23] text-sm text-[#141517] dark:text-[#F3F4F6] focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                  />
                  <div className="grid grid-cols-2 gap-3">
                    <input
                      type="text"
                      required
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="City"
                      className="w-full h-10 px-3 rounded-lg border border-[#DCDCD6] dark:border-[#2B303B] bg-[#F6F6F3] dark:bg-[#191C23] text-sm text-[#141517] dark:text-[#F3F4F6] focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                    />
                    <input
                      type="text"
                      required
                      value={postalCode}
                      onChange={(e) => setPostalCode(e.target.value)}
                      placeholder="Postal code"
                      className="w-full h-10 px-3 rounded-lg border border-[#DCDCD6] dark:border-[#2B303B] bg-[#F6F6F3] dark:bg-[#191C23] text-sm text-[#141517] dark:text-[#F3F4F6] focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                    />
                  </div>
                  <input
                    type="tel"
                    required
                    autoComplete="tel"
                    maxLength={24}
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value)}
                    placeholder="Phone number (e.g. +1 555 019 2834)"
                    aria-label="Phone number"
                    className="w-full h-10 px-3 rounded-lg border border-[#DCDCD6] dark:border-[#2B303B] bg-[#F6F6F3] dark:bg-[#191C23] text-sm text-[#141517] dark:text-[#F3F4F6] focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                  />
                  {maintenanceMode && (
                    <p className="text-xs font-medium text-amber-700 dark:text-amber-400">
                      Maintenance mode is active — only admins can place test orders right now.
                    </p>
                  )}

                  <div className="grid grid-cols-2 gap-2 pt-1">
                    {(['card', 'cod'] as PaymentMethod[]).map((method) => {
                      const active = paymentMethod === method;
                      return (
                        <button
                          key={method}
                          type="button"
                          onClick={() => setPaymentMethod(method)}
                          className={`h-10 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                            active
                              ? 'border-amber-600 bg-amber-50 text-[#141517] dark:border-amber-400 dark:bg-amber-500/15 dark:text-amber-200'
                              : 'border-[#DCDCD6] dark:border-[#2B303B] text-[#5E626A] dark:text-[#9CA3AF]'
                          }`}
                        >
                          {method === 'card' ? 'Card Express' : 'Cash on Delivery'}
                        </button>
                      );
                    })}
                  </div>

                  {errorMessage && (
                    <p className="text-xs font-medium text-rose-700 dark:text-rose-400">
                      {errorMessage}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={submitting || hasStockConflict}
                    className="w-full h-11 mt-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white dark:bg-amber-500 dark:text-[#111317] dark:hover:bg-amber-400 text-sm font-semibold disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer tabular-nums"
                  >
                    {submitting
                      ? 'Reserving inventory...'
                      : `Place order · ${formatMoney(totals.totalCents)}`}
                  </button>
                </form>
              )}
            </>
          )}
        </div>
      </aside>
    </div>
  );
}
