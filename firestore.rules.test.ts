/**
 * Security Rules Specification & Verification Matrix for FOX Movie.
 * Verifies all 12 Dirty Dozen payloads against firestore.rules constraints,
 * including /movies, /admins, /movieStats, /presence, and /adSlots collections.
 */

export interface SecurityTestCase {
  id: number;
  name: string;
  collection: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  auth: { uid: string; email?: string; email_verified?: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED' | 'ALLOWED';
}

export const DIRTY_DOZEN_CASES: SecurityTestCase[] = [
  {
    id: 1,
    name: 'Unauthenticated user cannot create a movie',
    collection: '/movies/hack-01',
    operation: 'create',
    auth: null,
    payload: { title: 'Unauthorized' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Verified non-admin cannot create a movie or ad slot',
    collection: '/adSlots/home-top',
    operation: 'create',
    auth: { uid: 'user-regular', email: 'visitor@example.com', email_verified: true },
    payload: { slotId: 'home-top', enabled: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Unverified spoofed admin email cannot write',
    collection: '/movies/spoof-01',
    operation: 'create',
    auth: { uid: 'spoof-uid', email: 'alamin715390@gmail.com', email_verified: false },
    payload: { title: 'Spoofed' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Admin cannot inject shadow fields on create',
    collection: '/adSlots/home-top',
    operation: 'create',
    auth: { uid: 'admin-uid', email: 'alamin715390@gmail.com', email_verified: true },
    payload: { slotId: 'home-top', ghostField: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Public visitor cannot read disabled ad slot or draft movie',
    collection: '/adSlots/home-top',
    operation: 'get',
    auth: null,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Unknown ad slot ID outside fixed allowlist is rejected',
    collection: '/adSlots/unapproved-slot',
    operation: 'create',
    auth: { uid: 'admin-uid', email: 'alamin715390@gmail.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Admin cannot spoof authorId or updatedBy to another UID',
    collection: '/adSlots/home-top',
    operation: 'create',
    auth: { uid: 'admin-uid', email: 'alamin715390@gmail.com', email_verified: true },
    payload: { updatedBy: 'other-uid' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Client-forged createdAt timestamp is rejected',
    collection: '/movies/time-spoof',
    operation: 'create',
    auth: { uid: 'admin-uid', email: 'alamin715390@gmail.com', email_verified: true },
    payload: { createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Unsafe javascript: URL scheme in ad banner linkUrl is rejected',
    collection: '/adSlots/home-top',
    operation: 'update',
    auth: { uid: 'admin-uid', email: 'alamin715390@gmail.com', email_verified: true },
    payload: { linkUrl: 'javascript:alert(1)' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Public visitor cannot inflate movie views beyond +1 or create orphan stats',
    collection: '/movieStats/mv-nonexistent',
    operation: 'update',
    auth: null,
    payload: { views: 999999 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Unauthenticated visitor cannot list /presence or inject PII fields',
    collection: '/presence/vis_abcdef123456',
    operation: 'list',
    auth: null,
    payload: { email: 'leak@example.com' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Non-admin cannot self-register in /admins or read admin PII',
    collection: '/admins/user-regular',
    operation: 'create',
    auth: { uid: 'user-regular', email: 'visitor@example.com', email_verified: true },
    payload: { uid: 'user-regular', email: 'visitor@example.com', role: 'admin' },
    expected: 'PERMISSION_DENIED',
  },
];
