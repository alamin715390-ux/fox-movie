/**
 * Security Rules Specification & Verification Matrix for FOX Movie.
 * Verifies all 12 Dirty Dozen payloads against firestore.rules constraints.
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
    name: 'Verified non-admin cannot create a movie',
    collection: '/movies/hack-02',
    operation: 'create',
    auth: { uid: 'user-regular', email: 'visitor@example.com', email_verified: true },
    payload: { title: 'Visitor Upload' },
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
    collection: '/movies/shadow-01',
    operation: 'create',
    auth: { uid: 'admin-uid', email: 'alamin715390@gmail.com', email_verified: true },
    payload: { title: 'Shadow', ghostField: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Public visitor cannot read draft movie',
    collection: '/movies/draft-01',
    operation: 'get',
    auth: null,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Invalid document ID with special chars is rejected',
    collection: '/movies/bad$id!@#',
    operation: 'create',
    auth: { uid: 'admin-uid', email: 'alamin715390@gmail.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Admin cannot spoof authorId to another UID',
    collection: '/movies/author-spoof',
    operation: 'create',
    auth: { uid: 'admin-uid', email: 'alamin715390@gmail.com', email_verified: true },
    payload: { authorId: 'other-uid' },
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
    name: 'Immutable createdAt and authorId cannot change on update',
    collection: '/movies/fox-01',
    operation: 'update',
    auth: { uid: 'admin-uid', email: 'alamin715390@gmail.com', email_verified: true },
    payload: { authorId: 'changed-uid' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Oversized synopsis string (>2000 chars) is rejected',
    collection: '/movies/fox-01',
    operation: 'update',
    auth: { uid: 'admin-uid', email: 'alamin715390@gmail.com', email_verified: true },
    payload: { synopsis: 'x'.repeat(2500) },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Unbounded tags array (>10 elements) is rejected',
    collection: '/movies/fox-01',
    operation: 'update',
    auth: { uid: 'admin-uid', email: 'alamin715390@gmail.com', email_verified: true },
    payload: { tags: Array.from({ length: 15 }, (_, i) => `tag-${i}`) },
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
