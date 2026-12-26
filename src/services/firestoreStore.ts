import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { calculateCartTotals, CATALOG_PRODUCTS } from '../data/catalog';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import type {
  CartItem,
  CheckoutFormInput,
  InventoryRecord,
  OrderLineItem,
  OrderRecord,
  OrderStatus,
  Product,
  ProductCategory,
  StorefrontMode,
  StorefrontSettings,
  UserProfileRecord,
} from '../types/store';

function toDate(value: unknown): Date | null {
  if (!value) return null;
  if (value instanceof Date) return value;
  if (typeof value === 'object' && value !== null && 'toDate' in value) {
    const fn = (value as { toDate?: () => Date }).toDate;
    if (typeof fn === 'function') return fn.call(value);
  }
  return null;
}

function clampString(value: string, maxLength: number): string {
  return value.trim().slice(0, maxLength);
}

export function subscribeInventory(
  onData: (records: Record<string, InventoryRecord>, sourceCount: number) => void,
  onError?: (err: unknown) => void,
): Unsubscribe {
  const path = 'inventory';
  const q = query(collection(db, path), where('stock', '>=', 0), limit(50));
  return onSnapshot(
    q,
    (snapshot) => {
      const next: Record<string, InventoryRecord> = {};
      snapshot.forEach((snap) => {
        const d = snap.data();
        next[snap.id] = {
          productId: String(d.productId ?? snap.id),
          sku: String(d.sku ?? ''),
          stock: typeof d.stock === 'number' ? d.stock : 0,
          lowStockThreshold: typeof d.lowStockThreshold === 'number' ? d.lowStockThreshold : 4,
          warehouseCode: String(d.warehouseCode ?? 'EU-MIL-01'),
          lastOrderId: typeof d.lastOrderId === 'string' ? d.lastOrderId : undefined,
          updatedAt: toDate(d.updatedAt),
        };
      });
      onData(next, snapshot.size);
    },
    (error) => {
      if (onError) {
        onError(error);
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    },
  );
}

export async function seedCatalogAndInventory(products: Product[] = CATALOG_PRODUCTS): Promise<void> {
  const batch = writeBatch(db);
  for (const product of products) {
    const productRef = doc(db, 'products', product.id);
    const payload: Record<string, unknown> = {
      id: product.id,
      sku: product.sku,
      name: clampString(product.name, 120),
      category: product.category,
      priceCents: Math.round(product.priceCents),
      summary: clampString(product.summary, 280),
      material: clampString(product.material, 120),
      dimensions: clampString(product.dimensions, 80),
      rating: product.rating,
      reviewCount: product.reviewCount,
      featured: product.featured,
      active: product.active,
      variants: product.variants.slice(0, 5),
      tags: product.tags.slice(0, 6),
      updatedAt: serverTimestamp(),
    };
    if (typeof product.compareAtCents === 'number') {
      payload.compareAtCents = Math.round(product.compareAtCents);
    }
    if (product.imageUrl) {
      payload.imageUrl = clampString(product.imageUrl, 240);
    }
    if (product.svgKey) {
      payload.svgKey = clampString(product.svgKey, 40);
    }
    batch.set(productRef, payload);

    const invRef = doc(db, 'inventory', product.id);
    batch.set(invRef, {
      productId: product.id,
      sku: product.sku,
      stock: Math.max(0, Math.min(100000, Math.round(product.defaultStock))),
      lowStockThreshold: Math.max(1, Math.min(1000, Math.round(product.lowStockThreshold))),
      warehouseCode: product.warehouseCode,
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'products/inventory');
  }
}

export async function updateInventoryStock(
  product: Product,
  newStock: number,
  lowStockThreshold?: number,
): Promise<void> {
  const safeStock = Math.max(0, Math.min(100000, Math.round(newStock)));
  const safeThreshold = Math.max(
    1,
    Math.min(1000, Math.round(lowStockThreshold ?? product.lowStockThreshold)),
  );
  const path = `inventory/${product.id}`;
  const ref = doc(db, 'inventory', product.id);

  try {
    const existing = await getDoc(ref);
    if (!existing.exists()) {
      await setDoc(ref, {
        productId: product.id,
        sku: product.sku,
        stock: safeStock,
        lowStockThreshold: safeThreshold,
        warehouseCode: product.warehouseCode,
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        stock: safeStock,
        lowStockThreshold: safeThreshold,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function submitAtomicOrder(
  cartItems: CartItem[],
  products: Product[],
  form: CheckoutFormInput,
): Promise<OrderRecord> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) {
    throw new Error('Please sign in with a verified Google account to place your order.');
  }
  if (cartItems.length === 0) {
    throw new Error('Your bag is empty.');
  }
  if (cartItems.length > 10) {
    throw new Error('Maximum 10 distinct items per express order.');
  }

  const orderId = `ord_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const orderNumber = `PMP-${String(Date.now()).slice(-6)}`;
  const orderRef = doc(db, 'orders', orderId);

  const productById = new Map(products.map((p) => [p.id, p]));
  const aggregatedQty = new Map<string, number>();
  for (const item of cartItems) {
    aggregatedQty.set(item.productId, (aggregatedQty.get(item.productId) ?? 0) + item.quantity);
  }

  const lineItems: OrderLineItem[] = cartItems.map((item) => {
    const product = productById.get(item.productId);
    if (!product) throw new Error(`Product ${item.productId} is unavailable.`);
    return {
      productId: product.id,
      sku: product.sku,
      name: clampString(product.name, 120),
      variant: clampString(item.variant, 40),
      qty: item.quantity,
      unitPriceCents: product.priceCents,
    };
  });

  const itemCount = lineItems.reduce((sum, li) => sum + li.qty, 0);
  const rawSubtotal = lineItems.reduce((sum, li) => sum + li.qty * li.unitPriceCents, 0);
  const { subtotalCents, shippingCents, taxCents, totalCents } = calculateCartTotals(rawSubtotal);

  const orderPayload = {
    id: orderId,
    orderNumber,
    userId: user.uid,
    customerName: clampString(form.customerName, 100),
    shippingAddress: clampString(form.shippingAddress, 200),
    city: clampString(form.city, 80),
    postalCode: clampString(form.postalCode, 20),
    phoneNumber: clampString(form.phoneNumber, 24),
    paymentMethod: form.paymentMethod,
    status: 'confirmed' as OrderStatus,
    itemsSummary: lineItems,
    itemCount,
    subtotalCents,
    shippingCents,
    taxCents,
    totalCents,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await runTransaction(db, async (tx) => {
      // Phase 1: Read all affected inventory docs
      const uniqueProductIds = Array.from(aggregatedQty.keys());
      const invSnaps = await Promise.all(
        uniqueProductIds.map((pid) => tx.get(doc(db, 'inventory', pid))),
      );

      // Phase 2: Verify live stock sufficiency
      const nextStocks = new Map<string, number>();
      uniqueProductIds.forEach((pid, index) => {
        const snap = invSnaps[index];
        const needed = aggregatedQty.get(pid) ?? 0;
        const product = productById.get(pid);
        if (!snap.exists()) {
          throw new Error(
            `Live inventory for ${product?.name ?? pid} has not been initialized yet. An admin can sync live stock in Inventory Manager.`,
          );
        }
        const currentStock = Number(snap.data().stock ?? 0);
        if (currentStock < needed) {
          throw new Error(
            `${product?.name ?? pid} only has ${currentStock} unit${currentStock === 1 ? '' : 's'} remaining. Please update your bag.`,
          );
        }
        nextStocks.set(pid, currentStock - needed);
      });

      // Phase 3: Atomically create order and decrement inventory docs
      tx.set(orderRef, orderPayload);
      for (const pid of uniqueProductIds) {
        tx.update(doc(db, 'inventory', pid), {
          stock: nextStocks.get(pid)!,
          lastOrderId: orderId,
          updatedAt: serverTimestamp(),
        });
      }
    });
  } catch (error) {
    if (error instanceof Error && (
      error.message.includes('remaining') ||
      error.message.includes('initialized')
    )) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `orders/${orderId}`);
  }

  return {
    id: orderId,
    orderNumber,
    userId: user.uid,
    customerName: orderPayload.customerName,
    shippingAddress: orderPayload.shippingAddress,
    city: orderPayload.city,
    postalCode: orderPayload.postalCode,
    phoneNumber: orderPayload.phoneNumber,
    paymentMethod: orderPayload.paymentMethod,
    status: 'confirmed',
    itemsSummary: lineItems,
    itemCount,
    subtotalCents,
    shippingCents,
    taxCents,
    totalCents,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
}

export async function fetchOrders(isAdmin: boolean): Promise<OrderRecord[]> {
  const uid = auth.currentUser?.uid;
  if (!uid) return [];
  const path = 'orders';
  try {
    const q = isAdmin
      ? query(collection(db, path), limit(40))
      : query(collection(db, path), where('userId', '==', uid), limit(30));
    const snapshot = await getDocs(q);
    const items: OrderRecord[] = [];
    snapshot.forEach((snap) => {
      const d = snap.data();
      items.push({
        id: String(d.id ?? snap.id),
        orderNumber: String(d.orderNumber ?? ''),
        userId: String(d.userId ?? ''),
        customerName: String(d.customerName ?? ''),
        shippingAddress: String(d.shippingAddress ?? ''),
        city: String(d.city ?? ''),
        postalCode: String(d.postalCode ?? ''),
        phoneNumber: typeof d.phoneNumber === 'string' && d.phoneNumber ? d.phoneNumber : undefined,
        paymentMethod: d.paymentMethod === 'cod' ? 'cod' : 'card',
        status: (d.status as OrderStatus) ?? 'confirmed',
        itemsSummary: Array.isArray(d.itemsSummary) ? (d.itemsSummary as OrderLineItem[]) : [],
        itemCount: Number(d.itemCount ?? 0),
        subtotalCents: Number(d.subtotalCents ?? 0),
        shippingCents: Number(d.shippingCents ?? 0),
        taxCents: Number(d.taxCents ?? 0),
        totalCents: Number(d.totalCents ?? 0),
        createdAt: toDate(d.createdAt),
        updatedAt: toDate(d.updatedAt),
      });
    });
    return items.sort(
      (a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0),
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateOrderStatus(orderId: string, status: OrderStatus): Promise<void> {
  const path = `orders/${orderId}`;
  try {
    await updateDoc(doc(db, 'orders', orderId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function loadOrCreateUserProfile(): Promise<UserProfileRecord | null> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return null;
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const d = snap.data();
      return {
        userId: user.uid,
        displayName: String(d.displayName ?? user.displayName ?? ''),
        email: String(d.email ?? user.email ?? ''),
        defaultAddress: typeof d.defaultAddress === 'string' ? d.defaultAddress : undefined,
        defaultCity: typeof d.defaultCity === 'string' ? d.defaultCity : undefined,
        defaultPostalCode: typeof d.defaultPostalCode === 'string' ? d.defaultPostalCode : undefined,
        defaultPhone: typeof d.defaultPhone === 'string' ? d.defaultPhone : undefined,
        preferredCategories: Array.isArray(d.preferredCategories)
          ? (d.preferredCategories as ProductCategory[])
          : [],
        recentProductIds: Array.isArray(d.recentProductIds)
          ? (d.recentProductIds as string[])
          : [],
        wishlistProductIds: Array.isArray(d.wishlistProductIds)
          ? (d.wishlistProductIds as string[])
          : [],
        themePreference:
          d.themePreference === 'dark' || d.themePreference === 'light'
            ? d.themePreference
            : 'system',
      };
    }

    const fresh: UserProfileRecord = {
      userId: user.uid,
      displayName: clampString(user.displayName ?? 'Pompeii Shopper', 100),
      email: clampString(user.email ?? '', 160),
      preferredCategories: [],
      recentProductIds: [],
      wishlistProductIds: [],
      themePreference: 'system',
    };
    await setDoc(ref, {
      ...fresh,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return fresh;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function patchUserProfile(
  partial: Partial<Omit<UserProfileRecord, 'userId' | 'email'>>,
): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return;
  const path = `users/${user.uid}`;
  const updatePayload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (partial.displayName !== undefined) {
    updatePayload.displayName = clampString(partial.displayName, 100);
  }
  if (partial.defaultAddress !== undefined) {
    updatePayload.defaultAddress = clampString(partial.defaultAddress, 200);
  }
  if (partial.defaultCity !== undefined) {
    updatePayload.defaultCity = clampString(partial.defaultCity, 80);
  }
  if (partial.defaultPostalCode !== undefined) {
    updatePayload.defaultPostalCode = clampString(partial.defaultPostalCode, 20);
  }
  if (partial.defaultPhone !== undefined) {
    updatePayload.defaultPhone = clampString(partial.defaultPhone, 24);
  }
  if (partial.preferredCategories !== undefined) {
    updatePayload.preferredCategories = partial.preferredCategories.slice(0, 5);
  }
  if (partial.recentProductIds !== undefined) {
    updatePayload.recentProductIds = partial.recentProductIds.slice(0, 10);
  }
  if (partial.wishlistProductIds !== undefined) {
    updatePayload.wishlistProductIds = partial.wishlistProductIds.slice(0, 25);
  }
  if (partial.themePreference !== undefined) {
    updatePayload.themePreference = partial.themePreference;
  }

  try {
    await updateDoc(doc(db, 'users', user.uid), updatePayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeProducts(
  isAdmin: boolean,
  onData: (products: Product[], sourceCount: number) => void,
  onError?: (err: unknown) => void,
): Unsubscribe {
  const path = 'products';
  const q = isAdmin
    ? query(collection(db, path), limit(50))
    : query(collection(db, path), where('active', '==', true), limit(50));

  return onSnapshot(
    q,
    (snapshot) => {
      const items: Product[] = [];
      snapshot.forEach((snap) => {
        const d = snap.data();
        const category = d.category as ProductCategory;
        if (!['Audio', 'Lighting', 'Kitchen', 'Workspace'].includes(category)) return;
        items.push({
          id: String(d.id ?? snap.id),
          sku: String(d.sku ?? ''),
          name: String(d.name ?? ''),
          category,
          priceCents: Number(d.priceCents ?? 0),
          compareAtCents:
            typeof d.compareAtCents === 'number' ? d.compareAtCents : undefined,
          summary: String(d.summary ?? ''),
          material: String(d.material ?? ''),
          dimensions: String(d.dimensions ?? ''),
          imageUrl: typeof d.imageUrl === 'string' ? d.imageUrl : undefined,
          svgKey:
            d.svgKey === 'cable-dock' ||
            d.svgKey === 'acoustic-stand' ||
            d.svgKey === 'studio-tray'
              ? d.svgKey
              : undefined,
          rating: typeof d.rating === 'number' ? d.rating : 4.8,
          reviewCount: typeof d.reviewCount === 'number' ? d.reviewCount : 0,
          featured: Boolean(d.featured),
          bestSeller: Number(d.reviewCount ?? 0) >= 400,
          active: Boolean(d.active),
          variants:
            Array.isArray(d.variants) && d.variants.length > 0
              ? (d.variants as string[]).slice(0, 5)
              : ['Standard'],
          tags: Array.isArray(d.tags) ? (d.tags as string[]).slice(0, 6) : [],
          defaultStock: 10,
          warehouseCode: 'EU-MIL-01',
          lowStockThreshold: 4,
        });
      });
      onData(items, snapshot.size);
    },
    (error) => {
      if (onError) {
        onError(error);
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    },
  );
}

export async function saveProductAdmin(
  product: Product,
  initialStock?: number,
): Promise<void> {
  const safeId = product.id.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '-').slice(0, 64);
  const safeSku = product.sku.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '-').slice(0, 32);
  const safeWarehouse = product.warehouseCode.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '-').slice(0, 24) || 'EU-MIL-01';
  const safePrice = Math.max(100, Math.min(50000000, Math.round(product.priceCents)));

  const payload: Record<string, unknown> = {
    id: safeId,
    sku: safeSku,
    name: clampString(product.name, 120),
    category: product.category,
    priceCents: safePrice,
    summary: clampString(product.summary, 280),
    material: clampString(product.material, 120),
    dimensions: clampString(product.dimensions, 80),
    rating: Math.max(0, Math.min(5, Number(product.rating || 4.8))),
    reviewCount: Math.max(0, Math.round(Number(product.reviewCount || 0))),
    featured: Boolean(product.featured),
    active: Boolean(product.active),
    variants: product.variants.filter(Boolean).slice(0, 5),
    tags: product.tags.filter(Boolean).slice(0, 6),
    updatedAt: serverTimestamp(),
  };

  if (typeof product.compareAtCents === 'number' && product.compareAtCents >= safePrice) {
    payload.compareAtCents = Math.min(50000000, Math.round(product.compareAtCents));
  }
  if (product.imageUrl?.trim()) {
    payload.imageUrl = clampString(product.imageUrl, 240);
  }
  if (product.svgKey) {
    payload.svgKey = product.svgKey;
  }

  try {
    const productRef = doc(db, 'products', safeId);
    await setDoc(productRef, payload);

    const invRef = doc(db, 'inventory', safeId);
    const invSnap = await getDoc(invRef);
    if (!invSnap.exists()) {
      await setDoc(invRef, {
        productId: safeId,
        sku: safeSku,
        stock: Math.max(0, Math.min(100000, Math.round(initialStock ?? product.defaultStock))),
        lowStockThreshold: Math.max(1, Math.min(1000, Math.round(product.lowStockThreshold || 4))),
        warehouseCode: safeWarehouse,
        updatedAt: serverTimestamp(),
      });
    } else if (typeof initialStock === 'number') {
      await updateDoc(invRef, {
        stock: Math.max(0, Math.min(100000, Math.round(initialStock))),
        lowStockThreshold: Math.max(1, Math.min(1000, Math.round(product.lowStockThreshold || 4))),
        warehouseCode: safeWarehouse,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `products/${safeId}`);
  }
}

export async function deleteProductAdmin(productId: string): Promise<void> {
  const path = `products/${productId}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'products', productId));
    batch.delete(doc(db, 'inventory', productId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchCustomersAdmin(): Promise<UserProfileRecord[]> {
  const path = 'users';
  try {
    const q = query(collection(db, path), limit(50));
    const snapshot = await getDocs(q);
    const rows: UserProfileRecord[] = [];
    snapshot.forEach((snap) => {
      const d = snap.data();
      rows.push({
        userId: String(d.userId ?? snap.id),
        displayName: String(d.displayName ?? 'Shopper'),
        email: String(d.email ?? ''),
        defaultAddress: typeof d.defaultAddress === 'string' ? d.defaultAddress : undefined,
        defaultCity: typeof d.defaultCity === 'string' ? d.defaultCity : undefined,
        defaultPostalCode: typeof d.defaultPostalCode === 'string' ? d.defaultPostalCode : undefined,
        defaultPhone: typeof d.defaultPhone === 'string' ? d.defaultPhone : undefined,
        preferredCategories: Array.isArray(d.preferredCategories)
          ? (d.preferredCategories as ProductCategory[])
          : [],
        recentProductIds: Array.isArray(d.recentProductIds)
          ? (d.recentProductIds as string[])
          : [],
        wishlistProductIds: Array.isArray(d.wishlistProductIds)
          ? (d.wishlistProductIds as string[])
          : [],
        themePreference:
          d.themePreference === 'dark' || d.themePreference === 'light'
            ? d.themePreference
            : 'system',
      });
    });
    return rows;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export const DEFAULT_STOREFRONT_SETTINGS: StorefrontSettings = {
  mode: 'live',
  message: '',
  updatedBy: '',
  updatedAt: null,
};

export function subscribeStorefrontSettings(
  onData: (settings: StorefrontSettings) => void,
): Unsubscribe {
  const ref = doc(db, 'settings', 'storefront');
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onData(DEFAULT_STOREFRONT_SETTINGS);
        return;
      }
      const d = snap.data();
      const rawMode = d.mode;
      const mode: StorefrontMode =
        rawMode === 'testing' || rawMode === 'maintenance' ? rawMode : 'live';
      onData({
        mode,
        message: typeof d.message === 'string' ? d.message : '',
        updatedBy: typeof d.updatedBy === 'string' ? d.updatedBy : '',
        updatedAt: toDate(d.updatedAt),
      });
    },
    () => {
      onData(DEFAULT_STOREFRONT_SETTINGS);
    },
  );
}

export async function updateStorefrontSettings(
  mode: StorefrontMode,
  message: string,
): Promise<void> {
  const user = auth.currentUser;
  if (!user?.emailVerified || !user.email) {
    throw new Error('Only a verified administrator can update storefront mode.');
  }
  const path = 'settings/storefront';
  try {
    await setDoc(doc(db, 'settings', 'storefront'), {
      mode,
      message: clampString(message, 240),
      updatedBy: clampString(user.email, 160),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
