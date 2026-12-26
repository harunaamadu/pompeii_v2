import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  BadgeCheck,
  MessageSquarePlus,
  Pencil,
  Star,
  ThumbsUp,
  Trash2,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  deleteReview,
  fetchMyProductReview,
  fetchUserVoteMap,
  findVerifiedOrderForProduct,
  submitOrUpdateReview,
  subscribeProductReviews,
  toggleReviewHelpful,
} from '../services/reviewsService';
import type { Product, ProductReview } from '../types/store';
import type { ToastVariant } from './ToastContainer';

interface ProductReviewsProps {
  product: Product;
  user: User | null;
  isAdmin: boolean;
  onSignIn: () => void;
  onNotify: (message: string, variant?: ToastVariant) => void;
  onLiveStatsChange?: (stats: { count: number; average: number | null }) => void;
}

type ReviewSort = 'helpful' | 'newest' | 'highest' | 'lowest';

const RATING_LABELS: Record<number, string> = {
  1: 'Poor',
  2: 'Fair',
  3: 'Good',
  4: 'Very good',
  5: 'Outstanding',
};

export function ProductReviews({
  product,
  user,
  isAdmin,
  onSignIn,
  onNotify,
  onLiveStatsChange,
}: ProductReviewsProps) {
  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [ownHiddenReview, setOwnHiddenReview] = useState<ProductReview | null>(null);
  const [loading, setLoading] = useState(true);
  const [voteMap, setVoteMap] = useState<Record<string, boolean>>({});
  const [hasVerifiedOrder, setHasVerifiedOrder] = useState(false);

  const [starFilter, setStarFilter] = useState<number>(0);
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [sortBy, setSortBy] = useState<ReviewSort>('helpful');

  const [composerOpen, setComposerOpen] = useState(false);
  const [rating, setRating] = useState(5);
  const [hoverRating, setHoverRating] = useState(0);
  const [authorName, setAuthorName] = useState('');
  const [variant, setVariant] = useState('');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    setStarFilter(0);
    setVerifiedOnly(false);
    setComposerOpen(false);
    setConfirmDeleteId(null);
    setVariant(product.variants[0] ?? 'Standard');

    const unsub = subscribeProductReviews(
      product.id,
      (items) => {
        setReviews(items);
        setLoading(false);
      },
      () => {
        setLoading(false);
      },
    );
    return unsub;
  }, [product.id, product.variants]);

  useEffect(() => {
    if (!user?.emailVerified) {
      setOwnHiddenReview(null);
      setHasVerifiedOrder(false);
      setVoteMap({});
      return;
    }
    let cancelled = false;
    void fetchMyProductReview(product.id)
      .then((mine) => {
        if (!cancelled) {
          setOwnHiddenReview(mine && mine.status === 'hidden' ? mine : null);
        }
      })
      .catch(() => {});

    void findVerifiedOrderForProduct(product.id)
      .then((orderId) => {
        if (!cancelled) setHasVerifiedOrder(Boolean(orderId));
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [user?.uid, user?.emailVerified, product.id]);

  useEffect(() => {
    if (!user?.emailVerified || reviews.length === 0) return;
    let cancelled = false;
    void fetchUserVoteMap(reviews.map((r) => r.id))
      .then((map) => {
        if (!cancelled) setVoteMap(map);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [user?.uid, user?.emailVerified, reviews]);

  const myReview = useMemo(() => {
    if (!user) return null;
    const publishedMine = reviews.find((r) => r.userId === user.uid);
    return publishedMine ?? ownHiddenReview;
  }, [user, reviews, ownHiddenReview]);

  const stats = useMemo(() => {
    const count = reviews.length;
    if (count === 0) {
      const r = Math.max(3.5, Math.min(5, product.rating));
      const five = Math.round(52 + (r - 4) * 38);
      const four = Math.round(Math.max(8, 36 - (r - 4) * 24));
      const three = Math.max(2, 100 - five - four - 3);
      return {
        liveCount: 0,
        displayRating: product.rating,
        displayCount: product.reviewCount,
        distribution: [
          { stars: 5, count: 0, pct: Math.min(92, five) },
          { stars: 4, count: 0, pct: four },
          { stars: 3, count: 0, pct: three },
          { stars: 2, count: 0, pct: 2 },
          { stars: 1, count: 0, pct: 1 },
        ],
      };
    }
    const sum = reviews.reduce((acc, r) => acc + r.rating, 0);
    const avg = sum / count;
    const buckets = [5, 4, 3, 2, 1].map((stars) => {
      const c = reviews.filter((r) => r.rating === stars).length;
      return { stars, count: c, pct: Math.round((c / count) * 100) };
    });
    return {
      liveCount: count,
      displayRating: avg,
      displayCount: count,
      distribution: buckets,
    };
  }, [reviews, product.rating, product.reviewCount]);

  useEffect(() => {
    onLiveStatsChange?.({
      count: stats.liveCount,
      average: stats.liveCount > 0 ? stats.displayRating : null,
    });
  }, [stats.liveCount, stats.displayRating, onLiveStatsChange]);

  const combinedReviews = useMemo(() => {
    const list = [...reviews];
    if (ownHiddenReview && !list.some((r) => r.id === ownHiddenReview.id)) {
      list.unshift(ownHiddenReview);
    }
    return list;
  }, [reviews, ownHiddenReview]);

  const filteredReviews = useMemo(() => {
    return combinedReviews
      .filter((r) => {
        if (starFilter > 0 && r.rating !== starFilter) return false;
        if (verifiedOnly && !r.verifiedPurchase) return false;
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'newest') return (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0);
        if (sortBy === 'highest') return b.rating - a.rating || b.helpfulCount - a.helpfulCount;
        if (sortBy === 'lowest') return a.rating - b.rating || b.helpfulCount - a.helpfulCount;
        return b.helpfulCount - a.helpfulCount || (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0);
      });
  }, [combinedReviews, starFilter, verifiedOnly, sortBy]);

  const openComposer = () => {
    if (!user) {
      onSignIn();
      return;
    }
    setFormError(null);
    if (myReview) {
      setRating(myReview.rating);
      setAuthorName(myReview.authorName);
      setVariant(myReview.variant ?? product.variants[0] ?? 'Standard');
      setTitle(myReview.title);
      setBody(myReview.body);
    } else {
      setRating(5);
      setAuthorName(user.displayName?.split(' ').slice(0, 2).join(' ') || '');
      setVariant(product.variants[0] ?? 'Standard');
      setTitle('');
      setBody('');
    }
    setComposerOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSubmitting(true);
    try {
      const { review, isEdit } = await submitOrUpdateReview({
        productId: product.id,
        productName: product.name,
        authorName,
        rating,
        title,
        body,
        variant,
      });
      if (review.status === 'hidden') {
        setOwnHiddenReview(review);
      } else {
        setOwnHiddenReview(null);
      }
      setComposerOpen(false);
      onNotify(
        isEdit ? 'Your review has been updated.' : 'Thanks for sharing your review.',
        'success',
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to save your review.';
      setFormError(msg);
      onNotify(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVoteHelpful = async (review: ProductReview) => {
    if (!user) {
      onNotify('Sign in with Google to mark reviews as helpful.', 'info');
      onSignIn();
      return;
    }
    setBusyId(review.id);
    try {
      const res = await toggleReviewHelpful(review.id);
      setVoteMap((prev) => ({ ...prev, [review.id]: res.voted }));
      setReviews((prev) =>
        prev.map((item) =>
          item.id === review.id ? { ...item, helpfulCount: res.helpfulCount } : item,
        ),
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to update vote.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (reviewId: string) => {
    setBusyId(reviewId);
    try {
      await deleteReview(reviewId);
      setReviews((prev) => prev.filter((item) => item.id !== reviewId));
      if (ownHiddenReview?.id === reviewId) setOwnHiddenReview(null);
      setConfirmDeleteId(null);
      onNotify('Review deleted.', 'warning');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to delete review.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const activeStarVisual = hoverRating || rating;

  return (
    <section
      id="reviews"
      className="mt-16 pt-12 border-t border-[#ECECE6] dark:border-[#232730] scroll-mt-24"
    >
      <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
        <div>
          <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#141517] dark:text-[#F3F4F6]">
            Customer reviews
          </h2>
          <p className="mt-1 text-xs sm:text-sm text-[#5E626A] dark:text-[#9CA3AF]">
            {stats.liveCount > 0
              ? `${stats.liveCount} community review${stats.liveCount === 1 ? '' : 's'} submitted for ${product.name}.`
              : `No written reviews yet. Share how ${product.name} performs in your space.`}
          </p>
        </div>

        <button
          type="button"
          onClick={openComposer}
          className="inline-flex items-center gap-2 h-10 px-4 rounded-lg bg-[#141517] text-white dark:bg-amber-500 dark:text-[#111317] text-xs font-semibold hover:opacity-90 cursor-pointer"
        >
          {myReview ? (
            <>
              <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
              Edit your review
            </>
          ) : (
            <>
              <MessageSquarePlus className="w-3.5 h-3.5" aria-hidden="true" />
              {user ? 'Write a review' : 'Sign in to review'}
            </>
          )}
        </button>
      </div>

      {/* Rating breakdown & filter grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left summary column */}
        <div className="lg:col-span-4 bg-white dark:bg-[#14161B] border border-[#E5E5E0] dark:border-[#242831] rounded-2xl p-6 space-y-5">
          <div className="flex items-end gap-3">
            <span className="font-mono text-4xl font-bold tabular-nums text-[#141517] dark:text-[#F3F4F6]">
              {stats.displayRating.toFixed(1)}
            </span>
            <div className="pb-1">
              <div className="flex items-center gap-0.5">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Star
                    key={i}
                    className={`w-4 h-4 ${
                      i < Math.round(stats.displayRating)
                        ? 'text-amber-500 fill-amber-500'
                        : 'text-[#DCDCD6] dark:text-[#374151]'
                    }`}
                    aria-hidden="true"
                  />
                ))}
              </div>
              <p className="mt-0.5 text-xs text-[#5E626A] dark:text-[#9CA3AF] tabular-nums">
                {stats.liveCount > 0
                  ? `${stats.liveCount} live review${stats.liveCount === 1 ? '' : 's'}`
                  : `${stats.displayCount.toLocaleString()} catalog ratings`}
              </p>
            </div>
          </div>

          <div className="space-y-2">
            {stats.distribution.map((row) => {
              const active = starFilter === row.stars;
              return (
                <button
                  key={row.stars}
                  type="button"
                  onClick={() => setStarFilter(active ? 0 : row.stars)}
                  className={`w-full flex items-center gap-3 px-2 py-1.5 -mx-2 rounded-lg text-xs transition-colors cursor-pointer ${
                    active
                      ? 'bg-amber-50 dark:bg-amber-500/15 text-[#141517] dark:text-amber-200 font-semibold'
                      : 'text-[#5E626A] dark:text-[#9CA3AF] hover:bg-[#F5F5F1] dark:hover:bg-[#1D212A]'
                  }`}
                >
                  <span className="w-10 text-left font-mono tabular-nums">{row.stars} ★</span>
                  <div className="flex-1 h-2 rounded-full bg-[#EFEFEA] dark:bg-[#232730] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-amber-500 transition-all duration-300"
                      style={{ width: `${row.pct}%` }}
                    />
                  </div>
                  <span className="w-9 text-right font-mono tabular-nums">
                    {stats.liveCount > 0 ? row.count : `${row.pct}%`}
                  </span>
                </button>
              );
            })}
          </div>

          {starFilter > 0 && (
            <button
              type="button"
              onClick={() => setStarFilter(0)}
              className="text-xs font-semibold text-amber-700 dark:text-amber-400 hover:underline cursor-pointer"
            >
              Show all star ratings
            </button>
          )}
        </div>

        {/* Right composer + list */}
        <div className="lg:col-span-8 space-y-6">
          {composerOpen && (
            <form
              onSubmit={(e) => void handleSubmit(e)}
              className="bg-white dark:bg-[#14161B] border border-[#E5E5E0] dark:border-[#242831] rounded-2xl p-6 space-y-4"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h3 className="font-display text-base font-bold text-[#141517] dark:text-[#F3F4F6]">
                    {myReview ? 'Update your review' : `Review ${product.name}`}
                  </h3>
                  {hasVerifiedOrder && (
                    <p className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                      <BadgeCheck className="w-3.5 h-3.5" aria-hidden="true" />
                      Your review will carry a Verified purchase badge.
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setComposerOpen(false)}
                  className="text-xs font-medium text-[#5E626A] dark:text-[#9CA3AF] hover:text-[#141517] dark:hover:text-[#F3F4F6] cursor-pointer"
                >
                  Cancel
                </button>
              </div>

              {/* Interactive star picker */}
              <div>
                <span className="block text-xs font-medium text-[#5E626A] dark:text-[#9CA3AF] mb-1.5">
                  Overall rating
                </span>
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-1" role="radiogroup" aria-label="Star rating">
                    {[1, 2, 3, 4, 5].map((value) => (
                      <button
                        key={value}
                        type="button"
                        role="radio"
                        aria-checked={rating === value}
                        aria-label={`${value} star${value === 1 ? '' : 's'}`}
                        onMouseEnter={() => setHoverRating(value)}
                        onMouseLeave={() => setHoverRating(0)}
                        onClick={() => setRating(value)}
                        className="p-0.5 cursor-pointer"
                      >
                        <Star
                          className={`w-6 h-6 transition-colors ${
                            value <= activeStarVisual
                              ? 'text-amber-500 fill-amber-500'
                              : 'text-[#DCDCD6] dark:text-[#374151]'
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                  <span className="text-xs font-semibold text-[#141517] dark:text-[#F3F4F6]">
                    {RATING_LABELS[activeStarVisual]}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="space-y-1.5">
                  <span className="text-xs font-medium text-[#5E626A] dark:text-[#9CA3AF]">
                    Display name
                  </span>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={60}
                    value={authorName}
                    onChange={(e) => setAuthorName(e.target.value)}
                    placeholder="Your public display name"
                    className="w-full h-10 px-3 rounded-lg border border-[#DCDCD6] dark:border-[#2B303B] bg-[#F7F7F4] dark:bg-[#191C23] text-sm text-[#141517] dark:text-[#F3F4F6]"
                  />
                </label>

                <label className="space-y-1.5">
                  <span className="text-xs font-medium text-[#5E626A] dark:text-[#9CA3AF]">
                    Finish reviewed
                  </span>
                  <select
                    value={variant}
                    onChange={(e) => setVariant(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg border border-[#DCDCD6] dark:border-[#2B303B] bg-[#F7F7F4] dark:bg-[#191C23] text-sm text-[#141517] dark:text-[#F3F4F6]"
                  >
                    {product.variants.map((v) => (
                      <option key={v} value={v}>
                        {v}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="block space-y-1.5">
                <div className="flex justify-between text-xs text-[#5E626A] dark:text-[#9CA3AF]">
                  <span className="font-medium">Headline</span>
                  <span className="font-mono tabular-nums">{title.length}/100</span>
                </div>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={100}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Summarize your impression in one line"
                  className="w-full h-10 px-3 rounded-lg border border-[#DCDCD6] dark:border-[#2B303B] bg-[#F7F7F4] dark:bg-[#191C23] text-sm text-[#141517] dark:text-[#F3F4F6]"
                />
              </label>

              <label className="block space-y-1.5">
                <div className="flex justify-between text-xs text-[#5E626A] dark:text-[#9CA3AF]">
                  <span className="font-medium">Your review</span>
                  <span className="font-mono tabular-nums">{body.length}/1200</span>
                </div>
                <textarea
                  rows={4}
                  required
                  minLength={10}
                  maxLength={1200}
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  placeholder="Share details on build quality, daily use, acoustics, or finish."
                  className="w-full p-3 rounded-lg border border-[#DCDCD6] dark:border-[#2B303B] bg-[#F7F7F4] dark:bg-[#191C23] text-sm text-[#141517] dark:text-[#F3F4F6]"
                />
              </label>

              {formError && (
                <p className="text-xs font-medium text-rose-700 dark:text-rose-400">
                  {formError}
                </p>
              )}

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setComposerOpen(false)}
                  className="h-10 px-4 rounded-lg border border-[#DCDCD6] dark:border-[#2B303B] text-xs font-semibold text-[#141517] dark:text-[#F3F4F6] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="h-10 px-5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white dark:bg-amber-500 dark:text-[#111317] dark:hover:bg-amber-400 text-xs font-semibold disabled:opacity-50 cursor-pointer"
                >
                  {submitting
                    ? 'Publishing...'
                    : myReview
                      ? 'Save changes'
                      : 'Publish review'}
                </button>
              </div>
            </form>
          )}

          {/* Review toolbar */}
          {combinedReviews.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#EFEFEA] dark:border-[#232730]">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-[#52565E] dark:text-[#A1A7B3] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={verifiedOnly}
                  onChange={(e) => setVerifiedOnly(e.target.checked)}
                  className="accent-amber-600 w-3.5 h-3.5 rounded"
                />
                Verified purchases only
              </label>

              <select
                aria-label="Sort reviews"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as ReviewSort)}
                className="h-9 px-3 rounded-lg border border-[#DCDCD6] dark:border-[#2B303B] bg-white dark:bg-[#16181D] text-xs font-medium text-[#141517] dark:text-[#F3F4F6] cursor-pointer"
              >
                <option value="helpful">Sort: Most helpful</option>
                <option value="newest">Sort: Newest</option>
                <option value="highest">Sort: Highest rated</option>
                <option value="lowest">Sort: Lowest rated</option>
              </select>
            </div>
          )}

          {/* Review list */}
          {loading ? (
            <div className="py-12 text-center text-sm text-[#5E626A] dark:text-[#9CA3AF]">
              Loading customer reviews...
            </div>
          ) : combinedReviews.length === 0 ? (
            <div className="py-14 px-6 text-center bg-[#FAFAF8] dark:bg-[#14161B] border border-[#E5E5E0] dark:border-[#242831] rounded-2xl">
              <p className="font-display text-base font-bold text-[#141517] dark:text-[#F3F4F6]">
                Be the first to review {product.name}
              </p>
              <p className="mt-1.5 text-sm text-[#5E626A] dark:text-[#9CA3AF] max-w-md mx-auto">
                Verified buyers automatically receive a Verified purchase badge on their review.
              </p>
              {!composerOpen && (
                <button
                  type="button"
                  onClick={openComposer}
                  className="mt-5 h-10 px-5 rounded-lg border border-[#DCDCD6] dark:border-[#2B303B] bg-white dark:bg-[#1A1D24] text-xs font-semibold text-[#141517] dark:text-[#F3F4F6] hover:border-amber-500 cursor-pointer"
                >
                  {user ? 'Write the first review' : 'Sign in to write a review'}
                </button>
              )}
            </div>
          ) : filteredReviews.length === 0 ? (
            <div className="py-10 text-center text-sm text-[#5E626A] dark:text-[#9CA3AF]">
              No reviews match your current filter.
            </div>
          ) : (
            <ul className="divide-y divide-[#EFEFEA] dark:divide-[#232730]">
              {filteredReviews.map((review) => {
                const isAuthor = user?.uid === review.userId;
                const canDelete = isAuthor || isAdmin;
                const voted = Boolean(voteMap[review.id]);
                const initial = review.authorName.trim().charAt(0).toUpperCase() || 'P';

                return (
                  <li key={review.id} className="py-6 first:pt-2 space-y-3">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-full bg-[#EFEFEA] dark:bg-[#222631] flex items-center justify-center font-display text-xs font-bold text-[#141517] dark:text-[#F3F4F6] shrink-0">
                          {initial}
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm font-semibold text-[#141517] dark:text-[#F3F4F6] truncate">
                              {review.authorName}
                            </p>
                            {review.verifiedPurchase && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                                <BadgeCheck className="w-3.5 h-3.5" aria-hidden="true" />
                                Verified purchase
                              </span>
                            )}
                            {review.status === 'hidden' && (
                              <span className="text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                                Hidden by moderation
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-[#5E626A] dark:text-[#9CA3AF]">
                            <span className="inline-flex items-center gap-0.5">
                              {Array.from({ length: 5 }).map((_, i) => (
                                <Star
                                  key={i}
                                  className={`w-3 h-3 ${
                                    i < review.rating
                                      ? 'text-amber-500 fill-amber-500'
                                      : 'text-[#DCDCD6] dark:text-[#374151]'
                                  }`}
                                  aria-hidden="true"
                                />
                              ))}
                            </span>
                            {review.variant && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>Finish: {review.variant}</span>
                              </>
                            )}
                            {review.createdAt && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="tabular-nums">
                                  {review.createdAt.toLocaleDateString()}
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      {(isAuthor || canDelete) && (
                        <div className="flex items-center gap-1.5 shrink-0">
                          {isAuthor && (
                            <button
                              type="button"
                              onClick={openComposer}
                              aria-label="Edit your review"
                              className="w-8 h-8 rounded-lg border border-[#DCDCD6] dark:border-[#2B303B] flex items-center justify-center text-[#5E626A] hover:border-amber-500 cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {confirmDeleteId === review.id ? (
                            <button
                              type="button"
                              disabled={busyId === review.id}
                              onClick={() => void handleDelete(review.id)}
                              className="h-8 px-2.5 rounded-lg bg-rose-600 text-white text-[11px] font-semibold cursor-pointer"
                            >
                              Confirm
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(review.id)}
                              aria-label="Delete review"
                              className="w-8 h-8 rounded-lg border border-[#DCDCD6] dark:border-[#2B303B] flex items-center justify-center text-[#5E626A] hover:text-rose-600 hover:border-rose-500 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <h4 className="font-display text-sm font-bold text-[#141517] dark:text-[#F3F4F6]">
                        {review.title}
                      </h4>
                      <p className="text-sm leading-relaxed text-[#4B4F57] dark:text-[#B1B7C3] whitespace-pre-line">
                        {review.body}
                      </p>
                    </div>

                    {review.status === 'published' && (
                      <div className="pt-1 flex items-center gap-3">
                        <button
                          type="button"
                          disabled={busyId === review.id}
                          onClick={() => void handleVoteHelpful(review)}
                          className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border text-xs font-medium transition-colors cursor-pointer disabled:opacity-50 ${
                            voted
                              ? 'border-amber-600 bg-amber-50 text-[#141517] dark:border-amber-400 dark:bg-amber-500/15 dark:text-amber-200'
                              : 'border-[#DCDCD6] dark:border-[#2B303B] text-[#52565E] dark:text-[#A1A7B3] hover:border-amber-500'
                          }`}
                        >
                          <ThumbsUp className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Helpful</span>
                          <span className="font-mono tabular-nums">{review.helpfulCount}</span>
                        </button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
