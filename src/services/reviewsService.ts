import {
  collection,
  deleteDoc,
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
  type Unsubscribe,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import type { ProductReview, ReviewStatus, ReviewSubmissionInput } from '../types/store';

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

function parseReviewDoc(id: string, d: Record<string, unknown>): ProductReview {
  return {
    id: String(d.id ?? id),
    productId: String(d.productId ?? ''),
    productName: String(d.productName ?? ''),
    userId: String(d.userId ?? ''),
    authorName: String(d.authorName ?? 'Pompeii Shopper'),
    rating: Math.max(1, Math.min(5, Math.round(Number(d.rating ?? 5)))),
    title: String(d.title ?? ''),
    body: String(d.body ?? ''),
    variant: typeof d.variant === 'string' && d.variant.trim() ? d.variant : undefined,
    verifiedPurchase: Boolean(d.verifiedPurchase),
    orderId: typeof d.orderId === 'string' ? d.orderId : undefined,
    helpfulCount: Math.max(0, Math.round(Number(d.helpfulCount ?? 0))),
    status: d.status === 'hidden' ? 'hidden' : 'published',
    createdAt: toDate(d.createdAt),
    updatedAt: toDate(d.updatedAt),
  };
}

export function subscribeProductReviews(
  productId: string,
  onData: (reviews: ProductReview[]) => void,
  onError?: (err: unknown) => void,
): Unsubscribe {
  const path = 'reviews';
  const q = query(
    collection(db, path),
    where('productId', '==', productId),
    where('status', '==', 'published'),
    limit(40),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items: ProductReview[] = [];
      snapshot.forEach((snap) => {
        items.push(parseReviewDoc(snap.id, snap.data() as Record<string, unknown>));
      });
      items.sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0));
      onData(items);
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

export async function fetchMyProductReview(productId: string): Promise<ProductReview | null> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return null;
  const reviewId = `${productId}_${user.uid}`;
  const path = `reviews/${reviewId}`;
  try {
    const snap = await getDoc(doc(db, 'reviews', reviewId));
    if (!snap.exists()) return null;
    return parseReviewDoc(snap.id, snap.data() as Record<string, unknown>);
  } catch (error) {
    // Non-existent review reads can be denied if rules reject missing docs; treat permission error on get softly if absent
    if (error instanceof Error && error.message.toLowerCase().includes('permission')) {
      return null;
    }
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function findVerifiedOrderForProduct(productId: string): Promise<string | null> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return null;
  try {
    const q = query(
      collection(db, 'orders'),
      where('userId', '==', user.uid),
      limit(30),
    );
    const snap = await getDocs(q);
    for (const docSnap of snap.docs) {
      const d = docSnap.data();
      if (d.status === 'cancelled') continue;
      const items = Array.isArray(d.itemsSummary) ? d.itemsSummary : [];
      if (items.some((li) => li && typeof li === 'object' && li.productId === productId)) {
        return docSnap.id;
      }
    }
    return null;
  } catch {
    return null;
  }
}

export async function fetchUserVoteMap(reviewIds: string[]): Promise<Record<string, boolean>> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified || reviewIds.length === 0) return {};
  const limited = reviewIds.slice(0, 25);
  const entries = await Promise.all(
    limited.map(async (rid) => {
      try {
        const snap = await getDoc(doc(db, 'reviews', rid, 'votes', user.uid));
        return [rid, snap.exists()] as const;
      } catch {
        return [rid, false] as const;
      }
    }),
  );
  return Object.fromEntries(entries);
}

export async function submitOrUpdateReview(
  input: ReviewSubmissionInput,
): Promise<{ review: ProductReview; isEdit: boolean }> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) {
    throw new Error('Please sign in with a verified Google account to leave a review.');
  }

  const cleanAuthor = clampString(input.authorName || user.displayName || 'Pompeii Shopper', 60);
  const cleanTitle = clampString(input.title, 100);
  const cleanBody = clampString(input.body, 1200);
  const cleanVariant = input.variant ? clampString(input.variant, 40) : undefined;
  const rating = Math.max(1, Math.min(5, Math.round(input.rating)));

  if (cleanAuthor.length < 2) {
    throw new Error('Display name must be at least 2 characters.');
  }
  if (cleanTitle.length < 2) {
    throw new Error('Please add a short headline (at least 2 characters).');
  }
  if (cleanBody.length < 10) {
    throw new Error('Please share at least 10 characters in your review.');
  }

  const reviewId = `${input.productId}_${user.uid}`;
  const path = `reviews/${reviewId}`;
  const ref = doc(db, 'reviews', reviewId);

  try {
    const existingSnap = await getDoc(ref);
    if (existingSnap.exists()) {
      const updatePayload: Record<string, unknown> = {
        authorName: cleanAuthor,
        rating,
        title: cleanTitle,
        body: cleanBody,
        updatedAt: serverTimestamp(),
      };
      if (cleanVariant) updatePayload.variant = cleanVariant;
      await updateDoc(ref, updatePayload);
      const prev = parseReviewDoc(existingSnap.id, existingSnap.data() as Record<string, unknown>);
      return {
        isEdit: true,
        review: {
          ...prev,
          authorName: cleanAuthor,
          rating,
          title: cleanTitle,
          body: cleanBody,
          variant: cleanVariant ?? prev.variant,
          updatedAt: new Date(),
        },
      };
    }

    const orderId = await findVerifiedOrderForProduct(input.productId);
    const verifiedPurchase = Boolean(orderId);

    const payload: Record<string, unknown> = {
      id: reviewId,
      productId: input.productId,
      productName: clampString(input.productName, 120),
      userId: user.uid,
      authorName: cleanAuthor,
      rating,
      title: cleanTitle,
      body: cleanBody,
      verifiedPurchase,
      helpfulCount: 0,
      status: 'published' as ReviewStatus,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (cleanVariant) payload.variant = cleanVariant;
    if (orderId) payload.orderId = orderId;

    await setDoc(ref, payload);
    return {
      isEdit: false,
      review: {
        id: reviewId,
        productId: input.productId,
        productName: clampString(input.productName, 120),
        userId: user.uid,
        authorName: cleanAuthor,
        rating,
        title: cleanTitle,
        body: cleanBody,
        variant: cleanVariant,
        verifiedPurchase,
        orderId: orderId ?? undefined,
        helpfulCount: 0,
        status: 'published',
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    };
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.includes('sign in') || error.message.includes('at least'))
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function toggleReviewHelpful(
  reviewId: string,
): Promise<{ voted: boolean; helpfulCount: number }> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) {
    throw new Error('Sign in with Google to mark reviews as helpful.');
  }
  const reviewRef = doc(db, 'reviews', reviewId);
  const voteRef = doc(db, 'reviews', reviewId, 'votes', user.uid);

  try {
    return await runTransaction(db, async (tx) => {
      const [reviewSnap, voteSnap] = await Promise.all([
        tx.get(reviewRef),
        tx.get(voteRef),
      ]);
      if (!reviewSnap.exists()) {
        throw new Error('This review is no longer available.');
      }
      const current = Math.max(0, Math.round(Number(reviewSnap.data().helpfulCount ?? 0)));
      if (voteSnap.exists()) {
        const nextCount = Math.max(0, current - 1);
        tx.delete(voteRef);
        tx.update(reviewRef, {
          helpfulCount: nextCount,
          updatedAt: serverTimestamp(),
        });
        return { voted: false, helpfulCount: nextCount };
      }
      const nextCount = current + 1;
      tx.set(voteRef, {
        userId: user.uid,
        reviewId,
        createdAt: serverTimestamp(),
      });
      tx.update(reviewRef, {
        helpfulCount: nextCount,
        updatedAt: serverTimestamp(),
      });
      return { voted: true, helpfulCount: nextCount };
    });
  } catch (error) {
    if (error instanceof Error && error.message.includes('no longer available')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `reviews/${reviewId}`);
  }
}

export async function deleteReview(reviewId: string): Promise<void> {
  const path = `reviews/${reviewId}`;
  try {
    await deleteDoc(doc(db, 'reviews', reviewId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchAllReviewsAdmin(): Promise<ProductReview[]> {
  const path = 'reviews';
  try {
    const q = query(collection(db, path), limit(50));
    const snapshot = await getDocs(q);
    const items: ProductReview[] = [];
    snapshot.forEach((snap) => {
      items.push(parseReviewDoc(snap.id, snap.data() as Record<string, unknown>));
    });
    return items.sort(
      (a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0),
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function setReviewStatusAdmin(
  reviewId: string,
  status: ReviewStatus,
): Promise<void> {
  const path = `reviews/${reviewId}`;
  try {
    await updateDoc(doc(db, 'reviews', reviewId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}
