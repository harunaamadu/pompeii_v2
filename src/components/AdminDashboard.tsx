import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BadgeCheck,
  ChevronDown,
  FlaskConical,
  LayoutDashboard,
  MessageSquare,
  Minus,
  Moon,
  PackageCheck,
  Pencil,
  Plus,
  Radio,
  RefreshCw,
  Settings,
  ShoppingBag,
  Star,
  Sun,
  Tag,
  Trash2,
  Users,
  Wrench,
} from 'lucide-react';
import { formatMoney, getStockMeta } from '../data/catalog';
import type {
  CurrencyCode,
  InventoryRecord,
  OrderRecord,
  OrderStatus,
  Product,
  ProductCategory,
  ProductReview,
  ReviewStatus,
  StorefrontMode,
  StorefrontSettings,
  ThemeMode,
  UserProfileRecord,
} from '../types/store';
import { AdminProductModal } from './AdminProductModal';
import { ProductArtwork } from './ProductArtwork';

type AdminTab = 'overview' | 'inventory' | 'products' | 'orders' | 'reviews' | 'customers' | 'system';

interface AdminDashboardProps {
  products: Product[];
  inventoryRecords: Record<string, InventoryRecord>;
  syncedProductCount: number;
  syncedInventoryCount: number;
  orders: OrderRecord[];
  ordersLoading: boolean;
  reviews: ProductReview[];
  reviewsLoading: boolean;
  customers: UserProfileRecord[];
  customersLoading: boolean;
  storefrontSettings: StorefrontSettings;
  currency: CurrencyCode;
  theme: ThemeMode;
  adminEmail: string;
  onExit: () => void;
  onToggleTheme: () => void;
  onSyncCatalog: () => Promise<void>;
  onAdjustStock: (product: Product, newStock: number, threshold?: number) => Promise<void>;
  onSaveProduct: (product: Product, initialStock: number) => Promise<void>;
  onDeleteProduct: (productId: string) => Promise<void>;
  onUpdateOrderStatus: (orderId: string, status: OrderStatus) => Promise<void>;
  onToggleReviewStatus: (reviewId: string, nextStatus: ReviewStatus) => Promise<void>;
  onDeleteReview: (reviewId: string) => Promise<void>;
  onSaveStorefrontSettings: (mode: StorefrontMode, message: string) => Promise<void>;
  onRefreshData: () => void;
}

const STATUS_STYLE: Record<OrderStatus, string> = {
  confirmed: 'text-amber-700 dark:text-amber-400',
  preparing: 'text-amber-700 dark:text-amber-400',
  shipped: 'text-sky-700 dark:text-sky-400',
  delivered: 'text-emerald-700 dark:text-emerald-400',
  cancelled: 'text-rose-700 dark:text-rose-400',
};

const CATEGORIES: ProductCategory[] = ['Audio', 'Lighting', 'Kitchen', 'Workspace'];

export function AdminDashboard({
  products,
  inventoryRecords,
  syncedProductCount,
  syncedInventoryCount,
  orders,
  ordersLoading,
  reviews,
  reviewsLoading,
  customers,
  customersLoading,
  storefrontSettings,
  currency,
  theme,
  adminEmail,
  onExit,
  onToggleTheme,
  onSyncCatalog,
  onAdjustStock,
  onSaveProduct,
  onDeleteProduct,
  onUpdateOrderStatus,
  onToggleReviewStatus,
  onDeleteReview,
  onSaveStorefrontSettings,
  onRefreshData,
}: AdminDashboardProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [inventoryFilter, setInventoryFilter] = useState<'all' | 'low' | 'out'>('all');
  const [inventorySearch, setInventorySearch] = useState('');
  const [orderFilter, setOrderFilter] = useState<'all' | OrderStatus>('all');
  const [reviewFilter, setReviewFilter] = useState<'all' | ReviewStatus>('all');
  const [reviewSearch, setReviewSearch] = useState('');
  const [confirmDeleteReviewId, setConfirmDeleteReviewId] = useState<string | null>(null);
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [draftMode, setDraftMode] = useState<StorefrontMode>(storefrontSettings.mode);
  const [draftModeMessage, setDraftModeMessage] = useState(storefrontSettings.message);
  const [savingSettings, setSavingSettings] = useState(false);

  useEffect(() => {
    setDraftMode(storefrontSettings.mode);
    setDraftModeMessage(storefrontSettings.message);
  }, [storefrontSettings.mode, storefrontSettings.message]);

  const getStock = (p: Product) => inventoryRecords[p.id]?.stock ?? p.defaultStock;
  const getThreshold = (p: Product) =>
    inventoryRecords[p.id]?.lowStockThreshold ?? p.lowStockThreshold;
  const getWarehouse = (p: Product) =>
    inventoryRecords[p.id]?.warehouseCode ?? p.warehouseCode;

  const stats = useMemo(() => {
    const validOrders = orders.filter((o) => o.status !== 'cancelled');
    const revenueCents = validOrders.reduce((sum, o) => sum + o.totalCents, 0);
    const activeOrders = orders.filter(
      (o) => o.status === 'confirmed' || o.status === 'preparing' || o.status === 'shipped',
    ).length;
    const totalUnits = products.reduce((sum, p) => sum + getStock(p), 0);
    const lowStock = products.filter((p) => {
      const s = getStock(p);
      return s > 0 && s <= getThreshold(p);
    });
    const outOfStock = products.filter((p) => getStock(p) <= 0);
    return {
      revenueCents,
      validOrderCount: validOrders.length,
      activeOrders,
      totalUnits,
      lowStock,
      outOfStock,
    };
  }, [orders, products, inventoryRecords]);

  const categoryBreakdown = useMemo(() => {
    const byCat = new Map<ProductCategory, { units: number; products: number }>();
    for (const cat of CATEGORIES) {
      byCat.set(cat, { units: 0, products: 0 });
    }
    for (const p of products) {
      const entry = byCat.get(p.category) ?? { units: 0, products: 0 };
      entry.units += getStock(p);
      entry.products += 1;
      byCat.set(p.category, entry);
    }
    const maxUnits = Math.max(1, ...Array.from(byCat.values()).map((v) => v.units));
    return CATEGORIES.map((cat) => ({
      category: cat,
      units: byCat.get(cat)?.units ?? 0,
      products: byCat.get(cat)?.products ?? 0,
      pct: Math.round(((byCat.get(cat)?.units ?? 0) / maxUnits) * 100),
    }));
  }, [products, inventoryRecords]);

  const filteredInventory = useMemo(() => {
    const q = inventorySearch.trim().toLowerCase();
    return products.filter((p) => {
      const s = getStock(p);
      const t = getThreshold(p);
      if (inventoryFilter === 'low' && !(s > 0 && s <= t)) return false;
      if (inventoryFilter === 'out' && s > 0) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        getWarehouse(p).toLowerCase().includes(q)
      );
    });
  }, [products, inventoryRecords, inventoryFilter, inventorySearch]);

  const filteredOrders = useMemo(
    () => (orderFilter === 'all' ? orders : orders.filter((o) => o.status === orderFilter)),
    [orders, orderFilter],
  );

  const customerOrderCounts = useMemo(() => {
    const map = new Map<string, { count: number; spentCents: number }>();
    for (const o of orders) {
      if (o.status === 'cancelled') continue;
      const cur = map.get(o.userId) ?? { count: 0, spentCents: 0 };
      cur.count += 1;
      cur.spentCents += o.totalCents;
      map.set(o.userId, cur);
    }
    return map;
  }, [orders]);

  const handleSync = async () => {
    setSyncing(true);
    try {
      await onSyncCatalog();
    } finally {
      setSyncing(false);
    }
  };

  const handleStockStep = async (product: Product, nextStock: number, nextThreshold?: number) => {
    setBusyId(product.id);
    try {
      await onAdjustStock(product, Math.max(0, nextStock), nextThreshold);
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (productId: string) => {
    setBusyId(productId);
    try {
      await onDeleteProduct(productId);
      setConfirmDeleteId(null);
    } finally {
      setBusyId(null);
    }
  };

  const filteredReviews = useMemo(() => {
    const q = reviewSearch.trim().toLowerCase();
    return reviews.filter((r) => {
      if (reviewFilter !== 'all' && r.status !== reviewFilter) return false;
      if (!q) return true;
      return (
        r.productName.toLowerCase().includes(q) ||
        r.authorName.toLowerCase().includes(q) ||
        r.title.toLowerCase().includes(q) ||
        r.body.toLowerCase().includes(q)
      );
    });
  }, [reviews, reviewFilter, reviewSearch]);

  const navItems: Array<{ id: AdminTab; label: string; icon: typeof LayoutDashboard; count?: number }> = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'inventory', label: 'Inventory', icon: PackageCheck, count: stats.lowStock.length + stats.outOfStock.length },
    { id: 'products', label: 'Products', icon: Tag, count: products.length },
    { id: 'orders', label: 'Orders', icon: ShoppingBag, count: stats.activeOrders },
    { id: 'reviews', label: 'Reviews', icon: MessageSquare, count: reviews.length },
    { id: 'customers', label: 'Customers', icon: Users, count: customers.length },
    { id: 'system', label: 'System', icon: Settings },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F5F2] dark:bg-[#0C0E12] text-[#141517] dark:text-[#F3F4F6]">
      {/* Top Admin Header */}
      <header className="sticky top-0 z-30 h-16 px-4 sm:px-6 bg-white dark:bg-[#13161C] border-b border-[#E5E5E0] dark:border-[#232730] flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 sm:gap-5 min-w-0">
          <button
            type="button"
            onClick={onExit}
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-[#DCDCD6] dark:border-[#2B303B] text-xs font-semibold hover:border-amber-500 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Storefront</span>
          </button>

          <div className="min-w-0">
            <h1 className="font-display text-base sm:text-lg font-bold tracking-tight truncate">
              Pompeii Admin
            </h1>
            <p className="hidden sm:block text-[11px] text-[#5E626A] dark:text-[#9CA3AF] truncate">
              {adminEmail}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {storefrontSettings.mode !== 'live' && (
            <button
              type="button"
              onClick={() => setActiveTab('system')}
              className={`hidden md:inline-flex items-center gap-1.5 h-8 px-2.5 rounded-md text-[11px] font-semibold uppercase tracking-wide cursor-pointer ${
                storefrontSettings.mode === 'maintenance'
                  ? 'bg-rose-500/15 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300'
                  : 'bg-amber-500/15 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300'
              }`}
            >
              {storefrontSettings.mode === 'maintenance' ? (
                <Wrench className="w-3 h-3" aria-hidden="true" />
              ) : (
                <FlaskConical className="w-3 h-3" aria-hidden="true" />
              )}
              {storefrontSettings.mode === 'maintenance' ? 'Maintenance' : 'Testing'}
            </button>
          )}
          <button
            type="button"
            onClick={onRefreshData}
            className="h-9 px-3 rounded-lg border border-[#DCDCD6] dark:border-[#2B303B] text-xs font-medium hover:border-amber-500 whitespace-nowrap cursor-pointer hidden sm:inline-flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            Refresh
          </button>

          <button
            type="button"
            disabled={syncing}
            onClick={() => void handleSync()}
            className="h-9 px-3.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white dark:bg-amber-500 dark:text-[#111317] text-xs font-semibold whitespace-nowrap cursor-pointer disabled:opacity-50"
          >
            {syncing
              ? 'Syncing...'
              : syncedInventoryCount === 0
                ? 'Initialize live DB'
                : 'Sync catalog'}
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label="Toggle theme"
            className="w-9 h-9 rounded-lg border border-[#DCDCD6] dark:border-[#2B303B] flex items-center justify-center cursor-pointer"
          >
            {theme === 'dark' ? (
              <Sun className="w-4 h-4 text-amber-400" />
            ) : (
              <Moon className="w-4 h-4 text-[#5E626A]" />
            )}
          </button>
        </div>
      </header>

      <div className="flex-1 flex flex-col lg:flex-row max-w-[1440px] w-full mx-auto">
        {/* Sidebar Navigation */}
        <aside className="lg:w-60 shrink-0 bg-white dark:bg-[#13161C] border-b lg:border-b-0 lg:border-r border-[#E5E5E0] dark:border-[#232730] p-3 lg:p-4">
          <nav className="flex lg:flex-col gap-1 overflow-x-auto" aria-label="Admin sections">
            {navItems.map(({ id, label, icon: Icon, count }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={`flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#141517] text-white dark:bg-amber-500 dark:text-[#111317]'
                      : 'text-[#52565E] dark:text-[#A1A7B3] hover:bg-[#F5F5F2] dark:hover:bg-[#1C2029]'
                  }`}
                >
                  <span className="inline-flex items-center gap-2.5">
                    <Icon className="w-4 h-4" aria-hidden="true" />
                    {label}
                  </span>
                  {typeof count === 'number' && (
                    <span
                      className={`font-mono text-[11px] tabular-nums ${
                        active ? 'opacity-85' : 'text-[#7A7F87] dark:text-[#6B7280]'
                      }`}
                    >
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="hidden lg:block mt-8 pt-6 border-t border-[#EFEFEA] dark:border-[#232730] px-2 space-y-2 text-[11px] text-[#5E626A] dark:text-[#9CA3AF] tabular-nums">
            <div className="flex justify-between">
              <span>Products synced</span>
              <span className="font-mono text-[#141517] dark:text-[#F3F4F6]">{syncedProductCount}</span>
            </div>
            <div className="flex justify-between">
              <span>Inventory docs</span>
              <span className="font-mono text-[#141517] dark:text-[#F3F4F6]">{syncedInventoryCount}</span>
            </div>
          </div>
        </aside>

        {/* Main Admin Content */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 space-y-6 min-w-0">
          {activeTab === 'overview' && (
            <>
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <h2 className="font-display text-2xl font-bold tracking-tight">Store overview</h2>
                  <p className="mt-1 text-sm text-[#5E626A] dark:text-[#9CA3AF]">
                    Real-time snapshot of revenue, orders, stock alerts, and registered shoppers.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setEditingProduct(null);
                    setProductModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 h-10 px-4 rounded-lg bg-[#141517] text-white dark:bg-[#F3F4F6] dark:text-[#111317] text-xs font-semibold cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Add product
                </button>
              </div>

              {/* 4 KPI Strip */}
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                <div className="bg-white dark:bg-[#16181D] border border-[#E5E5E0] dark:border-[#262A33] rounded-xl p-5">
                  <p className="text-xs font-medium text-[#5E626A] dark:text-[#9CA3AF]">Gross revenue</p>
                  <p className="mt-2 font-mono text-2xl font-bold tabular-nums">
                    {formatMoney(stats.revenueCents, currency)}
                  </p>
                  <p className="mt-1 text-[11px] text-[#7A7F87] dark:text-[#6B7280] tabular-nums">
                    From {stats.validOrderCount} active/completed orders
                  </p>
                </div>

                <div className="bg-white dark:bg-[#16181D] border border-[#E5E5E0] dark:border-[#262A33] rounded-xl p-5">
                  <p className="text-xs font-medium text-[#5E626A] dark:text-[#9CA3AF]">Open orders</p>
                  <p className="mt-2 font-mono text-2xl font-bold tabular-nums">
                    {stats.activeOrders}
                  </p>
                  <p className="mt-1 text-[11px] text-[#7A7F87] dark:text-[#6B7280]">
                    Confirmed, preparing, or in transit
                  </p>
                </div>

                <div className="bg-white dark:bg-[#16181D] border border-[#E5E5E0] dark:border-[#262A33] rounded-xl p-5">
                  <p className="text-xs font-medium text-[#5E626A] dark:text-[#9CA3AF]">Units in stock</p>
                  <p className="mt-2 font-mono text-2xl font-bold tabular-nums">
                    {stats.totalUnits}
                  </p>
                  <p className="mt-1 text-[11px] text-amber-700 dark:text-amber-400 tabular-nums">
                    {stats.lowStock.length} low · {stats.outOfStock.length} sold out
                  </p>
                </div>

                <div className="bg-white dark:bg-[#16181D] border border-[#E5E5E0] dark:border-[#262A33] rounded-xl p-5">
                  <p className="text-xs font-medium text-[#5E626A] dark:text-[#9CA3AF]">Customers</p>
                  <p className="mt-2 font-mono text-2xl font-bold tabular-nums">
                    {customers.length}
                  </p>
                  <p className="mt-1 text-[11px] text-[#7A7F87] dark:text-[#6B7280] tabular-nums">
                    {products.length} catalog editions live
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
                {/* Low stock watchlist */}
                <section className="xl:col-span-6 bg-white dark:bg-[#16181D] border border-[#E5E5E0] dark:border-[#262A33] rounded-xl p-6">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="font-display text-base font-bold">Low stock watchlist</h3>
                    <button
                      type="button"
                      onClick={() => setActiveTab('inventory')}
                      className="text-xs font-semibold text-amber-700 dark:text-amber-400 hover:underline cursor-pointer"
                    >
                      Manage all
                    </button>
                  </div>
                  {stats.lowStock.length === 0 && stats.outOfStock.length === 0 ? (
                    <p className="text-sm text-[#5E626A] dark:text-[#9CA3AF]">
                      All SKUs are comfortably above their alert thresholds.
                    </p>
                  ) : (
                    <ul className="divide-y divide-[#EFEFEA] dark:divide-[#232730]">
                      {[...stats.outOfStock, ...stats.lowStock].map((p) => {
                        const s = getStock(p);
                        const meta = getStockMeta(s, getThreshold(p));
                        return (
                          <li key={p.id} className="py-3 flex items-center justify-between gap-3">
                            <div className="min-w-0">
                              <p className="text-sm font-medium truncate">{p.name}</p>
                              <p className={`text-xs font-semibold tabular-nums ${meta.tone}`}>
                                {meta.shortLabel} · {getWarehouse(p)}
                              </p>
                            </div>
                            <button
                              type="button"
                              disabled={busyId === p.id}
                              onClick={() => void handleStockStep(p, s + 5)}
                              className="h-8 px-3 rounded-md border border-[#DCDCD6] dark:border-[#2B303B] text-xs font-semibold hover:border-amber-500 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40"
                            >
                              +5 Restock
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </section>

                {/* Category stock distribution */}
                <section className="xl:col-span-6 bg-white dark:bg-[#16181D] border border-[#E5E5E0] dark:border-[#262A33] rounded-xl p-6">
                  <h3 className="font-display text-base font-bold mb-4">Inventory by department</h3>
                  <div className="space-y-4">
                    {categoryBreakdown.map((row) => (
                      <div key={row.category} className="space-y-1.5">
                        <div className="flex justify-between text-xs">
                          <span className="font-medium">
                            {row.category}{' '}
                            <span className="text-[#7A7F87] dark:text-[#6B7280]">
                              · {row.products} SKUs
                            </span>
                          </span>
                          <span className="font-mono font-semibold tabular-nums">
                            {row.units} units
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-[#EFEFEA] dark:bg-[#232730] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-amber-500 transition-all duration-300"
                            style={{ width: `${row.pct}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              </div>

              {/* Recent orders snapshot */}
              <section className="bg-white dark:bg-[#16181D] border border-[#E5E5E0] dark:border-[#262A33] rounded-xl overflow-hidden">
                <div className="px-6 py-4 border-b border-[#EFEFEA] dark:border-[#232730] flex items-center justify-between">
                  <h3 className="font-display text-base font-bold">Recent orders</h3>
                  <button
                    type="button"
                    onClick={() => setActiveTab('orders')}
                    className="text-xs font-semibold text-amber-700 dark:text-amber-400 hover:underline cursor-pointer"
                  >
                    View all orders
                  </button>
                </div>
                {orders.length === 0 ? (
                  <p className="p-6 text-sm text-[#5E626A] dark:text-[#9CA3AF]">
                    No orders placed yet. Orders appear here live as customers check out.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-sm">
                      <tbody className="divide-y divide-[#EFEFEA] dark:divide-[#232730]">
                        {orders.slice(0, 5).map((o) => (
                          <tr key={o.id}>
                            <td className="py-3.5 px-6 font-mono text-xs font-semibold tabular-nums">
                              {o.orderNumber}
                            </td>
                            <td className="py-3.5 px-4">{o.customerName}</td>
                            <td className="py-3.5 px-4 text-xs text-[#5E626A] dark:text-[#9CA3AF] tabular-nums">
                              {o.itemCount} item{o.itemCount === 1 ? '' : 's'}
                            </td>
                            <td className="py-3.5 px-4 font-mono text-xs font-semibold tabular-nums">
                              {formatMoney(o.totalCents, currency)}
                            </td>
                            <td className={`py-3.5 px-6 text-right text-xs font-semibold capitalize ${STATUS_STYLE[o.status]}`}>
                              {o.status}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </>
          )}

          {activeTab === 'inventory' && (
            <section className="bg-white dark:bg-[#16181D] border border-[#E5E5E0] dark:border-[#262A33] rounded-xl overflow-hidden">
              <div className="p-5 border-b border-[#EFEFEA] dark:border-[#232730] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <input
                  type="search"
                  value={inventorySearch}
                  onChange={(e) => setInventorySearch(e.target.value)}
                  placeholder="Filter by product, SKU, or warehouse..."
                  className="h-9 px-3 rounded-lg border border-[#DCDCD6] dark:border-[#2B303B] bg-[#F6F6F3] dark:bg-[#191C23] text-xs w-full sm:w-72"
                />
                <div className="flex items-center gap-1 p-1 rounded-lg bg-[#F5F5F2] dark:bg-[#191C23]">
                  {(['all', 'low', 'out'] as const).map((key) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setInventoryFilter(key)}
                      className={`px-3 py-1 rounded-md text-xs font-semibold capitalize cursor-pointer ${
                        inventoryFilter === key
                          ? 'bg-white dark:bg-[#2A2F3A] shadow-xs'
                          : 'text-[#5E626A] dark:text-[#9CA3AF]'
                      }`}
                    >
                      {key === 'all' ? 'All SKUs' : key === 'low' ? 'Low stock' : 'Sold out'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#E5E5E0] dark:border-[#262A33] text-xs text-[#5E626A] dark:text-[#9CA3AF]">
                      <th className="py-3 px-6 font-medium">Product</th>
                      <th className="py-3 px-4 font-medium">SKU</th>
                      <th className="py-3 px-4 font-medium">Hub</th>
                      <th className="py-3 px-4 font-medium">Alert ≤</th>
                      <th className="py-3 px-4 font-medium">Status</th>
                      <th className="py-3 px-6 font-medium text-right">Stock</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFEFEA] dark:divide-[#232730] text-sm">
                    {filteredInventory.map((product) => {
                      const s = getStock(product);
                      const t = getThreshold(product);
                      const meta = getStockMeta(s, t);
                      const busy = busyId === product.id;
                      return (
                        <tr key={product.id} className="hover:bg-[#FAFAF8] dark:hover:bg-[#1A1D24]">
                          <td className="py-3.5 px-6 font-medium">{product.name}</td>
                          <td className="py-3.5 px-4 font-mono text-xs text-[#5E626A] dark:text-[#9CA3AF]">
                            {product.sku}
                          </td>
                          <td className="py-3.5 px-4 font-mono text-xs text-[#5E626A] dark:text-[#9CA3AF]">
                            {getWarehouse(product)}
                          </td>
                          <td className="py-3.5 px-4">
                            <input
                              type="number"
                              min="1"
                              max="1000"
                              defaultValue={t}
                              aria-label={`Low stock threshold for ${product.name}`}
                              onBlur={(e) => {
                                const nextT = Math.max(1, Number(e.target.value) || t);
                                if (nextT !== t) void handleStockStep(product, s, nextT);
                              }}
                              className="w-16 h-8 px-2 rounded border border-[#DCDCD6] dark:border-[#2B303B] bg-transparent font-mono text-xs tabular-nums"
                            />
                          </td>
                          <td className={`py-3.5 px-4 text-xs font-semibold tabular-nums ${meta.tone}`}>
                            {meta.shortLabel}
                          </td>
                          <td className="py-3.5 px-6">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                disabled={busy || s <= 0}
                                onClick={() => void handleStockStep(product, s - 1)}
                                aria-label={`Decrease stock for ${product.name}`}
                                className="w-8 h-8 rounded border border-[#DCDCD6] dark:border-[#2B303B] flex items-center justify-center disabled:opacity-40 cursor-pointer"
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                              <span className="w-9 text-center font-mono text-sm font-semibold tabular-nums">
                                {s}
                              </span>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => void handleStockStep(product, s + 1)}
                                aria-label={`Increase stock for ${product.name}`}
                                className="w-8 h-8 rounded border border-[#DCDCD6] dark:border-[#2B303B] flex items-center justify-center disabled:opacity-40 cursor-pointer"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => void handleStockStep(product, s + 5)}
                                className="h-8 px-2 rounded border border-[#DCDCD6] dark:border-[#2B303B] font-mono text-xs hover:border-amber-500 cursor-pointer disabled:opacity-40"
                              >
                                +5
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {activeTab === 'products' && (
            <section className="space-y-4">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h2 className="font-display text-2xl font-bold tracking-tight">Catalog products</h2>
                  <p className="text-sm text-[#5E626A] dark:text-[#9CA3AF]">
                    Create, update pricing, toggle visibility, or remove editions.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setEditingProduct(null);
                    setProductModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 h-10 px-4 rounded-lg bg-amber-600 hover:bg-amber-700 text-white dark:bg-amber-500 dark:text-[#111317] text-xs font-semibold cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  New product
                </button>
              </div>

              <div className="bg-white dark:bg-[#16181D] border border-[#E5E5E0] dark:border-[#262A33] rounded-xl overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#E5E5E0] dark:border-[#262A33] text-xs text-[#5E626A] dark:text-[#9CA3AF]">
                      <th className="py-3 px-6 font-medium">Product</th>
                      <th className="py-3 px-4 font-medium">Category</th>
                      <th className="py-3 px-4 font-medium">Price</th>
                      <th className="py-3 px-4 font-medium">Stock</th>
                      <th className="py-3 px-4 font-medium">Visibility</th>
                      <th className="py-3 px-6 font-medium text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFEFEA] dark:divide-[#232730] text-sm">
                    {products.map((product) => (
                      <tr key={product.id} className="hover:bg-[#FAFAF8] dark:hover:bg-[#1A1D24]">
                        <td className="py-3 px-6">
                          <div className="flex items-center gap-3">
                            <div className="w-12 h-9 rounded overflow-hidden bg-[#ECECE7] dark:bg-[#1C1F26] shrink-0">
                              <ProductArtwork product={product} />
                            </div>
                            <div className="min-w-0">
                              <p className="font-medium truncate">{product.name}</p>
                              <p className="font-mono text-[11px] text-[#7A7F87]">{product.sku}</p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-xs">{product.category}</td>
                        <td className="py-3 px-4 font-mono text-xs font-semibold tabular-nums">
                          {formatMoney(product.priceCents, currency)}
                        </td>
                        <td className="py-3 px-4 font-mono text-xs tabular-nums">
                          {getStock(product)}
                        </td>
                        <td className="py-3 px-4 text-xs font-semibold">
                          <span className={product.active ? 'text-emerald-700 dark:text-emerald-400' : 'text-[#7A7F87]'}>
                            {product.active ? 'Active' : 'Hidden'}
                          </span>
                          {product.featured && (
                            <span className="text-[#7A7F87]"> · Featured</span>
                          )}
                        </td>
                        <td className="py-3 px-6">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingProduct(product);
                                setProductModalOpen(true);
                              }}
                              aria-label={`Edit ${product.name}`}
                              className="w-8 h-8 rounded border border-[#DCDCD6] dark:border-[#2B303B] flex items-center justify-center hover:border-amber-500 cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            {confirmDeleteId === product.id ? (
                              <button
                                type="button"
                                disabled={busyId === product.id}
                                onClick={() => void handleDelete(product.id)}
                                className="h-8 px-2.5 rounded bg-rose-600 text-white text-[11px] font-semibold cursor-pointer"
                              >
                                Confirm
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(product.id)}
                                aria-label={`Delete ${product.name}`}
                                className="w-8 h-8 rounded border border-[#DCDCD6] dark:border-[#2B303B] flex items-center justify-center text-[#5E626A] hover:text-rose-600 hover:border-rose-500 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {activeTab === 'orders' && (
            <section className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display text-2xl font-bold tracking-tight">Orders &amp; fulfillment</h2>
                <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-white dark:bg-[#16181D] border border-[#E5E5E0] dark:border-[#262A33]">
                  {(['all', 'confirmed', 'preparing', 'shipped', 'delivered', 'cancelled'] as const).map((status) => (
                    <button
                      key={status}
                      type="button"
                      onClick={() => setOrderFilter(status)}
                      className={`px-2.5 py-1 rounded text-xs font-semibold capitalize cursor-pointer ${
                        orderFilter === status
                          ? 'bg-[#141517] text-white dark:bg-amber-500 dark:text-[#111317]'
                          : 'text-[#5E626A] dark:text-[#9CA3AF]'
                      }`}
                    >
                      {status}
                    </button>
                  ))}
                </div>
              </div>

              <div className="bg-white dark:bg-[#16181D] border border-[#E5E5E0] dark:border-[#262A33] rounded-xl overflow-hidden">
                {ordersLoading ? (
                  <p className="p-8 text-center text-sm text-[#5E626A] dark:text-[#9CA3AF]">
                    Loading orders...
                  </p>
                ) : filteredOrders.length === 0 ? (
                  <p className="p-8 text-center text-sm text-[#5E626A] dark:text-[#9CA3AF]">
                    No orders match this filter.
                  </p>
                ) : (
                  <ul className="divide-y divide-[#EFEFEA] dark:divide-[#232730]">
                    {filteredOrders.map((order) => {
                      const expanded = expandedOrderId === order.id;
                      return (
                        <li key={order.id} className="p-5 space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-4">
                            <button
                              type="button"
                              onClick={() => setExpandedOrderId(expanded ? null : order.id)}
                              className="flex items-center gap-3 text-left cursor-pointer"
                            >
                              <ChevronDown
                                className={`w-4 h-4 text-[#7A7F87] transition-transform ${
                                  expanded ? 'rotate-180' : ''
                                }`}
                              />
                              <div>
                                <p className="font-mono text-sm font-bold tabular-nums">
                                  {order.orderNumber}
                                </p>
                                <p className="text-xs text-[#5E626A] dark:text-[#9CA3AF]">
                                  {order.customerName} · {order.city} {order.postalCode}
                                </p>
                              </div>
                            </button>

                            <div className="flex items-center gap-4">
                              <span className="font-mono text-sm font-semibold tabular-nums">
                                {formatMoney(order.totalCents, currency)}
                              </span>
                              <select
                                aria-label={`Status for order ${order.orderNumber}`}
                                value={order.status}
                                onChange={(e) =>
                                  void onUpdateOrderStatus(order.id, e.target.value as OrderStatus)
                                }
                                className={`h-8 px-2.5 rounded-md border border-[#DCDCD6] dark:border-[#2B303B] bg-[#F6F6F3] dark:bg-[#191C23] text-xs font-semibold ${STATUS_STYLE[order.status]}`}
                              >
                                <option value="confirmed">Confirmed</option>
                                <option value="preparing">Preparing</option>
                                <option value="shipped">Shipped</option>
                                <option value="delivered">Delivered</option>
                                <option value="cancelled">Cancelled</option>
                              </select>
                            </div>
                          </div>

                          {expanded && (
                            <div className="pl-7 pt-3 border-t border-[#EFEFEA] dark:border-[#232730] grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                              <div className="space-y-1.5">
                                <p className="font-semibold text-[#5E626A] dark:text-[#9CA3AF]">Line items</p>
                                {order.itemsSummary.map((line) => (
                                  <div key={`${order.id}-${line.productId}-${line.variant}`} className="flex justify-between">
                                    <span>
                                      {line.qty}× {line.name} ({line.variant})
                                    </span>
                                    <span className="font-mono tabular-nums">
                                      {formatMoney(line.qty * line.unitPriceCents, currency)}
                                    </span>
                                  </div>
                                ))}
                              </div>
                              <div className="space-y-1 text-[#5E626A] dark:text-[#9CA3AF]">
                                <p><strong className="text-[#141517] dark:text-[#F3F4F6]">Address:</strong> {order.shippingAddress}, {order.city} {order.postalCode}</p>
                                {order.phoneNumber && (
                                  <p><strong className="text-[#141517] dark:text-[#F3F4F6]">Phone:</strong> <span className="font-mono tabular-nums">{order.phoneNumber}</span></p>
                                )}
                                <p><strong className="text-[#141517] dark:text-[#F3F4F6]">Payment:</strong> {order.paymentMethod === 'cod' ? 'Cash on Delivery' : 'Card Express'}</p>
                                <p><strong className="text-[#141517] dark:text-[#F3F4F6]">Placed:</strong> {order.createdAt ? order.createdAt.toLocaleString() : 'Just now'}</p>
                              </div>
                            </div>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </section>
          )}

          {activeTab === 'reviews' && (
            <section className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-2xl font-bold tracking-tight">Customer reviews</h2>
                  <p className="text-sm text-[#5E626A] dark:text-[#9CA3AF]">
                    Moderate published reviews, hide flagged entries, or remove spam.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="search"
                    value={reviewSearch}
                    onChange={(e) => setReviewSearch(e.target.value)}
                    placeholder="Filter by product, author, or text..."
                    className="h-9 px-3 rounded-lg border border-[#DCDCD6] dark:border-[#2B303B] bg-white dark:bg-[#16181D] text-xs w-56"
                  />
                  <div className="flex items-center gap-1 p-1 rounded-lg bg-white dark:bg-[#16181D] border border-[#E5E5E0] dark:border-[#262A33]">
                    {(['all', 'published', 'hidden'] as const).map((status) => (
                      <button
                        key={status}
                        type="button"
                        onClick={() => setReviewFilter(status)}
                        className={`px-2.5 py-1 rounded text-xs font-semibold capitalize cursor-pointer ${
                          reviewFilter === status
                            ? 'bg-[#141517] text-white dark:bg-amber-500 dark:text-[#111317]'
                            : 'text-[#5E626A] dark:text-[#9CA3AF]'
                        }`}
                      >
                        {status}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="bg-white dark:bg-[#16181D] border border-[#E5E5E0] dark:border-[#262A33] rounded-xl overflow-hidden">
                {reviewsLoading ? (
                  <p className="p-8 text-center text-sm text-[#5E626A] dark:text-[#9CA3AF]">
                    Loading customer reviews...
                  </p>
                ) : filteredReviews.length === 0 ? (
                  <p className="p-8 text-center text-sm text-[#5E626A] dark:text-[#9CA3AF]">
                    No customer reviews match this filter.
                  </p>
                ) : (
                  <ul className="divide-y divide-[#EFEFEA] dark:divide-[#232730]">
                    {filteredReviews.map((review) => {
                      const busy = busyId === review.id;
                      return (
                        <li key={review.id} className="p-5 flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                          <div className="space-y-1.5 min-w-0">
                            <div className="flex flex-wrap items-center gap-2 text-xs">
                              <span className="inline-flex items-center gap-0.5 font-semibold text-amber-600 dark:text-amber-400">
                                <Star className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                                {review.rating}.0
                              </span>
                              <span className="font-semibold text-[#141517] dark:text-[#F3F4F6]">
                                {review.productName}
                              </span>
                              <span className="text-[#7A7F87]">·</span>
                              <span className="text-[#5E626A] dark:text-[#9CA3AF]">
                                by {review.authorName}
                              </span>
                              {review.verifiedPurchase && (
                                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                                  <BadgeCheck className="w-3.5 h-3.5" aria-hidden="true" />
                                  Verified
                                </span>
                              )}
                              <span
                                className={`text-[11px] font-semibold capitalize ${
                                  review.status === 'published'
                                    ? 'text-emerald-700 dark:text-emerald-400'
                                    : 'text-amber-700 dark:text-amber-400'
                                }`}
                              >
                                {review.status}
                              </span>
                            </div>
                            <p className="font-display text-sm font-bold text-[#141517] dark:text-[#F3F4F6]">
                              {review.title}
                            </p>
                            <p className="text-xs leading-relaxed text-[#52565E] dark:text-[#A1A7B3] max-w-3xl">
                              {review.body}
                            </p>
                            <p className="text-[11px] text-[#7A7F87] tabular-nums">
                              {review.helpfulCount} helpful vote{review.helpfulCount === 1 ? '' : 's'}
                              {review.createdAt ? ` · ${review.createdAt.toLocaleDateString()}` : ''}
                            </p>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => {
                                setBusyId(review.id);
                                const next: ReviewStatus =
                                  review.status === 'published' ? 'hidden' : 'published';
                                void onToggleReviewStatus(review.id, next).finally(() =>
                                  setBusyId(null),
                                );
                              }}
                              className="h-8 px-3 rounded-lg border border-[#DCDCD6] dark:border-[#2B303B] text-xs font-semibold hover:border-amber-500 cursor-pointer disabled:opacity-50"
                            >
                              {review.status === 'published' ? 'Hide' : 'Publish'}
                            </button>
                            {confirmDeleteReviewId === review.id ? (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => {
                                  setBusyId(review.id);
                                  void onDeleteReview(review.id).finally(() => {
                                    setConfirmDeleteReviewId(null);
                                    setBusyId(null);
                                  });
                                }}
                                className="h-8 px-2.5 rounded-lg bg-rose-600 text-white text-[11px] font-semibold cursor-pointer"
                              >
                                Confirm
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteReviewId(review.id)}
                                aria-label={`Delete review by ${review.authorName}`}
                                className="w-8 h-8 rounded-lg border border-[#DCDCD6] dark:border-[#2B303B] flex items-center justify-center text-[#5E626A] hover:text-rose-600 hover:border-rose-500 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </section>
          )}

          {activeTab === 'customers' && (
            <section className="space-y-4">
              <div>
                <h2 className="font-display text-2xl font-bold tracking-tight">Customers</h2>
                <p className="text-sm text-[#5E626A] dark:text-[#9CA3AF]">
                  Verified Google accounts with order counts and saved item activity.
                </p>
              </div>
              <div className="bg-white dark:bg-[#16181D] border border-[#E5E5E0] dark:border-[#262A33] rounded-xl overflow-x-auto">
                {customersLoading ? (
                  <p className="p-8 text-center text-sm text-[#5E626A] dark:text-[#9CA3AF]">
                    Loading customer directory...
                  </p>
                ) : customers.length === 0 ? (
                  <p className="p-8 text-center text-sm text-[#5E626A] dark:text-[#9CA3AF]">
                    No registered customers yet.
                  </p>
                ) : (
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#E5E5E0] dark:border-[#262A33] text-xs text-[#5E626A] dark:text-[#9CA3AF]">
                        <th className="py-3 px-6 font-medium">Customer</th>
                        <th className="py-3 px-4 font-medium">Location</th>
                        <th className="py-3 px-4 font-medium">Saved</th>
                        <th className="py-3 px-4 font-medium">Orders</th>
                        <th className="py-3 px-6 font-medium text-right">Lifetime spend</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EFEFEA] dark:divide-[#232730] text-sm">
                      {customers.map((customer) => {
                        const statsRow = customerOrderCounts.get(customer.userId) ?? { count: 0, spentCents: 0 };
                        return (
                          <tr key={customer.userId}>
                            <td className="py-3.5 px-6">
                              <p className="font-medium">{customer.displayName}</p>
                              <p className="text-xs text-[#5E626A] dark:text-[#9CA3AF]">{customer.email}</p>
                            </td>
                            <td className="py-3.5 px-4 text-xs text-[#5E626A] dark:text-[#9CA3AF]">
                              {customer.defaultCity
                                ? `${customer.defaultCity} ${customer.defaultPostalCode ?? ''}`.trim()
                                : '—'}
                            </td>
                            <td className="py-3.5 px-4 font-mono text-xs tabular-nums">
                              {customer.wishlistProductIds.length}
                            </td>
                            <td className="py-3.5 px-4 font-mono text-xs tabular-nums">
                              {statsRow.count}
                            </td>
                            <td className="py-3.5 px-6 text-right font-mono text-xs font-semibold tabular-nums">
                              {formatMoney(statsRow.spentCents, currency)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>
            </section>
          )}

          {activeTab === 'system' && (
            <section className="space-y-6 max-w-3xl">
              <div>
                <h2 className="font-display text-2xl font-bold tracking-tight">
                  Storefront mode
                </h2>
                <p className="mt-1 text-sm text-[#5E626A] dark:text-[#9CA3AF]">
                  Switch between Live, Testing, and Maintenance modes. Changes sync immediately to all visitors and are enforced in Firestore security rules.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {(
                  [
                    {
                      id: 'live',
                      title: 'Live',
                      desc: 'Open to all shoppers with full checkout and live inventory.',
                      icon: Radio,
                      activeBorder: 'border-emerald-600 dark:border-emerald-400',
                      activeIcon: 'text-emerald-600 dark:text-emerald-400',
                    },
                    {
                      id: 'testing',
                      title: 'Testing mode',
                      desc: 'Shows a Testing Mode banner across the storefront while QA checkout stays open.',
                      icon: FlaskConical,
                      activeBorder: 'border-amber-600 dark:border-amber-400',
                      activeIcon: 'text-amber-600 dark:text-amber-400',
                    },
                    {
                      id: 'maintenance',
                      title: 'Maintenance mode',
                      desc: 'Displays a maintenance screen to non-admin visitors and blocks public checkout.',
                      icon: Wrench,
                      activeBorder: 'border-rose-600 dark:border-rose-400',
                      activeIcon: 'text-rose-600 dark:text-rose-400',
                    },
                  ] as const
                ).map((option) => {
                  const Icon = option.icon;
                  const active = draftMode === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => setDraftMode(option.id)}
                      className={`text-left p-5 rounded-xl border bg-white dark:bg-[#16181D] transition-all cursor-pointer space-y-2.5 ${
                        active
                          ? `${option.activeBorder} ring-2 ring-black/5 dark:ring-white/5`
                          : 'border-[#E5E5E0] dark:border-[#262A33] hover:border-[#B8B8B0] dark:hover:border-[#3A404E]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <Icon
                          className={`w-5 h-5 ${
                            active ? option.activeIcon : 'text-[#7A7F87] dark:text-[#8E95A2]'
                          }`}
                          aria-hidden="true"
                        />
                        {storefrontSettings.mode === option.id && (
                          <span className="text-[10px] font-mono uppercase tracking-wider font-semibold text-[#5E626A] dark:text-[#9CA3AF]">
                            Active
                          </span>
                        )}
                      </div>
                      <h3 className="font-display text-sm font-bold">{option.title}</h3>
                      <p className="text-xs text-[#5E626A] dark:text-[#9CA3AF] leading-relaxed">
                        {option.desc}
                      </p>
                    </button>
                  );
                })}
              </div>

              <div className="bg-white dark:bg-[#16181D] border border-[#E5E5E0] dark:border-[#262A33] rounded-xl p-6 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="storefront-mode-message"
                    className="text-xs font-semibold text-[#141517] dark:text-[#F3F4F6]"
                  >
                    Custom notice message (shown in Testing or Maintenance mode)
                  </label>
                  <span className="font-mono text-[11px] text-[#7A7F87] tabular-nums">
                    {draftModeMessage.length}/240
                  </span>
                </div>
                <textarea
                  id="storefront-mode-message"
                  rows={3}
                  maxLength={240}
                  value={draftModeMessage}
                  onChange={(e) => setDraftModeMessage(e.target.value)}
                  placeholder="Optional message for shoppers (e.g. Scheduled inventory update — back online at 14:00 CET.)"
                  className="w-full p-3 rounded-lg border border-[#DCDCD6] dark:border-[#2B303B] bg-[#F6F6F3] dark:bg-[#191C23] text-sm text-[#141517] dark:text-[#F3F4F6] resize-none focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                />

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#EFEFEA] dark:border-[#232730]">
                  <p className="text-xs text-[#5E626A] dark:text-[#9CA3AF]">
                    {storefrontSettings.updatedAt
                      ? `Last updated by ${storefrontSettings.updatedBy} on ${storefrontSettings.updatedAt.toLocaleString()}`
                      : 'Default mode: Live (no overrides saved yet)'}
                  </p>
                  <button
                    type="button"
                    disabled={savingSettings}
                    onClick={async () => {
                      setSavingSettings(true);
                      try {
                        await onSaveStorefrontSettings(draftMode, draftModeMessage);
                      } finally {
                        setSavingSettings(false);
                      }
                    }}
                    className="h-10 px-5 rounded-lg bg-[#141517] text-white dark:bg-amber-500 dark:text-[#111317] text-xs font-semibold hover:opacity-90 disabled:opacity-50 cursor-pointer"
                  >
                    {savingSettings ? 'Saving...' : 'Save storefront mode'}
                  </button>
                </div>
              </div>
            </section>
          )}
        </main>
      </div>

      <AdminProductModal
        open={productModalOpen}
        editingProduct={editingProduct}
        currentStock={editingProduct ? getStock(editingProduct) : 12}
        currentWarehouse={editingProduct ? getWarehouse(editingProduct) : 'EU-MIL-01'}
        currentThreshold={editingProduct ? getThreshold(editingProduct) : 4}
        onClose={() => setProductModalOpen(false)}
        onSave={onSaveProduct}
      />
    </div>
  );
}
