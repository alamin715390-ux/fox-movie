import {
  collection,
  deleteDoc,
  doc,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Timestamp,
  type Unsubscribe,
} from 'firebase/firestore';
import { OperationType, db, handleFirestoreError } from './firebase';

const MOVIE_STATS_COLLECTION = 'movieStats';
const PRESENCE_COLLECTION = 'presence';
const SESSION_ID_STORAGE_KEY = 'fox_visitor_session_id_v1';
const VIEWED_MOVIES_STORAGE_KEY = 'fox_viewed_movies_v1';

export const ONLINE_WINDOW_MS = 120_000;
export const HEARTBEAT_INTERVAL_MS = 50_000;

export interface OnlineSessionRecord {
  sessionId: string;
  status: 'online' | 'offline';
  path: string;
  watchingSlug: string;
  lastSeenMs: number;
}

function isValidMovieId(id: string): boolean {
  return /^[a-zA-Z0-9_-]{1,128}$/.test(id);
}

function isValidSessionId(id: string): boolean {
  return /^vis_[a-zA-Z0-9_-]{12,48}$/.test(id);
}

function sanitizePath(rawPath: string): string {
  const cleaned = (rawPath || '/').split('?')[0].trim();
  const prefixed = cleaned.startsWith('/') ? cleaned : `/${cleaned}`;
  return prefixed.slice(0, 160) || '/';
}

function sanitizeSlug(rawSlug: string | undefined): string {
  if (!rawSlug) return '';
  return rawSlug
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '')
    .slice(0, 120);
}

function generateSessionId(): string {
  const alphabet = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let randomPart = '';
  try {
    const bytes = new Uint8Array(20);
    crypto.getRandomValues(bytes);
    for (let i = 0; i < bytes.length; i += 1) {
      randomPart += alphabet[bytes[i] % alphabet.length];
    }
  } catch {
    for (let i = 0; i < 20; i += 1) {
      randomPart += alphabet[Math.floor(Math.random() * alphabet.length)];
    }
  }
  return `vis_${randomPart}`;
}

export function getOrCreateVisitorSessionId(): string {
  try {
    const existing = sessionStorage.getItem(SESSION_ID_STORAGE_KEY);
    if (existing && isValidSessionId(existing)) {
      return existing;
    }
    const created = generateSessionId();
    sessionStorage.setItem(SESSION_ID_STORAGE_KEY, created);
    return created;
  } catch {
    return generateSessionId();
  }
}

function getViewedMoviesSet(): Set<string> {
  try {
    const raw = sessionStorage.getItem(VIEWED_MOVIES_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return new Set();
    return new Set(parsed.filter((item): item is string => typeof item === 'string'));
  } catch {
    return new Set();
  }
}

function markMovieViewedInSession(movieId: string): void {
  try {
    const set = getViewedMoviesSet();
    set.add(movieId);
    sessionStorage.setItem(VIEWED_MOVIES_STORAGE_KEY, JSON.stringify(Array.from(set).slice(-100)));
  } catch {
    // Ignore storage restrictions
  }
}

function isNotFoundError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const code = (error as { code?: unknown }).code;
  if (code === 'not-found') return true;
  const message = (error as { message?: unknown }).message;
  return typeof message === 'string' && message.toLowerCase().includes('no document to update');
}

/**
 * Records a single watch view per visitor session for a published Firestore movie.
 * Uses strict +1 atomic increment on /movieStats/{movieId}.
 */
export async function recordMovieView(movieId: string): Promise<void> {
  if (!isValidMovieId(movieId)) return;

  const viewed = getViewedMoviesSet();
  if (viewed.has(movieId)) return;
  markMovieViewedInSession(movieId);

  const statsRef = doc(db, MOVIE_STATS_COLLECTION, movieId);

  try {
    await updateDoc(statsRef, {
      views: increment(1),
      updatedAt: serverTimestamp(),
    });
  } catch (updateErr) {
    if (isNotFoundError(updateErr)) {
      try {
        await setDoc(statsRef, {
          movieId,
          views: 1,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch {
        // Ignore if movie is not a published Firestore document (e.g. local fallback)
      }
    }
  }
}

/**
 * Sends a single presence heartbeat for the current visitor session.
 */
export async function upsertVisitorPresence(params: {
  sessionId: string;
  status: 'online' | 'offline';
  path: string;
  watchingSlug?: string;
}): Promise<void> {
  const { sessionId, status } = params;
  if (!isValidSessionId(sessionId)) return;

  const safePath = sanitizePath(params.path);
  const safeSlug = sanitizeSlug(params.watchingSlug);
  const ref = doc(db, PRESENCE_COLLECTION, sessionId);

  try {
    await updateDoc(ref, {
      status,
      path: safePath,
      watchingSlug: safeSlug,
      lastSeen: serverTimestamp(),
    });
  } catch (updateErr) {
    if (status === 'online' && isNotFoundError(updateErr)) {
      try {
        await setDoc(ref, {
          sessionId,
          status: 'online',
          path: safePath,
          watchingSlug: safeSlug,
          createdAt: serverTimestamp(),
          lastSeen: serverTimestamp(),
        });
      } catch {
        // Ignore transient offline or permission errors for visitor heartbeats
      }
    }
  }
}

/**
 * Admin-only cleanup when a movie is deleted.
 */
export async function deleteMovieStatsAdmin(movieId: string): Promise<void> {
  if (!isValidMovieId(movieId)) return;
  try {
    await deleteDoc(doc(db, MOVIE_STATS_COLLECTION, movieId));
  } catch {
    // Ignore if stats doc did not exist yet
  }
}

/**
 * Admin-only live subscription to per-movie view counts.
 */
export function subscribeMovieStatsAdmin(
  onData: (viewsByMovieId: Record<string, number>) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const q = query(collection(db, MOVIE_STATS_COLLECTION), limit(200));

  return onSnapshot(
    q,
    (snapshot) => {
      const map: Record<string, number> = {};
      snapshot.docs.forEach((docSnap) => {
        const data = docSnap.data();
        const count = typeof data.views === 'number' && Number.isFinite(data.views) ? data.views : 0;
        map[docSnap.id] = count;
      });
      onData(map);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, MOVIE_STATS_COLLECTION);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

/**
 * Admin-only live subscription to recent visitor presence sessions.
 */
export function subscribeOnlinePresenceAdmin(
  onData: (sessions: OnlineSessionRecord[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const q = query(
    collection(db, PRESENCE_COLLECTION),
    orderBy('lastSeen', 'desc'),
    limit(200),
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const list: OnlineSessionRecord[] = snapshot.docs.map((docSnap) => {
        const data = docSnap.data();
        const ts = data.lastSeen as Timestamp | undefined;
        const lastSeenMs = ts && typeof ts.toMillis === 'function' ? ts.toMillis() : Date.now();
        return {
          sessionId: docSnap.id,
          status: data.status === 'offline' ? 'offline' : 'online',
          path: typeof data.path === 'string' ? data.path : '/',
          watchingSlug: typeof data.watchingSlug === 'string' ? data.watchingSlug : '',
          lastSeenMs,
        };
      });
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, PRESENCE_COLLECTION);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}
