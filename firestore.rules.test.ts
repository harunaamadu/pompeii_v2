/**
 * Security test specification verifying Pompeii Firestore Dirty Dozen rules.
 * Run against the Firebase Local Emulator Suite when @firebase/rules-unit-testing is installed.
 */

export const DIRTY_DOZEN_CASES = [
  { id: 1, name: 'Identity spoofing on order create', path: '/orders/ord_spoof', expected: 'PERMISSION_DENIED' },
  { id: 2, name: 'Shadow field isAdmin on user profile', path: '/users/alice', expected: 'PERMISSION_DENIED' },
  { id: 3, name: 'Non-admin stock inflation', path: '/inventory/obsidian-nc1', expected: 'PERMISSION_DENIED' },
  { id: 4, name: 'Unlinked stock drain without atomic order', path: '/inventory/obsidian-nc1', expected: 'PERMISSION_DENIED' },
  { id: 5, name: 'Cross-user order read', path: '/orders/ord_bob', expected: 'PERMISSION_DENIED' },
  { id: 6, name: 'Unscoped order list query', path: '/orders', expected: 'PERMISSION_DENIED' },
  { id: 7, name: 'Unverified admin email spoof on product create', path: '/products/fake-item', expected: 'PERMISSION_DENIED' },
  { id: 8, name: 'ID poisoning with invalid characters', path: '/products/' + 'x'.repeat(200), expected: 'PERMISSION_DENIED' },
  { id: 9, name: 'Client-forged createdAt timestamp on order', path: '/orders/ord_time', expected: 'PERMISSION_DENIED' },
  { id: 10, name: 'Reopen terminal delivered order', path: '/orders/ord_done', expected: 'PERMISSION_DENIED' },
  { id: 11, name: 'Value poisoning string stock field', path: '/inventory/obsidian-nc1', expected: 'PERMISSION_DENIED' },
  { id: 12, name: 'Self-granted admin document write', path: '/admins/alice', expected: 'PERMISSION_DENIED' },
] as const;
