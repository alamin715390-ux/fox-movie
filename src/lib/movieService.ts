import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
  type Unsubscribe,
} from 'firebase/firestore';
import { DEFAULT_MOVIES } from '../data/movies';
import type { MovieCategory, MovieItem, MovieStatus, PosterArtTheme } from '../types/movie';
import { createSafeDocId, createSlug } from '../utils/video';
import { deleteMovieStatsAdmin } from './analyticsService';
import { BOOTSTRAPPED_ADMIN_EMAIL, OperationType, db, handleFirestoreError } from './firebase';

const MOVIES_COLLECTION = 'movies';
const ADMINS_COLLECTION = 'admins';

export interface MovieWriteInput {
  title: string;
  subtitle?: string;
  category: MovieCategory;
  status?: MovieStatus;
  tags: string[];
  year: number;
  duration: string;
  language: string;
  rating: string;
  director: string;
  cast: string[];
  publishedAt: string;
  posterUrl?: string;
  backdropUrl?: string;
  artTheme: PosterArtTheme;
  videoUrl: string;
  ctaLabel?: string;
  synopsis: string;
  featuredRank?: number;
  slug?: string;
}

function clampString(value: string | undefined, maxLen: number): string {
  return (value || '').trim().slice(0, maxLen);
}

function sanitizeStringList(list: string[], maxItems: number, maxItemLen: number): string[] {
  return list
    .map((item) => item.trim().slice(0, maxItemLen))
    .filter(Boolean)
    .slice(0, maxItems);
}

function normalizeDate(raw: string | undefined): string {
  const trimmed = (raw || '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  return new Date().toISOString().slice(0, 10);
}

function normalizeYear(raw: number): number {
  const num = Number.isFinite(raw) ? Math.trunc(raw) : 2026;
  return Math.min(2100, Math.max(1900, num));
}

function normalizeRank(raw: number | undefined): number {
  const num = typeof raw === 'number' && Number.isFinite(raw) ? Math.trunc(raw) : 0;
  return Math.min(999, Math.max(0, num));
}

function mapDocToMovie(docId: string, data: DocumentData): MovieItem {
  return {
    id: docId,
    slug: typeof data.slug === 'string' && data.slug ? data.slug : docId,
    title: typeof data.title === 'string' ? data.title : 'Untitled',
    subtitle: typeof data.subtitle === 'string' ? data.subtitle : '',
    category:
      data.category === 'Drama' || data.category === 'Netflix' ? data.category : 'Movie',
    status: data.status === 'draft' ? 'draft' : 'published',
    tags: Array.isArray(data.tags) ? data.tags.filter((t): t is string => typeof t === 'string') : [],
    year: typeof data.year === 'number' ? data.year : 2026,
    duration: typeof data.duration === 'string' ? data.duration : '',
    language: typeof data.language === 'string' ? data.language : '',
    rating: typeof data.rating === 'string' ? data.rating : '8.5',
    director: typeof data.director === 'string' ? data.director : '',
    cast: Array.isArray(data.cast) ? data.cast.filter((c): c is string => typeof c === 'string') : [],
    publishedAt: typeof data.publishedAt === 'string' ? data.publishedAt : '2026-12-31',
    posterUrl: typeof data.posterUrl === 'string' && data.posterUrl ? data.posterUrl : undefined,
    backdropUrl:
      typeof data.backdropUrl === 'string' && data.backdropUrl ? data.backdropUrl : undefined,
    artTheme: (typeof data.artTheme === 'string' ? data.artTheme : 'crimson-noir') as PosterArtTheme,
    videoUrl: typeof data.videoUrl === 'string' ? data.videoUrl : '',
    ctaLabel:
      typeof data.ctaLabel === 'string' && data.ctaLabel
        ? data.ctaLabel
        : 'Watch Latest Movie',
    synopsis: typeof data.synopsis === 'string' ? data.synopsis : '',
    featuredRank:
      typeof data.featuredRank === 'number' && data.featuredRank > 0
        ? data.featuredRank
        : undefined,
    authorId: typeof data.authorId === 'string' ? data.authorId : undefined,
  };
}

function buildSanitizedMovieFields(input: MovieWriteInput) {
  const safeTitle = clampString(input.title, 180) || 'Untitled Movie';
  const safeSlug = clampString(
    input.slug ? createSlug(input.slug) : createSlug(safeTitle),
    120,
  );
  const safePoster = clampString(input.posterUrl, 1000);
  const safeBackdrop = clampString(input.backdropUrl || safePoster, 1000);

  return {
    slug: safeSlug,
    title: safeTitle,
    subtitle: clampString(input.subtitle, 160),
    category: input.category,
    status: (input.status === 'draft' ? 'draft' : 'published') as MovieStatus,
    tags: sanitizeStringList(input.tags, 10, 40),
    year: normalizeYear(input.year),
    duration: clampString(input.duration, 40),
    language: clampString(input.language, 80),
    rating: clampString(input.rating || '8.5', 10),
    director: clampString(input.director, 100),
    cast: sanitizeStringList(input.cast, 15, 80),
    publishedAt: normalizeDate(input.publishedAt),
    posterUrl: safePoster,
    backdropUrl: safeBackdrop,
    artTheme: clampString(input.artTheme || 'crimson-noir', 40),
    videoUrl: clampString(input.videoUrl, 1000),
    ctaLabel: clampString(input.ctaLabel || 'Watch Latest Movie', 80),
    synopsis: clampString(input.synopsis, 2000),
    featuredRank: normalizeRank(input.featuredRank),
  };
}

export async function checkIsAdmin(
  uid: string,
  email: string | null,
  emailVerified: boolean,
): Promise<boolean> {
  if (!emailVerified) return false;
  if (email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()) {
    return true;
  }
  try {
    const snap = await getDoc(doc(db, ADMINS_COLLECTION, uid));
    return snap.exists();
  } catch {
    return false;
  }
}

export function subscribePublishedMovies(
  onData: (movies: MovieItem[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const q = query(
    collection(db, MOVIES_COLLECTION),
    where('status', '==', 'published'),
    limit(100),
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((docSnap) => mapDocToMovie(docSnap.id, docSnap.data()));
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, MOVIES_COLLECTION);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export function subscribeAllMoviesAdmin(
  onData: (movies: MovieItem[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const q = query(collection(db, MOVIES_COLLECTION), limit(150));

  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((docSnap) => mapDocToMovie(docSnap.id, docSnap.data()));
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, MOVIES_COLLECTION);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export async function createMovieInFirestore(
  input: MovieWriteInput,
  authorUid: string,
): Promise<string> {
  const movieId = createSafeDocId('mv');
  const fields = buildSanitizedMovieFields(input);
  const path = `${MOVIES_COLLECTION}/${movieId}`;

  try {
    await setDoc(doc(db, MOVIES_COLLECTION, movieId), {
      ...fields,
      authorId: authorUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return movieId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateMovieInFirestore(
  movieId: string,
  input: MovieWriteInput,
): Promise<void> {
  const fields = buildSanitizedMovieFields(input);
  const path = `${MOVIES_COLLECTION}/${movieId}`;

  try {
    await updateDoc(doc(db, MOVIES_COLLECTION, movieId), {
      ...fields,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteMovieInFirestore(movieId: string): Promise<void> {
  const path = `${MOVIES_COLLECTION}/${movieId}`;
  try {
    await deleteDoc(doc(db, MOVIES_COLLECTION, movieId));
    await deleteMovieStatsAdmin(movieId);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function seedStarterMoviesToFirestore(authorUid: string): Promise<number> {
  const starterBatch = DEFAULT_MOVIES.slice(0, 10);
  const batch = writeBatch(db);

  starterBatch.forEach((movie) => {
    const safeId = movie.id.replace(/[^a-zA-Z0-9_-]/g, '');
    const fields = buildSanitizedMovieFields({
      slug: movie.slug,
      title: movie.title,
      subtitle: movie.subtitle || '',
      category: movie.category,
      status: 'published',
      tags: movie.tags,
      year: movie.year,
      duration: movie.duration,
      language: movie.language,
      rating: movie.rating,
      director: movie.director,
      cast: movie.cast,
      publishedAt: movie.publishedAt,
      posterUrl: movie.posterUrl || '',
      backdropUrl: movie.backdropUrl || movie.posterUrl || '',
      artTheme: movie.artTheme,
      videoUrl: movie.videoUrl,
      ctaLabel: 'Watch Latest Movie',
      synopsis: movie.synopsis,
      featuredRank: movie.featuredRank || 0,
    });

    batch.set(doc(db, MOVIES_COLLECTION, safeId), {
      ...fields,
      authorId: authorUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });

  try {
    await batch.commit();
    return starterBatch.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, MOVIES_COLLECTION);
  }
}
