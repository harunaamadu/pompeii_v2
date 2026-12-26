import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, FlaskConical, Wrench } from 'lucide-react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { AdminDashboard } from './components/AdminDashboard';
import { AmazonMenuDrawer } from './components/AmazonMenuDrawer';
import { CartCheckoutDrawer } from './components/CartCheckoutDrawer';
import { GiftCardsPage } from './components/GiftCardsPage';
import { Header, type InfoModalType } from './components/Header';
import { HeroCarousel } from './components/HeroCarousel';
import { InfoModal } from './components/InfoModal';
import { MaintenanceScreen } from './components/MaintenanceScreen';
import { OrdersDrawer } from './components/OrdersDrawer';
import { ProductPage } from './components/ProductPage';
import {
  DeliveryTrustBanner,
  DualEditorialSplit,
  DualPromoBanners,
  NewsletterBanner,
  QuickDealsStrip,
  ShopByCategoriesSection,
  StoreFooter,
} from './components/PromoSections';
import { RegistryPage } from './components/RegistryPage';
import { ShelfProductCard } from './components/ShelfProductCard';
import {
  ShopPage,
  type AvailabilityFilter,
  type ShopFilterState,
  type ShopSortOption,
} from './components/ShopPage';
import { ToastContainer, type ToastItem, type ToastVariant } from './components/ToastContainer';
import { WishlistDrawer } from './components/WishlistDrawer';
import { useSectionReveal } from './hooks/useSectionReveal';
import {
  CATALOG_PRODUCTS,
  getPersonalizedRecommendations,
} from './data/catalog';
import {
  auth,
  isUserAdmin,
  signInWithGoogle,
  signOutUser,
  testConnection,
} from './lib/firebase';
import {
  DEFAULT_STOREFRONT_SETTINGS,
  deleteProductAdmin,
  fetchCustomersAdmin,
  fetchOrders,
  loadOrCreateUserProfile,
  patchUserProfile,
  saveProductAdmin,
  seedCatalogAndInventory,
  submitAtomicOrder,
  subscribeInventory,
  subscribeProducts,
  subscribeStorefrontSettings,
  updateInventoryStock,
  updateOrderStatus,
  updateStorefrontSettings,
} from './services/firestoreStore';
import {
  deleteReview,
  fetchAllReviewsAdmin,
  setReviewStatusAdmin,
} from './services/reviewsService';
import type {
  CartItem,
  CheckoutFormInput,
  CurrencyCode,
  InventoryRecord,
  LanguageCode,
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
} from './types/store';

type AppPage = 'home' | 'shop' | 'product' | 'gift-cards' | 'registry';

const DEFAULT_SHOP_FILTERS: ShopFilterState = {
  category: 'All',
  searchQuery: '',
  availability: 'all',
  sortBy: 'featured',
  minPrice: null,
  maxPrice: null,
  minRating: 0,
  warehouse: 'ALL',
  selectedTags: [],
};

const VALID_CATEGORIES = new Set<ProductCategory>(['Audio', 'Lighting', 'Kitchen', 'Workspace']);
const VALID_AVAIL = new Set<AvailabilityFilter>(['all', 'in-stock', 'low-stock', 'deals']);
const VALID_SORTS = new Set<ShopSortOption>([
  'featured',
  'price-asc',
  'price-desc',
  'rating',
  'reviews',
  'discount',
]);

function parseCurrentRoute(): {
  page: AppPage;
  productId: string | null;
  admin: boolean;
  filters: ShopFilterState;
} {
  const path = window.location.pathname.replace(/\/+$/, '') || '/';
  const params = new URLSearchParams(window.location.search);

  const catRaw = params.get('category');
  const category: 'All' | ProductCategory =
    catRaw && VALID_CATEGORIES.has(catRaw as ProductCategory)
      ? (catRaw as ProductCategory)
      : 'All';
  const availRaw = params.get('availability') as AvailabilityFilter | null;
  const availability: AvailabilityFilter =
    params.get('deals') === '1'
      ? 'deals'
      : availRaw && VALID_AVAIL.has(availRaw)
        ? availRaw
        : 'all';
  const sortRaw = params.get('sort') as ShopSortOption | null;
  const sortBy: ShopSortOption = sortRaw && VALID_SORTS.has(sortRaw) ? sortRaw : 'featured';
  const minRaw = params.get('min');
  const maxRaw = params.get('max');
  const ratingRaw = params.get('rating');
  const tagsRaw = params.get('tags');

  const filters: ShopFilterState = {
    category,
    searchQuery: params.get('q') ?? '',
    availability,
    sortBy,
    minPrice: minRaw !== null && minRaw !== '' && Number.isFinite(Number(minRaw)) ? Number(minRaw) : null,
    maxPrice: maxRaw !== null && maxRaw !== '' && Number.isFinite(Number(maxRaw)) ? Number(maxRaw) : null,
    minRating: ratingRaw !== null && Number.isFinite(Number(ratingRaw)) ? Number(ratingRaw) : 0,
    warehouse: params.get('hub') || 'ALL',
    selectedTags: tagsRaw ? tagsRaw.split(',').filter(Boolean) : [],
  };

  if (path === '/admin') {
    return { page: 'home', productId: null, admin: true, filters };
  }
  if (path === '/gift-cards') {
    return { page: 'gift-cards', productId: null, admin: false, filters };
  }
  if (path === '/registry') {
    return { page: 'registry', productId: null, admin: false, filters };
  }
  if (path === '/shop') {
    return { page: 'shop', productId: null, admin: false, filters };
  }
  if (path.startsWith('/product/')) {
    const id = decodeURIComponent(path.slice('/product/'.length)).trim();
    if (id) return { page: 'product', productId: id, admin: false, filters };
  }
  return { page: 'home', productId: null, admin: false, filters };
}

function buildShopUrl(filters: ShopFilterState): string {
  const params = new URLSearchParams();
  if (filters.category !== 'All') params.set('category', filters.category);
  if (filters.searchQuery.trim()) params.set('q', filters.searchQuery.trim());
  if (filters.availability !== 'all') params.set('availability', filters.availability);
  if (filters.sortBy !== 'featured') params.set('sort', filters.sortBy);
  if (filters.minPrice !== null) params.set('min', String(filters.minPrice));
  if (filters.maxPrice !== null) params.set('max', String(filters.maxPrice));
  if (filters.minRating > 0) params.set('rating', String(filters.minRating));
  if (filters.warehouse !== 'ALL') params.set('hub', filters.warehouse);
  if (filters.selectedTags.length > 0) params.set('tags', filters.selectedTags.join(','));
  const qs = params.toString();
  return qs ? `/shop?${qs}` : '/shop';
}

const STORAGE_CART_KEY = 'pompeii-cart-v1';
const STORAGE_RECENT_KEY = 'pompeii-recent-v1';
const STORAGE_WISHLIST_KEY = 'pompeii-wishlist-v1';
const STORAGE_THEME_KEY = 'pompeii-theme';
const STORAGE_LOCATION_KEY = 'pompeii-location-v1';
const STORAGE_CURRENCY_KEY = 'pompeii-currency-v1';
const STORAGE_LANGUAGE_KEY = 'pompeii-language-v1';

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [theme, setTheme] = useState<ThemeMode>(() =>
    document.documentElement.classList.contains('dark') ? 'dark' : 'light',
  );
  const [currency, setCurrency] = useState<CurrencyCode>(() =>
    readStorage<CurrencyCode>(STORAGE_CURRENCY_KEY, 'USD'),
  );
  const [language, setLanguage] = useState<LanguageCode>(() =>
    readStorage<LanguageCode>(STORAGE_LANGUAGE_KEY, 'ENG'),
  );
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [profile, setProfile] = useState<UserProfileRecord | null>(null);

  const [firestoreProducts, setFirestoreProducts] = useState<Product[]>([]);
  const [syncedProductCount, setSyncedProductCount] = useState(0);
  const [inventoryRecords, setInventoryRecords] = useState<Record<string, InventoryRecord>>({});
  const [syncedDocCount, setSyncedDocCount] = useState(0);
  const [liveSyncState, setLiveSyncState] = useState<'connecting' | 'live' | 'catalog'>('connecting');

  const initialRoute = useMemo(() => parseCurrentRoute(), []);
  const [currentPage, setCurrentPage] = useState<AppPage>(initialRoute.page);
  const [activeProductId, setActiveProductId] = useState<string | null>(initialRoute.productId);
  const [shopFilters, setShopFilters] = useState<ShopFilterState>(initialRoute.filters);

  const [cartItems, setCartItems] = useState<CartItem[]>(() =>
    readStorage<CartItem[]>(STORAGE_CART_KEY, []),
  );
  const [recentIds, setRecentIds] = useState<string[]>(() =>
    readStorage<string[]>(STORAGE_RECENT_KEY, []),
  );
  const [wishlistIds, setWishlistIds] = useState<string[]>(() =>
    readStorage<string[]>(STORAGE_WISHLIST_KEY, []),
  );

  const [cartOpen, setCartOpen] = useState(false);
  const [wishlistOpen, setWishlistOpen] = useState(false);
  const [ordersOpen, setOrdersOpen] = useState(false);
  const [adminViewOpen, setAdminViewOpen] = useState(initialRoute.admin);
  const [menuOpen, setMenuOpen] = useState(false);
  const [infoModal, setInfoModal] = useState<InfoModalType>(null);
  const [deliveryLocation, setDeliveryLocation] = useState<{ city: string; postalCode: string }>(
    () => readStorage(STORAGE_LOCATION_KEY, { city: 'Milan', postalCode: '20121' }),
  );
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [adminReviews, setAdminReviews] = useState<ProductReview[]>([]);
  const [adminReviewsLoading, setAdminReviewsLoading] = useState(false);
  const [customers, setCustomers] = useState<UserProfileRecord[]>([]);
  const [customersLoading, setCustomersLoading] = useState(false);
  const [storefrontSettings, setStorefrontSettings] = useState<StorefrontSettings>(
    DEFAULT_STOREFRONT_SETTINGS,
  );
  const [lastOrder, setLastOrder] = useState<OrderRecord | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const toastTimersRef = useRef<
    Map<string, { timerId?: number; remainingMs: number; startedAt: number }>
  >(new Map());
  const toastExitTimersRef = useRef<Map<string, number>>(new Map());
  const recommendedSectionRef = useRef<HTMLElement | null>(null);
  const storefrontRef = useRef<HTMLDivElement | null>(null);

  const admin = isUserAdmin(user);

  useSectionReveal(storefrontRef, `${currentPage}:${activeProductId ?? ''}`);

  const dismissToast = useCallback((id: string) => {
    const entry = toastTimersRef.current.get(id);
    if (entry?.timerId !== undefined) {
      window.clearTimeout(entry.timerId);
    }
    toastTimersRef.current.delete(id);

    if (toastExitTimersRef.current.has(id)) return;

    setToasts((prev) =>
      prev.map((item) => (item.id === id ? { ...item, exiting: true } : item)),
    );

    const exitTimer = window.setTimeout(() => {
      toastExitTimersRef.current.delete(id);
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 220);
    toastExitTimersRef.current.set(id, exitTimer);
  }, []);

  const pauseToast = useCallback((id: string) => {
    const entry = toastTimersRef.current.get(id);
    if (!entry || entry.timerId === undefined) return;
    window.clearTimeout(entry.timerId);
    const elapsed = Date.now() - entry.startedAt;
    toastTimersRef.current.set(id, {
      timerId: undefined,
      remainingMs: Math.max(0, entry.remainingMs - elapsed),
      startedAt: Date.now(),
    });
  }, []);

  const resumeToast = useCallback(
    (id: string) => {
      const entry = toastTimersRef.current.get(id);
      if (!entry || entry.timerId !== undefined) return;
      const remaining = entry.remainingMs;
      if (remaining <= 50) {
        dismissToast(id);
        return;
      }
      const timerId = window.setTimeout(() => {
        dismissToast(id);
      }, remaining);
      toastTimersRef.current.set(id, {
        timerId,
        remainingMs: remaining,
        startedAt: Date.now(),
      });
    },
    [dismissToast],
  );

  const showToast = useCallback(
    (
      message: string,
      variant: ToastVariant = 'info',
      action?: { label: string; onClick: () => void },
    ) => {
      const durationMs = 3600;
      const id = `t_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => {
        if (prev.length >= 3) {
          const evicted = prev.slice(0, prev.length - 2);
          evicted.forEach((old) => {
            const oldEntry = toastTimersRef.current.get(old.id);
            if (oldEntry?.timerId !== undefined) {
              window.clearTimeout(oldEntry.timerId);
            }
            toastTimersRef.current.delete(old.id);
            const oldExit = toastExitTimersRef.current.get(old.id);
            if (oldExit !== undefined) {
              window.clearTimeout(oldExit);
              toastExitTimersRef.current.delete(old.id);
            }
          });
        }
        return [
          ...prev.slice(-2),
          {
            id,
            message,
            variant,
            durationMs,
            actionLabel: action?.label,
            onAction: action?.onClick,
          },
        ];
      });
      const timerId = window.setTimeout(() => {
        dismissToast(id);
      }, durationMs);
      toastTimersRef.current.set(id, {
        timerId,
        remainingMs: durationMs,
        startedAt: Date.now(),
      });
    },
    [dismissToast],
  );

  useEffect(() => {
    const timers = toastTimersRef.current;
    const exitTimers = toastExitTimersRef.current;
    return () => {
      timers.forEach((entry) => {
        if (entry.timerId !== undefined) {
          window.clearTimeout(entry.timerId);
        }
      });
      timers.clear();
      exitTimers.forEach((t) => window.clearTimeout(t));
      exitTimers.clear();
    };
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      localStorage.setItem(STORAGE_THEME_KEY, theme);
    } catch {
      // Ignore
    }
  }, [theme]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_CURRENCY_KEY, JSON.stringify(currency));
    } catch {
      // Ignore
    }
  }, [currency]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_LANGUAGE_KEY, JSON.stringify(language));
    } catch {
      // Ignore
    }
  }, [language]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_CART_KEY, JSON.stringify(cartItems));
    } catch {
      // Ignore
    }
  }, [cartItems]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_RECENT_KEY, JSON.stringify(recentIds.slice(0, 10)));
    } catch {
      // Ignore
    }
  }, [recentIds]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_WISHLIST_KEY, JSON.stringify(wishlistIds.slice(0, 25)));
    } catch {
      // Ignore
    }
  }, [wishlistIds]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_LOCATION_KEY, JSON.stringify(deliveryLocation));
    } catch {
      // Ignore
    }
  }, [deliveryLocation]);

  useEffect(() => {
    void testConnection();
    const unsubAuth = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return unsubAuth;
  }, []);

  useEffect(() => {
    const unsub = subscribeInventory(
      (records, count) => {
        setInventoryRecords(records);
        setSyncedDocCount(count);
        setLiveSyncState(count > 0 ? 'live' : 'catalog');
      },
      () => {
        setLiveSyncState('catalog');
      },
    );
    return unsub;
  }, []);

  useEffect(() => {
    if (!authReady) return;
    const unsub = subscribeProducts(
      admin,
      (items, count) => {
        setFirestoreProducts(items);
        setSyncedProductCount(count);
      },
      () => {
        // Fallback smoothly to bundled catalog when unavailable
      },
    );
    return unsub;
  }, [authReady, admin]);

  useEffect(() => {
    const onPopState = () => {
      const next = parseCurrentRoute();
      setCurrentPage(next.page);
      setActiveProductId(next.productId);
      setShopFilters(next.filters);
      setAdminViewOpen(next.admin && admin);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [admin]);

  useEffect(() => {
    if (authReady && !admin && adminViewOpen) {
      setAdminViewOpen(false);
      setCustomers([]);
      if (window.location.pathname === '/admin') {
        window.history.replaceState({}, '', '/');
      }
    }
  }, [authReady, admin, adminViewOpen]);

  useEffect(() => {
    const unsubscribe = subscribeStorefrontSettings((settings) => {
      setStorefrontSettings(settings);
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!authReady || !user) {
      setProfile(null);
      return;
    }
    let cancelled = false;
    void loadOrCreateUserProfile()
      .then((loaded) => {
        if (cancelled || !loaded) return;
        setProfile(loaded);
        if (loaded.wishlistProductIds.length > 0) {
          setWishlistIds((prev) =>
            Array.from(new Set([...loaded.wishlistProductIds, ...prev])).slice(0, 25),
          );
        }
        if (loaded.recentProductIds.length > 0) {
          setRecentIds((prev) =>
            Array.from(new Set([...loaded.recentProductIds, ...prev])).slice(0, 10),
          );
        }
        if (loaded.themePreference === 'dark' || loaded.themePreference === 'light') {
          setTheme(loaded.themePreference);
        }
        if (loaded.defaultCity && loaded.defaultPostalCode) {
          setDeliveryLocation({
            city: loaded.defaultCity,
            postalCode: loaded.defaultPostalCode,
          });
        }
      })
      .catch(() => {
        // Non-blocking
      });
    return () => {
      cancelled = true;
    };
  }, [authReady, user]);

  const refreshOrders = useCallback(async () => {
    if (!user) return;
    setOrdersLoading(true);
    try {
      const list = await fetchOrders(admin);
      setOrders(list);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to load orders.', 'error');
    } finally {
      setOrdersLoading(false);
    }
  }, [user, admin, showToast]);

  const refreshCustomers = useCallback(async () => {
    if (!user || !admin) return;
    setCustomersLoading(true);
    try {
      const list = await fetchCustomersAdmin();
      setCustomers(list);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to load customers.', 'error');
    } finally {
      setCustomersLoading(false);
    }
  }, [user, admin, showToast]);

  const refreshAdminReviews = useCallback(async () => {
    if (!user || !admin) return;
    setAdminReviewsLoading(true);
    try {
      const list = await fetchAllReviewsAdmin();
      setAdminReviews(list);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to load reviews.', 'error');
    } finally {
      setAdminReviewsLoading(false);
    }
  }, [user, admin, showToast]);

  const refreshAdminData = useCallback(() => {
    void refreshOrders();
    void refreshCustomers();
    void refreshAdminReviews();
  }, [refreshOrders, refreshCustomers, refreshAdminReviews]);

  useEffect(() => {
    if ((ordersOpen || adminViewOpen) && user) {
      void refreshOrders();
    }
    if (adminViewOpen && admin) {
      void refreshCustomers();
      void refreshAdminReviews();
    }
  }, [ordersOpen, adminViewOpen, user, admin, refreshOrders, refreshCustomers, refreshAdminReviews]);

  const allProducts = useMemo(() => {
    if (syncedProductCount === 0) {
      return CATALOG_PRODUCTS;
    }
    const seedOrder = new Map(CATALOG_PRODUCTS.map((p, idx) => [p.id, idx]));
    const seedById = new Map(CATALOG_PRODUCTS.map((p) => [p.id, p]));
    return firestoreProducts
      .map((p) => {
        const seed = seedById.get(p.id);
        const inv = inventoryRecords[p.id];
        return {
          ...p,
          defaultStock: inv?.stock ?? seed?.defaultStock ?? p.defaultStock,
          warehouseCode: inv?.warehouseCode ?? seed?.warehouseCode ?? p.warehouseCode,
          lowStockThreshold: inv?.lowStockThreshold ?? seed?.lowStockThreshold ?? p.lowStockThreshold,
        };
      })
      .sort((a, b) => {
        const oa = seedOrder.has(a.id) ? seedOrder.get(a.id)! : 1000;
        const ob = seedOrder.has(b.id) ? seedOrder.get(b.id)! : 1000;
        if (oa !== ob) return oa - ob;
        return Number(b.featured) - Number(a.featured) || a.name.localeCompare(b.name);
      });
  }, [syncedProductCount, firestoreProducts, inventoryRecords]);

  const storefrontProducts = useMemo(
    () => allProducts.filter((p) => p.active),
    [allProducts],
  );

  const inventoryCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const product of allProducts) {
      map[product.id] = inventoryRecords[product.id]?.stock ?? product.defaultStock;
    }
    return map;
  }, [allProducts, inventoryRecords]);

  const inventoryThresholds = useMemo(() => {
    const map: Record<string, number> = {};
    for (const product of allProducts) {
      map[product.id] =
        inventoryRecords[product.id]?.lowStockThreshold ?? product.lowStockThreshold;
    }
    return map;
  }, [allProducts, inventoryRecords]);

  const totalUnitsInStock = useMemo(
    () => storefrontProducts.reduce((sum, p) => sum + (inventoryCounts[p.id] ?? 0), 0),
    [storefrontProducts, inventoryCounts],
  );

  const lowStockCount = useMemo(
    () =>
      storefrontProducts.filter((p) => {
        const s = inventoryCounts[p.id] ?? 0;
        return s > 0 && s <= (inventoryThresholds[p.id] ?? 4);
      }).length,
    [storefrontProducts, inventoryCounts, inventoryThresholds],
  );

  const cartCount = useMemo(
    () => cartItems.reduce((sum, item) => sum + item.quantity, 0),
    [cartItems],
  );

  const activeProduct = useMemo(
    () => (activeProductId ? storefrontProducts.find((p) => p.id === activeProductId) : undefined),
    [storefrontProducts, activeProductId],
  );

  const lastViewedShelf = useMemo(() => {
    const viewed = recentIds
      .map((id) => storefrontProducts.find((p) => p.id === id))
      .filter((p): p is Product => Boolean(p));
    const filler = storefrontProducts.filter((p) => !recentIds.includes(p.id));
    return [...viewed, ...filler].slice(0, 5);
  }, [storefrontProducts, recentIds]);

  const topSellersShelf = useMemo(
    () => [...storefrontProducts].sort((a, b) => b.reviewCount - a.reviewCount).slice(0, 5),
    [storefrontProducts],
  );

  const orderedProductIds = useMemo(() => {
    const ids: string[] = [];
    for (const o of orders) {
      for (const li of o.itemsSummary) ids.push(li.productId);
    }
    return ids;
  }, [orders]);

  const recommendations = useMemo(
    () =>
      getPersonalizedRecommendations(storefrontProducts, {
        recentIds,
        wishlistIds,
        cartIds: cartItems.map((c) => c.productId),
        preferredCategories: profile?.preferredCategories ?? [],
        orderedIds: orderedProductIds,
        inventoryMap: inventoryCounts,
        limit: 5,
      }),
    [storefrontProducts, recentIds, wishlistIds, cartItems, profile?.preferredCategories, orderedProductIds, inventoryCounts],
  );

  const firstName = user?.displayName?.split(' ')[0] || 'Guest';

  const handleToggleTheme = () => {
    const next: ThemeMode = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    showToast(`Switched to ${next} mode.`, 'info');
    if (user) {
      void patchUserProfile({ themePreference: next }).catch(() => {});
    }
  };

  const handleChangeCurrency = (next: CurrencyCode) => {
    setCurrency(next);
    showToast(`Prices updated to ${next}.`, 'info');
  };

  const handleSignIn = async () => {
    try {
      await signInWithGoogle();
      showToast('Signed in to Pompeii.', 'success');
    } catch (err) {
      if (err instanceof Error && !err.message.includes('popup-closed')) {
        showToast('Sign-in was interrupted. Please try again.', 'error');
      }
    }
  };

  const handleSignOut = async () => {
    await signOutUser();
    setOrders([]);
    setCustomers([]);
    setAdminReviews([]);
    setAdminViewOpen(false);
    showToast('Signed out of Pompeii.', 'info');
  };

  const navigateToHome = useCallback(() => {
    setAdminViewOpen(false);
    setCurrentPage('home');
    setActiveProductId(null);
    window.history.pushState({}, '', '/');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const navigateToGiftCards = useCallback(() => {
    setAdminViewOpen(false);
    setCurrentPage('gift-cards');
    setActiveProductId(null);
    window.history.pushState({}, '', '/gift-cards');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const navigateToRegistry = useCallback(() => {
    setAdminViewOpen(false);
    setCurrentPage('registry');
    setActiveProductId(null);
    window.history.pushState({}, '', '/registry');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const navigateToShop = useCallback((nextFilters: ShopFilterState, replace = false) => {
    setAdminViewOpen(false);
    setCurrentPage('shop');
    setActiveProductId(null);
    setShopFilters(nextFilters);
    const url = buildShopUrl(nextFilters);
    if (replace) {
      window.history.replaceState({}, '', url);
    } else {
      window.history.pushState({}, '', url);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  const handleUpdateShopFilters = useCallback(
    (patch: Partial<ShopFilterState>) => {
      setShopFilters((prev) => {
        const next = { ...prev, ...patch };
        window.history.replaceState({}, '', buildShopUrl(next));
        return next;
      });
    },
    [],
  );

  const handleClearShopFilters = useCallback(() => {
    setShopFilters(DEFAULT_SHOP_FILTERS);
    window.history.replaceState({}, '', '/shop');
  }, []);

  const openAdminConsole = useCallback(() => {
    if (!admin) return;
    setAdminViewOpen(true);
    window.history.pushState({}, '', '/admin');
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [admin]);

  const handleInspectProduct = (product: Product) => {
    setAdminViewOpen(false);
    setCurrentPage('product');
    setActiveProductId(product.id);
    window.history.pushState({}, '', `/product/${encodeURIComponent(product.id)}`);
    window.scrollTo({ top: 0, behavior: 'smooth' });

    const nextRecent = [product.id, ...recentIds.filter((id) => id !== product.id)].slice(0, 10);
    setRecentIds(nextRecent);
    if (user) {
      const nextCats = Array.from(
        new Set<ProductCategory>([product.category, ...(profile?.preferredCategories ?? [])]),
      ).slice(0, 5);
      void patchUserProfile({
        recentProductIds: nextRecent,
        preferredCategories: nextCats,
      }).catch(() => {});
    }
  };

  const handleAddToCart = (product: Product, variant?: string, quantity = 1) => {
    const liveStock = inventoryCounts[product.id] ?? 0;
    if (liveStock <= 0) {
      showToast(`${product.name} is currently out of stock.`, 'warning');
      return;
    }

    const totalInCart = cartItems
      .filter((item) => item.productId === product.id)
      .reduce((sum, item) => sum + item.quantity, 0);
    const remaining = liveStock - totalInCart;

    if (remaining <= 0) {
      showToast(
        `Maximum stock reached (${liveStock} available) — ${product.name} was not added to cart.`,
        'warning',
        {
          label: 'View bag',
          onClick: () => setCartOpen(true),
        },
      );
      return;
    }

    const addQty = Math.min(remaining, Math.max(1, quantity));
    const chosenVariant = variant ?? product.variants[0] ?? 'Standard';
    setCartItems((prev) => {
      const existing = prev.find(
        (item) => item.productId === product.id && item.variant === chosenVariant,
      );
      if (existing) {
        return prev.map((item) =>
          item.productId === product.id && item.variant === chosenVariant
            ? { ...item, quantity: item.quantity + addQty }
            : item,
        );
      }
      return [...prev, { productId: product.id, variant: chosenVariant, quantity: addQty }];
    });
    setLastOrder(null);

    if (addQty < quantity) {
      showToast(
        `Only ${addQty} more added — ${product.name} reached max stock (${liveStock} available).`,
        'warning',
        {
          label: 'View bag',
          onClick: () => setCartOpen(true),
        },
      );
      return;
    }

    showToast(`Added ${product.name} to bag.`, 'success', {
      label: 'View bag',
      onClick: () => setCartOpen(true),
    });
  };

  const handleBuyNow = (product: Product, variant: string, quantity: number) => {
    handleAddToCart(product, variant, quantity);
    setCartOpen(true);
  };

  const handleUpdateQty = (productId: string, variant: string, delta: number) => {
    const liveStock = inventoryCounts[productId] ?? 0;
    const product = allProducts.find((p) => p.id === productId);
    if (delta > 0) {
      const totalInCart = cartItems
        .filter((item) => item.productId === productId)
        .reduce((sum, item) => sum + item.quantity, 0);
      if (totalInCart >= liveStock) {
        showToast(
          `Maximum stock reached (${liveStock} available) for ${product?.name ?? 'this item'}.`,
          'warning',
        );
        return;
      }
    }
    setCartItems((prev) => {
      const totalInCart = prev
        .filter((item) => item.productId === productId)
        .reduce((sum, item) => sum + item.quantity, 0);
      return prev
        .map((item) => {
          if (item.productId !== productId || item.variant !== variant) return item;
          const allowedDelta = delta > 0 ? Math.min(delta, Math.max(0, liveStock - totalInCart)) : delta;
          const nextQty = item.quantity + allowedDelta;
          return nextQty <= 0 ? null : { ...item, quantity: nextQty };
        })
        .filter((item): item is CartItem => item !== null);
    });
  };

  const handleRemoveItem = (productId: string, variant: string) => {
    const item = allProducts.find((p) => p.id === productId);
    setCartItems((prev) =>
      prev.filter((entry) => !(entry.productId === productId && entry.variant === variant)),
    );
    showToast(`Removed ${item?.name ?? 'item'} from bag.`, 'info');
  };

  const handleToggleWishlist = (productId: string) => {
    const product = allProducts.find((p) => p.id === productId);
    const exists = wishlistIds.includes(productId);
    const next = exists
      ? wishlistIds.filter((id) => id !== productId)
      : [productId, ...wishlistIds].slice(0, 25);
    setWishlistIds(next);
    showToast(
      exists
        ? `Removed ${product?.name ?? 'item'} from saved items.`
        : `Saved ${product?.name ?? 'item'} to wishlist.`,
      exists ? 'info' : 'success',
      exists ? undefined : { label: 'Open saved', onClick: () => setWishlistOpen(true) },
    );
    if (user) {
      void patchUserProfile({ wishlistProductIds: next }).catch(() => {});
    }
  };

  const handlePlaceOrder = async (form: CheckoutFormInput) => {
    const created = await submitAtomicOrder(cartItems, allProducts, form);
    setLastOrder(created);
    setCartItems([]);
    setOrders((prev) => [created, ...prev]);
    if (user) {
      void patchUserProfile({
        defaultAddress: form.shippingAddress,
        defaultCity: form.city,
        defaultPostalCode: form.postalCode,
        defaultPhone: form.phoneNumber,
      }).catch(() => {});
    }
    showToast(`Order ${created.orderNumber} confirmed.`, 'success', {
      label: 'View orders',
      onClick: () => setOrdersOpen(true),
    });
  };

  const handleSaveStorefrontSettings = async (mode: StorefrontMode, message: string) => {
    try {
      await updateStorefrontSettings(mode, message);
      showToast(
        mode === 'live'
          ? 'Storefront is now Live.'
          : mode === 'testing'
            ? 'Testing mode enabled across the storefront.'
            : 'Maintenance mode enabled — public visitors see the maintenance screen.',
        mode === 'maintenance' ? 'warning' : 'success',
      );
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Unable to update storefront mode.',
        'error',
      );
    }
  };

  const handleUpdateOrderStatus = async (orderId: string, status: OrderStatus) => {
    try {
      await updateOrderStatus(orderId, status);
      setOrders((prev) =>
        prev.map((order) => (order.id === orderId ? { ...order, status } : order)),
      );
      showToast(`Order updated to ${status}.`, status === 'cancelled' ? 'warning' : 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to update order.', 'error');
    }
  };

  const handleSelectCategory = (cat: 'All' | ProductCategory) => {
    navigateToShop({
      ...DEFAULT_SHOP_FILTERS,
      category: cat,
    });
  };

  const handleSelectDeals = () => {
    navigateToShop({
      ...DEFAULT_SHOP_FILTERS,
      availability: 'deals',
      sortBy: 'discount',
    });
  };

  const handleSelectShop = () => {
    navigateToShop(DEFAULT_SHOP_FILTERS);
  };

  const handleViewRecommended = () => {
    if (currentPage !== 'home') {
      navigateToHome();
      window.setTimeout(() => {
        recommendedSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 120);
    } else {
      recommendedSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleUpdateDeliveryLocation = (loc: { city: string; postalCode: string }) => {
    setDeliveryLocation(loc);
    showToast(`Delivery set to ${loc.city} ${loc.postalCode}.`, 'success');
    if (user) {
      void patchUserProfile({
        defaultCity: loc.city,
        defaultPostalCode: loc.postalCode,
      }).catch(() => {});
    }
  };

  if (adminViewOpen && admin) {
    return (
      <>
        <AdminDashboard
          products={allProducts}
          inventoryRecords={inventoryRecords}
          syncedProductCount={syncedProductCount}
          syncedInventoryCount={syncedDocCount}
          orders={orders}
          ordersLoading={ordersLoading}
          reviews={adminReviews}
          reviewsLoading={adminReviewsLoading}
          customers={customers}
          customersLoading={customersLoading}
          storefrontSettings={storefrontSettings}
          currency={currency}
          theme={theme}
          adminEmail={user?.email ?? ''}
          onExit={() => navigateToHome()}
          onToggleTheme={handleToggleTheme}
          onSaveStorefrontSettings={handleSaveStorefrontSettings}
          onRefreshData={refreshAdminData}
          onToggleReviewStatus={async (reviewId, nextStatus) => {
            try {
              await setReviewStatusAdmin(reviewId, nextStatus);
              setAdminReviews((prev) =>
                prev.map((r) => (r.id === reviewId ? { ...r, status: nextStatus } : r)),
              );
              showToast(
                nextStatus === 'hidden' ? 'Review hidden from storefront.' : 'Review published.',
                nextStatus === 'hidden' ? 'warning' : 'success',
              );
            } catch (err) {
              showToast(err instanceof Error ? err.message : 'Unable to update review.', 'error');
            }
          }}
          onDeleteReview={async (reviewId) => {
            try {
              await deleteReview(reviewId);
              setAdminReviews((prev) => prev.filter((r) => r.id !== reviewId));
              showToast('Review permanently removed.', 'warning');
            } catch (err) {
              showToast(err instanceof Error ? err.message : 'Unable to delete review.', 'error');
            }
          }}
          onSyncCatalog={async () => {
            try {
              await seedCatalogAndInventory(CATALOG_PRODUCTS);
              showToast('Live catalog and stock synced to Firestore.', 'success');
            } catch (err) {
              showToast(err instanceof Error ? err.message : 'Sync failed.', 'error');
              throw err;
            }
          }}
          onAdjustStock={async (product, newStock, threshold) => {
            try {
              await updateInventoryStock(product, newStock, threshold);
              showToast(
                `${product.name} stock updated to ${Math.max(0, newStock)}.`,
                'success',
              );
            } catch (err) {
              showToast(err instanceof Error ? err.message : 'Stock update failed.', 'error');
              throw err;
            }
          }}
          onSaveProduct={async (product, initialStock) => {
            try {
              await saveProductAdmin(product, initialStock);
              showToast(`Saved ${product.name} to catalog.`, 'success');
            } catch (err) {
              showToast(err instanceof Error ? err.message : 'Unable to save product.', 'error');
              throw err;
            }
          }}
          onDeleteProduct={async (productId) => {
            try {
              await deleteProductAdmin(productId);
              showToast('Product removed from live catalog.', 'warning');
            } catch (err) {
              showToast(err instanceof Error ? err.message : 'Unable to delete product.', 'error');
              throw err;
            }
          }}
          onUpdateOrderStatus={handleUpdateOrderStatus}
        />
        <ToastContainer
          toasts={toasts}
          onDismiss={dismissToast}
          onPause={pauseToast}
          onResume={resumeToast}
        />
      </>
    );
  }

  if (storefrontSettings.mode === 'maintenance' && !admin) {
    return (
      <>
        <MaintenanceScreen
          message={storefrontSettings.message}
          user={user}
          onSignIn={() => void handleSignIn()}
          onSignOut={() => void handleSignOut()}
        />
        <ToastContainer
          toasts={toasts}
          onDismiss={dismissToast}
          onPause={pauseToast}
          onResume={resumeToast}
        />
      </>
    );
  }

  return (
    <div
      ref={storefrontRef}
      className="min-h-screen flex flex-col bg-white text-[#141517] dark:bg-[#0E0F12] dark:text-[#F3F4F6] transition-colors duration-200"
    >
      {storefrontSettings.mode !== 'live' && (
        <div
          role="status"
          className={`px-4 py-2 text-xs font-medium flex flex-wrap items-center justify-center gap-2 text-center ${
            storefrontSettings.mode === 'maintenance'
              ? 'bg-rose-600 text-white dark:bg-rose-700'
              : 'bg-amber-400 text-[#141517] dark:bg-amber-500 dark:text-[#111317]'
          }`}
        >
          {storefrontSettings.mode === 'maintenance' ? (
            <Wrench className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          ) : (
            <FlaskConical className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          )}
          <span className="font-semibold">
            {storefrontSettings.mode === 'maintenance'
              ? 'Maintenance Mode (Admin Preview)'
              : 'Testing Mode'}
          </span>
          {storefrontSettings.message.trim() && (
            <span className="opacity-90">— {storefrontSettings.message.trim()}</span>
          )}
          {admin && (
            <button
              type="button"
              onClick={openAdminConsole}
              className="underline font-semibold ml-1 cursor-pointer"
            >
              Manage in Admin
            </button>
          )}
        </div>
      )}
      <Header
        currentPage={currentPage}
        activeCategory={shopFilters.category}
        dealsActive={shopFilters.availability === 'deals'}
        searchQuery={shopFilters.searchQuery}
        cartCount={cartCount}
        wishlistCount={wishlistIds.length}
        theme={theme}
        currency={currency}
        language={language}
        user={user}
        isAdmin={admin}
        liveSyncState={liveSyncState}
        deliveryLocation={deliveryLocation}
        onSelectHome={navigateToHome}
        onSelectShop={handleSelectShop}
        onSelectCategory={handleSelectCategory}
        onSelectDeals={handleSelectDeals}
        onSelectGiftCards={navigateToGiftCards}
        onSelectRegistry={navigateToRegistry}
        onOpenInfoModal={setInfoModal}
        onSearchChange={(value) => {
          if (currentPage === 'shop') {
            handleUpdateShopFilters({ searchQuery: value });
          } else {
            setShopFilters((prev) => ({ ...prev, searchQuery: value }));
          }
        }}
        onSearchSubmit={() => {
          const q = shopFilters.searchQuery.trim();
          navigateToShop({ ...DEFAULT_SHOP_FILTERS, searchQuery: q });
          if (q) {
            showToast(`Showing results for "${q}".`, 'info');
          }
        }}
        onToggleTheme={handleToggleTheme}
        onChangeCurrency={handleChangeCurrency}
        onChangeLanguage={(lang) => {
          setLanguage(lang);
          showToast(`Display language set to ${lang}.`, 'info');
        }}
        onUpdateDeliveryLocation={handleUpdateDeliveryLocation}
        onOpenWishlist={() => setWishlistOpen(true)}
        onOpenOrders={() => setOrdersOpen(true)}
        onOpenCart={() => setCartOpen(true)}
        onOpenInventoryManager={openAdminConsole}
        onOpenMenu={() => setMenuOpen(true)}
        onSignIn={() => void handleSignIn()}
        onSignOut={() => void handleSignOut()}
      />

      <main className="flex-1">
        {currentPage === 'home' && (
          <>
            {/* 1. Hero Carousel + Personalization Quick-Access Strip */}
            <HeroCarousel
              products={storefrontProducts}
              currency={currency}
              user={user}
              onInspectProduct={handleInspectProduct}
              onSelectCategory={handleSelectCategory}
              onOpenOrders={() => setOrdersOpen(true)}
              onViewRecommended={handleViewRecommended}
            />

            {/* 2. Shop by categories (4-column vertical cards) */}
            <ShopByCategoriesSection
              products={storefrontProducts}
              onSelectCategory={handleSelectCategory}
            />

            {/* 3. Dual promo banners (Essentials / Deals & Promotions) */}
            <DualPromoBanners
              products={storefrontProducts}
              onSelectCategory={handleSelectCategory}
              onSelectDeals={handleSelectDeals}
            />

            {/* 4. Full-width Delivery & Trust Banner */}
            <DeliveryTrustBanner
              totalUnitsInStock={totalUnitsInStock}
              lowStockCount={lowStockCount}
              onExplore={handleSelectShop}
            />

            {/* 5. Last viewed 5-column product shelf */}
            <section className="max-w-[1280px] mx-auto px-4 sm:px-6 pt-12">
              <div className="flex items-center justify-between gap-4 mb-5">
                <h2 className="font-display text-lg font-bold text-[#141517] dark:text-[#F3F4F6]">
                  Last viewed
                </h2>
                <button
                  type="button"
                  onClick={handleSelectShop}
                  className="inline-flex items-center gap-2 text-xs font-medium text-[#141517] dark:text-[#E5E7EB] hover:text-amber-700 dark:hover:text-amber-400 cursor-pointer"
                >
                  <span>See more</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
              <div data-reveal-stagger className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
                {lastViewedShelf.map((product) => (
                  <ShelfProductCard
                    key={`lv-${product.id}`}
                    product={product}
                    currency={currency}
                    stock={inventoryCounts[product.id]}
                    lowStockThreshold={inventoryThresholds[product.id]}
                    shippingCity={deliveryLocation.city}
                    isWishlisted={wishlistIds.includes(product.id)}
                    onInspect={handleInspectProduct}
                    onQuickAdd={(p) => handleAddToCart(p)}
                    onToggleWishlist={handleToggleWishlist}
                  />
                ))}
              </div>
            </section>

            {/* 6. Pompeii Top Sellers 5-column product shelf */}
            <section className="max-w-[1280px] mx-auto px-4 sm:px-6 pt-12">
              <div className="flex items-center justify-between gap-4 mb-5">
                <h2 className="font-display text-lg font-bold text-[#141517] dark:text-[#F3F4F6]">
                  Pompeii Top Sellers
                </h2>
                <button
                  type="button"
                  onClick={() =>
                    navigateToShop({ ...DEFAULT_SHOP_FILTERS, sortBy: 'reviews' })
                  }
                  className="inline-flex items-center gap-2 text-xs font-medium text-[#141517] dark:text-[#E5E7EB] hover:text-amber-700 dark:hover:text-amber-400 cursor-pointer"
                >
                  <span>See more</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
              <div data-reveal-stagger className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
                {topSellersShelf.map((product) => (
                  <ShelfProductCard
                    key={`ts-${product.id}`}
                    product={product}
                    currency={currency}
                    stock={inventoryCounts[product.id]}
                    lowStockThreshold={inventoryThresholds[product.id]}
                    shippingCity={deliveryLocation.city}
                    isWishlisted={wishlistIds.includes(product.id)}
                    onInspect={handleInspectProduct}
                    onQuickAdd={(p) => handleAddToCart(p)}
                    onToggleWishlist={handleToggleWishlist}
                  />
                ))}
              </div>
            </section>

            {/* 7. Dual Editorial Split Banners (Curated for Workspace / Home) */}
            <DualEditorialSplit
              products={storefrontProducts}
              onSelectCategory={handleSelectCategory}
              onInspectProduct={handleInspectProduct}
            />

            {/* 8. Personalized 5-column shelf */}
            <section
              ref={recommendedSectionRef}
              id="recommended"
              className="max-w-[1280px] mx-auto px-4 sm:px-6 pt-12 scroll-mt-28"
            >
              <div className="flex items-center justify-between gap-4 mb-5">
                <h2 className="font-display text-lg font-bold text-[#141517] dark:text-[#F3F4F6]">
                  {firstName}, must-have picks for you
                </h2>
                <button
                  type="button"
                  onClick={handleSelectShop}
                  className="inline-flex items-center gap-2 text-xs font-medium text-[#141517] dark:text-[#E5E7EB] hover:text-amber-700 dark:hover:text-amber-400 cursor-pointer"
                >
                  <span>Explore shop</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
              <div data-reveal-stagger className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
                {recommendations.map(({ product }) => (
                  <ShelfProductCard
                    key={`rec-${product.id}`}
                    product={product}
                    currency={currency}
                    stock={inventoryCounts[product.id]}
                    lowStockThreshold={inventoryThresholds[product.id]}
                    shippingCity={deliveryLocation.city}
                    isWishlisted={wishlistIds.includes(product.id)}
                    onInspect={handleInspectProduct}
                    onQuickAdd={(p) => handleAddToCart(p)}
                    onToggleWishlist={handleToggleWishlist}
                  />
                ))}
              </div>
            </section>

            {/* 9. Quick Deals Carousel Strip */}
            <QuickDealsStrip
              products={storefrontProducts}
              onInspectProduct={handleInspectProduct}
            />
          </>
        )}

        {currentPage === 'shop' && (
          <ShopPage
            products={storefrontProducts}
            currency={currency}
            inventoryCounts={inventoryCounts}
            inventoryThresholds={inventoryThresholds}
            wishlistIds={wishlistIds}
            liveSyncState={liveSyncState}
            filters={shopFilters}
            onUpdateFilters={handleUpdateShopFilters}
            onClearFilters={handleClearShopFilters}
            onGoHome={navigateToHome}
            onInspectProduct={handleInspectProduct}
            onQuickAdd={(p) => handleAddToCart(p)}
            onToggleWishlist={handleToggleWishlist}
          />
        )}

        {currentPage === 'product' && (
          <ProductPage
            product={activeProduct}
            allProducts={storefrontProducts}
            currency={currency}
            inventoryCounts={inventoryCounts}
            inventoryThresholds={inventoryThresholds}
            warehouseCode={
              activeProduct
                ? inventoryRecords[activeProduct.id]?.warehouseCode ?? activeProduct.warehouseCode
                : 'EU-MIL-01'
            }
            shippingCity={deliveryLocation.city}
            wishlistIds={wishlistIds}
            recentIds={recentIds}
            user={user}
            isAdmin={admin}
            onSignIn={() => void handleSignIn()}
            onNotify={showToast}
            onGoHome={navigateToHome}
            onGoShop={(cat) => handleSelectCategory(cat ?? 'All')}
            onInspectProduct={handleInspectProduct}
            onAddToCart={handleAddToCart}
            onBuyNow={handleBuyNow}
            onToggleWishlist={handleToggleWishlist}
          />
        )}

        {currentPage === 'gift-cards' && (
          <GiftCardsPage
            currency={currency}
            userEmail={user?.email}
            userName={user?.displayName}
            onGoHome={navigateToHome}
            onGoShop={handleSelectShop}
            onGoRegistry={navigateToRegistry}
            onNotify={showToast}
          />
        )}

        {currentPage === 'registry' && (
          <RegistryPage
            products={storefrontProducts}
            currency={currency}
            inventoryCounts={inventoryCounts}
            inventoryThresholds={inventoryThresholds}
            shippingCity={deliveryLocation.city}
            wishlistIds={wishlistIds}
            onGoHome={navigateToHome}
            onGoShop={handleSelectShop}
            onGoGiftCards={navigateToGiftCards}
            onInspectProduct={handleInspectProduct}
            onAddToCart={(product) => handleAddToCart(product)}
            onToggleWishlist={handleToggleWishlist}
            onNotify={showToast}
          />
        )}

        {/* Newsletter Banner */}
        <NewsletterBanner onNotify={showToast} />
      </main>

      {/* Structured 4-Column Footer */}
      <StoreFooter
        currency={currency}
        theme={theme}
        isAdmin={admin}
        onSelectCategory={handleSelectCategory}
        onOpenOrders={() => setOrdersOpen(true)}
        onOpenWishlist={() => setWishlistOpen(true)}
        onOpenInventory={openAdminConsole}
        onOpenInfoModal={setInfoModal}
        onSelectGiftCards={navigateToGiftCards}
        onSelectRegistry={navigateToRegistry}
        onChangeCurrency={handleChangeCurrency}
        onToggleTheme={handleToggleTheme}
      />

      <CartCheckoutDrawer
        open={cartOpen}
        cartItems={cartItems}
        products={storefrontProducts}
        inventoryCounts={inventoryCounts}
        user={user}
        defaultAddress={profile?.defaultAddress}
        defaultCity={profile?.defaultCity ?? deliveryLocation.city}
        defaultPostalCode={profile?.defaultPostalCode ?? deliveryLocation.postalCode}
        defaultPhone={profile?.defaultPhone}
        maintenanceMode={storefrontSettings.mode === 'maintenance'}
        lastOrder={lastOrder}
        onClose={() => setCartOpen(false)}
        onUpdateQty={handleUpdateQty}
        onRemoveItem={handleRemoveItem}
        onSignIn={handleSignIn}
        onPlaceOrder={handlePlaceOrder}
        onDismissReceipt={() => setLastOrder(null)}
      />

      <WishlistDrawer
        open={wishlistOpen}
        products={storefrontProducts}
        wishlistIds={wishlistIds}
        inventoryCounts={inventoryCounts}
        inventoryThresholds={inventoryThresholds}
        onClose={() => setWishlistOpen(false)}
        onInspect={handleInspectProduct}
        onAddToCart={(product) => handleAddToCart(product)}
        onRemove={handleToggleWishlist}
      />

      <OrdersDrawer
        open={ordersOpen}
        user={user}
        isAdmin={admin}
        orders={orders}
        loading={ordersLoading}
        onClose={() => setOrdersOpen(false)}
        onSignIn={() => void handleSignIn()}
        onUpdateStatus={handleUpdateOrderStatus}
      />

      <InfoModal
        type={infoModal}
        isAdmin={admin}
        onClose={() => setInfoModal(null)}
        onOpenInventory={openAdminConsole}
      />

      <AmazonMenuDrawer
        open={menuOpen}
        products={storefrontProducts}
        user={user}
        isAdmin={admin}
        theme={theme}
        currency={currency}
        language={language}
        wishlistCount={wishlistIds.length}
        deliveryLocation={deliveryLocation}
        onClose={() => setMenuOpen(false)}
        onSelectCategory={handleSelectCategory}
        onSelectDeals={handleSelectDeals}
        onSelectForYou={handleViewRecommended}
        onInspectProduct={handleInspectProduct}
        onSearchTag={(q) => {
          navigateToShop({ ...DEFAULT_SHOP_FILTERS, searchQuery: q });
        }}
        onOpenWishlist={() => setWishlistOpen(true)}
        onOpenOrders={() => setOrdersOpen(true)}
        onOpenInventoryManager={openAdminConsole}
        onOpenInfoModal={setInfoModal}
        onSelectGiftCards={navigateToGiftCards}
        onSelectRegistry={navigateToRegistry}
        onToggleTheme={handleToggleTheme}
        onChangeCurrency={handleChangeCurrency}
        onChangeLanguage={(lang) => {
          setLanguage(lang);
          showToast(`Display language set to ${lang}.`, 'info');
        }}
        onUpdateDeliveryLocation={handleUpdateDeliveryLocation}
        onSignIn={() => void handleSignIn()}
        onSignOut={() => void handleSignOut()}
      />

      <ToastContainer
        toasts={toasts}
        onDismiss={dismissToast}
        onPause={pauseToast}
        onResume={resumeToast}
      />
    </div>
  );
}
