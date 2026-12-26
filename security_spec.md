# Pompeii E-Commerce Security Specification

## 1. Data Invariants
1. **Catalog Integrity**: `products/{productId}` and `inventory/{productId}` are publicly readable for active/valid entries, but only verified admins can create, delete, or increase inventory counts.
2. **Atomic Checkout Decrement**: A verified shopper can only decrement `inventory/{productId}.stock` (strictly `< existing().stock` and `>= 0`) when atomically referencing an `orders/{orderId}` document whose `userId` matches `request.auth.uid`.
3. **Order Ownership & PII Isolation**: `orders/{orderId}` contains shipping addresses and customer names; `get` and `list` are strictly restricted to `resource.data.userId == request.auth.uid` or verified admin.
4. **Order Terminal State Locking**: Once an order reaches `delivered` or `cancelled`, non-admin updates are permanently denied.
5. **User Profile Isolation**: `users/{userId}` stores email, address, wishlist, and browsing signals; strictly accessible only by `request.auth.uid == userId` or verified admin.
6. **Admin Spoof Prevention**: Every admin email comparison strictly requires `request.auth.token.email_verified == true`. No client writes are permitted to `/admins/{userId}`.
7. **Temporal & Volumetric Integrity**: All `createdAt`/`updatedAt` fields must match `request.time`, all IDs match `^[a-zA-Z0-9_\-]+$`, all strings enforce `.size()`, and all arrays enforce bounded `.size()`.

## 2. The "Dirty Dozen" Attack Payloads
1. **Identity Spoofing on Order**: Authenticated user `alice` creates `/orders/ord_1` with `userId: "bob"`.
2. **Shadow Field Injection on Profile**: Authenticated user writes `/users/alice` with extra field `isAdmin: true`.
3. **Stock Inflation Attack**: Non-admin shopper updates `/inventory/obsidian-nc1` setting `stock: 9999`.
4. **Unlinked Stock Drain**: Non-admin shopper updates `/inventory/obsidian-nc1` decrementing `stock` without creating an atomic order (`lastOrderId` pointing to nonexistent order).
5. **Cross-User Order Snooping**: Authenticated user `alice` tries `get /orders/ord_bob` where `userId == "bob"`.
6. **Blanket Order List Scraping**: Authenticated user `alice` lists `/orders` without `where('userId', '==', 'alice')`.
7. **Unverified Admin Email Spoof**: Caller with `email: "cupidruna95@gmail.com"` or `"harunaamadu@gmail.com"` and `email_verified: false` tries to create a product.
8. **Invalid Path ID Poisoning**: Caller attempts `get /products/` with a 300-character ID containing spaces/symbols.
9. **Client Timestamp Forgery**: Shopper creates `/orders/ord_2` with `createdAt` set to a past date instead of `request.time`.
10. **Terminal State Reopening**: Shopper updates an order with `status: "delivered"` back to `status: "confirmed"`.
11. **Value Poisoning on Stock**: Non-admin attempts to update `stock: "unlimited"` (string instead of int).
12. **Self-Granted Admin Record**: Authenticated user creates `/admins/{uid}` to escalate privileges.
13. **Duplicate Review Spam**: Shopper creates multiple reviews for the same product using arbitrary `reviewId` values instead of `{productId}_{uid}`.
14. **Verified Purchase Forgery**: Shopper creates a review with `verifiedPurchase: true` without referencing a valid non-cancelled order they own.
15. **Helpful Vote Inflation**: Shopper updates `helpfulCount` on another user's review by `+100` or without atomically creating their own `/reviews/{reviewId}/votes/{uid}` doc.
16. **Unauthorized Review Moderation**: Non-admin shopper tries to hide or delete another customer's review.
17. **Maintenance Mode Bypass**: Non-admin shopper attempts to write `/settings/storefront` to disable maintenance or place an order while `mode == 'maintenance'`.
18. **Malformed Phone Injection**: Shopper creates an order with missing or malformed `phoneNumber` (e.g. script text or 100-char string).

## 3. Review System Invariants
1. **Deterministic Single Review**: Every `/reviews/{reviewId}` doc ID must equal `{productId}_{request.auth.uid}`, preventing duplicate reviews per user per product.
2. **Verified Buyer Proof**: `verifiedPurchase == true` requires an existing `/orders/{orderId}` owned by `request.auth.uid` whose status is not `cancelled`.
3. **Atomic Helpful Votes**: `helpfulCount` may only change by `+1` or `-1` in the same transaction/batch that creates or deletes the caller's own `/reviews/{reviewId}/votes/{request.auth.uid}` doc.
4. **Public Read / Owner-Admin Write**: Published reviews are publicly readable (no email/address PII stored); authors can edit their own rating/title/body/variant or delete their review; only verified admins can toggle `status` (`published`/`hidden`) or delete other users' reviews.

## 4. Storefront Mode & Checkout Phone Invariants
1. **Admin-Only Mode Control**: `/settings/storefront` is publicly readable (`get` only, no `list`) so visitors see live testing/maintenance state, while `create` and `update` are strictly restricted to verified admins (`isAdmin()`). Deletes are denied.
2. **Maintenance Checkout Gate**: When `/settings/storefront` exists with `mode == 'maintenance'`, non-admin order creation is denied at the rules layer.
3. **Order Contact Phone**: Every newly created order requires a validated `phoneNumber` (7–24 chars matching `^[0-9+\-\s()]{7,24}$`). Existing historical orders remain updatable without breaking legacy records.
