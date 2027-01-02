import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  ArrowLeft,
  ArrowUpDown,
  BarChart3,
  Check,
  Database,
  ExternalLink,
  Eye,
  Film,
  LogIn,
  LogOut,
  Megaphone,
  Pencil,
  Play,
  Plus,
  Search,
  ShieldAlert,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import {
  createDefaultAdSlotMap,
  createDefaultDirectLinkPopup,
  subscribeAllAdSlotsAdmin,
  subscribeDirectLinkPopupAdmin,
  type AdSlotConfig,
  type AdSlotId,
  type DirectLinkPopupConfig,
} from '../lib/adService';
import {
  ONLINE_WINDOW_MS,
  subscribeMovieStatsAdmin,
  subscribeOnlinePresenceAdmin,
  type OnlineSessionRecord,
} from '../lib/analyticsService';
import { BOOTSTRAPPED_ADMIN_EMAIL, auth, googleProvider } from '../lib/firebase';
import {
  createMovieInFirestore,
  deleteMovieInFirestore,
  seedStarterMoviesToFirestore,
  subscribeAllMoviesAdmin,
  updateMovieInFirestore,
  type MovieWriteInput,
} from '../lib/movieService';
import type {
  AppRoute,
  MovieCategory,
  MovieItem,
  MovieStatus,
  PosterArtTheme,
} from '../types/movie';
import { resolveVideoSource } from '../utils/video';
import { AdSettingsPanel } from './AdSettingsPanel';
import { PosterArt } from './PosterArt';

interface AdminPageProps {
  user: User | null;
  authReady: boolean;
  isAdmin: boolean;
  adminCheckDone: boolean;
  onNavigate: (route: AppRoute) => void;
}

const ART_THEMES: Array<{ value: PosterArtTheme; label: string }> = [
  { value: 'crimson-noir', label: 'Crimson Noir' },
  { value: 'dhaka-monsoon', label: 'Dhaka Monsoon' },
  { value: 'orbital-red', label: 'Orbital Sci-Fi' },
  { value: 'harbor-gold', label: 'Harbor Gold' },
  { value: 'coastal-mist', label: 'Coastal Mist' },
  { value: 'midnight-express', label: 'Midnight Express' },
  { value: 'emerald-shadow', label: 'Emerald Shadow' },
  { value: 'cobalt-pulse', label: 'Cobalt Pulse' },
  { value: 'velvet-dusk', label: 'Velvet Dusk' },
];

interface BloggerEntry {
  title?: { $t?: string };
  published?: { $t?: string };
  content?: { $t?: string };
  summary?: { $t?: string };
  category?: Array<{ term?: string }>;
  media$thumbnail?: { url?: string };
}

function parseBloggerEntries(rawJson: string): MovieWriteInput[] {
  const parsed = JSON.parse(rawJson);
  const entries: BloggerEntry[] = parsed?.feed?.entry || [];
  if (!Array.isArray(entries) || entries.length === 0) {
    throw new Error('No posts found in feed.entry.');
  }

  return entries.slice(0, 25).map((entry, idx): MovieWriteInput => {
    const title = entry.title?.$t?.trim() || `Imported Post ${idx + 1}`;
    const html = entry.content?.$t || entry.summary?.$t || '';
    const plainText = html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();

    const terms = (entry.category || []).map((c) => (c.term || '').toLowerCase());
    let category: MovieCategory = 'Movie';
    if (terms.some((t) => t.includes('drama') || t.includes('natok'))) {
      category = 'Drama';
    } else if (terms.some((t) => t.includes('netflix') || t.includes('series'))) {
      category = 'Netflix';
    }

    let posterUrl = entry.media$thumbnail?.url?.replace(/\/s72-c\//, '/s800/') || '';
    if (!posterUrl) {
      const imgMatch = html.match(/<img[^>]+src=["']([^"']+)["']/i);
      if (imgMatch) posterUrl = imgMatch[1];
    }

    let videoUrl = '';
    const driveMatch = html.match(
      /(https?:\/\/(?:drive|docs)\.google\.com\/(?:file\/d\/[a-zA-Z0-9_-]+[^\s"'<>]*|(?:open|uc)\?[^\s"'<>]*id=[a-zA-Z0-9_-]+[^\s"'<>]*))/i,
    );
    if (driveMatch) {
      videoUrl = driveMatch[1];
    } else {
      const ytMatch = html.match(
        /(https?:\/\/(?:www\.|m\.)?(?:youtube(?:-nocookie)?\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)[A-Za-z0-9_-]{11}[^\s"'<>]*)/i,
      );
      if (ytMatch) {
        videoUrl = ytMatch[1];
      } else {
        const mp4Match = html.match(/(https?:\/\/[^\s"'<>]+\.mp4(?:\?[^\s"'<>]*)?)/i);
        if (mp4Match) videoUrl = mp4Match[1];
      }
    }

    const publishedRaw = entry.published?.$t || new Date().toISOString();
    const publishedAt = publishedRaw.slice(0, 10);
    const yearNum = Number.parseInt(publishedAt.slice(0, 4), 10) || 2026;

    return {
      title,
      subtitle: '',
      category,
      status: 'published',
      tags: terms.length ? terms.slice(0, 4) : [category],
      year: yearNum,
      duration: category === 'Drama' ? '55m' : '2h 00m',
      language: category === 'Drama' ? 'Bangla' : 'English / Dubbed',
      rating: '8.3',
      director: 'FOX Movie',
      cast: ['Featured Cast'],
      publishedAt,
      posterUrl,
      backdropUrl: posterUrl,
      artTheme: ART_THEMES[idx % ART_THEMES.length].value,
      videoUrl,
      ctaLabel: 'Watch Latest Movie',
      synopsis: plainText.slice(0, 300) || 'Imported from Blogger feed.',
      featuredRank: 0,
    };
  });
}

export function AdminPage({
  user,
  authReady,
  isAdmin,
  adminCheckDone,
  onNavigate,
}: AdminPageProps) {
  const [adminMovies, setAdminMovies] = useState<MovieItem[]>([]);
  const [loadingMovies, setLoadingMovies] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);

  // Active editor state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [category, setCategory] = useState<MovieCategory>('Movie');
  const [status, setStatus] = useState<MovieStatus>('published');
  const [videoUrl, setVideoUrl] = useState('');
  const [posterUrl, setPosterUrl] = useState('');
  const [ctaLabel, setCtaLabel] = useState('Watch Latest Movie');
  const [year, setYear] = useState('2026');
  const [duration, setDuration] = useState('2h 05m');
  const [language, setLanguage] = useState('Bangla / English');
  const [director, setDirector] = useState('');
  const [castText, setCastText] = useState('');
  const [featuredRank, setFeaturedRank] = useState('0');
  const [artTheme, setArtTheme] = useState<PosterArtTheme>('crimson-noir');
  const [synopsis, setSynopsis] = useState('');
  const [showPreviewPlayer, setShowPreviewPlayer] = useState(false);

  const [saving, setSaving] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Active Admin section tab
  const [adminTab, setAdminTab] = useState<'catalog' | 'ads'>('catalog');
  const [adSlots, setAdSlots] = useState<Record<AdSlotId, AdSlotConfig>>(createDefaultAdSlotMap);
  const [popupConfig, setPopupConfig] = useState<DirectLinkPopupConfig>(
    createDefaultDirectLinkPopup,
  );

  // List controls
  const [listFilter, setListFilter] = useState<'All' | MovieCategory>('All');
  const [listSort, setListSort] = useState<'newest' | 'views'>('newest');
  const [listQuery, setListQuery] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Live analytics state (Admin-only)
  const [viewsByMovieId, setViewsByMovieId] = useState<Record<string, number>>({});
  const [presenceSessions, setPresenceSessions] = useState<OnlineSessionRecord[]>([]);
  const [nowTick, setNowTick] = useState<number>(() => Date.now());

  // Blogger importer
  const [showImporter, setShowImporter] = useState(false);
  const [bloggerJson, setBloggerJson] = useState('');
  const [importing, setImporting] = useState(false);

  const uid = user?.uid;

  useEffect(() => {
    if (!authReady || !uid || !isAdmin) {
      setLoadingMovies(false);
      return;
    }

    setLoadingMovies(true);
    const unsubMovies = subscribeAllMoviesAdmin(
      (list) => {
        const sorted = [...list].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
        setAdminMovies(sorted);
        setLoadingMovies(false);
      },
      (err) => {
        setFeedback({ type: 'err', text: err.message });
        setLoadingMovies(false);
      },
    );

    const unsubStats = subscribeMovieStatsAdmin(
      (viewMap) => {
        setViewsByMovieId(viewMap);
      },
      (err) => {
        console.error('Movie stats subscription error:', err);
      },
    );

    const unsubPresence = subscribeOnlinePresenceAdmin(
      (sessions) => {
        setPresenceSessions(sessions);
        setNowTick(Date.now());
      },
      (err) => {
        console.error('Online presence subscription error:', err);
      },
    );

    const unsubAds = subscribeAllAdSlotsAdmin(
      (slots) => {
        setAdSlots(slots);
      },
      (err) => {
        console.error('Ad slots subscription error:', err);
      },
    );

    const unsubPopup = subscribeDirectLinkPopupAdmin(
      (cfg) => {
        setPopupConfig(cfg);
      },
      (err) => {
        console.error('Popup settings subscription error:', err);
      },
    );

    const clockId = window.setInterval(() => {
      setNowTick(Date.now());
    }, 15_000);

    return () => {
      unsubMovies();
      unsubStats();
      unsubPresence();
      unsubAds();
      unsubPopup();
      window.clearInterval(clockId);
    };
  }, [authReady, uid, isAdmin]);

  const activeAdCount = useMemo(
    () =>
      Object.values(adSlots).filter((slot) => slot.enabled).length +
      (popupConfig.enabled ? 1 : 0),
    [adSlots, popupConfig.enabled],
  );

  const resolvedVideo = useMemo(() => resolveVideoSource(videoUrl), [videoUrl]);

  const activeSessions = useMemo(() => {
    return presenceSessions.filter(
      (session) =>
        session.status === 'online' && nowTick - session.lastSeenMs <= ONLINE_WINDOW_MS,
    );
  }, [presenceSessions, nowTick]);

  const watchingBySlug = useMemo(() => {
    const map: Record<string, number> = {};
    activeSessions.forEach((session) => {
      if (session.watchingSlug) {
        map[session.watchingSlug] = (map[session.watchingSlug] || 0) + 1;
      }
    });
    return map;
  }, [activeSessions]);

  const watchingNowTotal = useMemo(
    () => activeSessions.filter((s) => Boolean(s.watchingSlug)).length,
    [activeSessions],
  );

  const filteredMovies = useMemo(() => {
    const q = listQuery.trim().toLowerCase();
    const list = adminMovies.filter((m) => {
      if (listFilter !== 'All' && m.category !== listFilter) return false;
      if (!q) return true;
      return (
        m.title.toLowerCase().includes(q) ||
        (m.subtitle || '').toLowerCase().includes(q) ||
        m.category.toLowerCase().includes(q)
      );
    });

    if (listSort === 'views') {
      return [...list].sort(
        (a, b) => (viewsByMovieId[b.id] || 0) - (viewsByMovieId[a.id] || 0),
      );
    }

    return list;
  }, [adminMovies, listFilter, listQuery, listSort, viewsByMovieId]);

  const stats = useMemo(() => {
    const totalViews = adminMovies.reduce(
      (sum, movie) => sum + (viewsByMovieId[movie.id] || 0),
      0,
    );
    return {
      onlineNow: activeSessions.length,
      totalViews,
      total: adminMovies.length,
      movies: adminMovies.filter((m) => m.category === 'Movie').length,
      drama: adminMovies.filter((m) => m.category === 'Drama').length,
      netflix: adminMovies.filter((m) => m.category === 'Netflix').length,
    };
  }, [adminMovies, viewsByMovieId, activeSessions]);

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setSubtitle('');
    setCategory('Movie');
    setStatus('published');
    setVideoUrl('');
    setPosterUrl('');
    setCtaLabel('Watch Latest Movie');
    setYear('2026');
    setDuration('2h 05m');
    setLanguage('Bangla / English');
    setDirector('');
    setCastText('');
    setFeaturedRank('0');
    setArtTheme('crimson-noir');
    setSynopsis('');
    setShowPreviewPlayer(false);
  };

  const handleLoadForEdit = (item: MovieItem) => {
    setEditingId(item.id);
    setTitle(item.title);
    setSubtitle(item.subtitle || '');
    setCategory(item.category);
    setStatus(item.status || 'published');
    setVideoUrl(item.videoUrl || '');
    setPosterUrl(item.posterUrl || '');
    setCtaLabel(item.ctaLabel || 'Watch Latest Movie');
    setYear(String(item.year || 2026));
    setDuration(item.duration || '');
    setLanguage(item.language || '');
    setDirector(item.director || '');
    setCastText(item.cast.join(', '));
    setFeaturedRank(String(item.featuredRank || 0));
    setArtTheme(item.artTheme || 'crimson-noir');
    setSynopsis(item.synopsis || '');
    setShowPreviewPlayer(false);
    setFeedback(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleGoogleSignIn = async () => {
    setAuthError(null);
    setSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Google Sign-In failed. Please try again.',
      );
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    resetForm();
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!user) return;
    if (!title.trim()) {
      setFeedback({ type: 'err', text: 'Please enter a movie or drama title.' });
      return;
    }

    setSaving(true);
    setFeedback(null);

    const payload: MovieWriteInput = {
      title: title.trim(),
      subtitle: subtitle.trim(),
      category,
      status,
      tags: [category, year.trim() || '2026'],
      year: Number.parseInt(year, 10) || 2026,
      duration: duration.trim() || '2h 00m',
      language: language.trim() || 'Bangla / English',
      rating: '8.5',
      director: director.trim() || 'FOX Studio',
      cast: castText
        .split(',')
        .map((c) => c.trim())
        .filter(Boolean),
      publishedAt: new Date().toISOString().slice(0, 10),
      posterUrl: posterUrl.trim(),
      backdropUrl: posterUrl.trim(),
      artTheme,
      videoUrl: videoUrl.trim(),
      ctaLabel: ctaLabel.trim() || 'Watch Latest Movie',
      synopsis: synopsis.trim() || 'Watch online in HD.',
      featuredRank: Number.parseInt(featuredRank, 10) || 0,
    };

    try {
      if (editingId) {
        await updateMovieInFirestore(editingId, payload);
        setFeedback({ type: 'ok', text: `Updated "${payload.title}" in live catalog.` });
      } else {
        await createMovieInFirestore(payload, user.uid);
        setFeedback({ type: 'ok', text: `Published "${payload.title}" to live catalog.` });
      }
      resetForm();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Could not save to Firestore.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (movieId: string) => {
    setFeedback(null);
    try {
      await deleteMovieInFirestore(movieId);
      if (editingId === movieId) resetForm();
      setConfirmDeleteId(null);
      setFeedback({ type: 'ok', text: 'Title removed from live catalog.' });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to delete title.',
      });
    }
  };

  const handleSeedStarterCatalog = async () => {
    if (!user) return;
    setSeeding(true);
    setFeedback(null);
    try {
      const count = await seedStarterMoviesToFirestore(user.uid);
      setFeedback({
        type: 'ok',
        text: `Loaded ${count} starter titles into your live Firestore database.`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to load starter catalog.',
      });
    } finally {
      setSeeding(false);
    }
  };

  const handleBloggerImport = async () => {
    if (!user) return;
    setImporting(true);
    setFeedback(null);
    try {
      const items = parseBloggerEntries(bloggerJson);
      for (const item of items) {
        await createMovieInFirestore(item, user.uid);
      }
      setBloggerJson('');
      setShowImporter(false);
      setFeedback({
        type: 'ok',
        text: `Imported ${items.length} Blogger posts directly into Firestore.`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Invalid Blogger JSON feed.',
      });
    } finally {
      setImporting(false);
    }
  };

  // Loading auth state
  if (!authReady || (user && !adminCheckDone)) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-lg items-center justify-center px-5 text-center">
        <p className="text-sm font-medium text-neutral-400">Checking admin access...</p>
      </div>
    );
  }

  // Unauthenticated Sign-In Gate
  if (!user) {
    return (
      <section className="mx-auto flex min-h-[70vh] w-full max-w-[500px] items-center justify-center px-5 py-16">
        <div className="w-full rounded-xl border border-white/12 bg-[#121417] p-7 text-center sm:p-9">
          <h1 className="font-display text-2xl font-extrabold text-white">
            Admin Panel Sign In
          </h1>
          <p className="mt-2.5 text-sm leading-relaxed text-neutral-400">
            Sign in with your Google admin account to add, edit, or delete movies, Bangla dramas, and Google Drive or YouTube video links.
          </p>

          {authError && (
            <p className="mt-4 rounded-md border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300">
              {authError}
            </p>
          )}

          <button
            type="button"
            disabled={signingIn}
            onClick={handleGoogleSignIn}
            className="mt-6 inline-flex min-h-[46px] w-full cursor-pointer items-center justify-center gap-2.5 rounded-lg bg-[#e50914] px-5 text-sm font-bold text-white transition-colors hover:bg-[#ff1744] disabled:opacity-60"
          >
            <LogIn className="h-4 w-4" />
            <span>{signingIn ? 'Signing in...' : 'Sign in with Google'}</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate({ view: 'home' })}
            className="mt-4 inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-neutral-400 hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Return to Movie Site</span>
          </button>
        </div>
      </section>
    );
  }

  // Signed in, but not an authorized admin
  if (!isAdmin) {
    return (
      <section className="mx-auto flex min-h-[70vh] w-full max-w-[520px] items-center justify-center px-5 py-16">
        <div className="w-full rounded-xl border border-white/12 bg-[#121417] p-7 text-center sm:p-9">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-500/15 text-[#e50914]">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h1 className="font-display mt-4 text-xl font-extrabold text-white">
            Admin Access Required
          </h1>
          <p className="mt-2 text-sm text-neutral-400">
            Signed in as <strong className="text-neutral-200">{user.email}</strong>. Only the site admin ({BOOTSTRAPPED_ADMIN_EMAIL}) can publish or edit catalog items.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-md bg-[#e50914] px-5 text-sm font-semibold text-white hover:bg-[#ff1744]"
            >
              <LogOut className="h-4 w-4" />
              <span>Switch Account</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate({ view: 'home' })}
              className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-md border border-white/15 bg-white/5 px-5 text-sm font-semibold text-white hover:bg-white/10"
            >
              <span>Back to Site</span>
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="mx-auto w-full max-w-[1320px] px-4 py-8 sm:px-8 sm:py-10">
      {/* Top Admin Header */}
      <div className="mb-7 flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-6">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
            Admin Panel
          </h1>
          <p className="mt-1 text-sm text-neutral-400">
            Signed in as <span className="text-neutral-200">{user.email}</span> · Live Cloud Catalog
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setShowImporter((prev) => !prev)}
            className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-md border border-white/15 bg-white/5 px-3.5 text-sm font-semibold text-neutral-200 hover:bg-white/10"
          >
            <Upload className="h-4 w-4" />
            <span>Import Blogger</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate({ view: 'home' })}
            className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-md border border-white/15 bg-white/5 px-3.5 text-sm font-semibold text-neutral-200 hover:bg-white/10"
          >
            <ExternalLink className="h-4 w-4" />
            <span>View Site</span>
          </button>

          <button
            type="button"
            onClick={handleSignOut}
            className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-md border border-white/15 bg-white/5 px-3.5 text-sm font-semibold text-neutral-300 hover:border-red-500/40 hover:text-red-300"
          >
            <LogOut className="h-4 w-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {/* Live Analytics & Catalog KPI Strip */}
      <div className="mb-8 grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-6">
        <div className="rounded-lg border border-emerald-500/25 bg-[#121715] px-4 py-3.5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-emerald-300">Online Now</p>
            <Users className="h-4 w-4 text-emerald-400" />
          </div>
          <p className="font-display mt-1 text-2xl font-extrabold text-white tabular-nums">
            {stats.onlineNow.toLocaleString()}
          </p>
          <p className="mt-0.5 text-[11px] font-medium text-emerald-400/85 tabular-nums">
            {watchingNowTotal > 0
              ? `${watchingNowTotal} watching movies`
              : 'Live active visitors'}
          </p>
        </div>

        <div className="rounded-lg border border-[#e50914]/30 bg-[#171214] px-4 py-3.5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-neutral-300">Total Movie Views</p>
            <BarChart3 className="h-4 w-4 text-[#e50914]" />
          </div>
          <p className="font-display mt-1 text-2xl font-extrabold text-white tabular-nums">
            {stats.totalViews.toLocaleString()}
          </p>
          <p className="mt-0.5 text-[11px] font-medium text-neutral-400">
            All-time watches
          </p>
        </div>

        {[
          { label: 'Total Titles', value: stats.total },
          { label: 'Movies', value: stats.movies },
          { label: 'Drama / নাটক', value: stats.drama },
          { label: 'Netflix Series', value: stats.netflix },
        ].map((stat) => (
          <div
            key={stat.label}
            className="rounded-lg border border-white/10 bg-[#121417] px-4 py-3.5"
          >
            <p className="text-xs font-medium text-neutral-400">{stat.label}</p>
            <p className="font-display mt-1 text-2xl font-extrabold text-white tabular-nums">
              {stat.value.toLocaleString()}
            </p>
          </div>
        ))}
      </div>

      {/* Admin Section Switcher: Movies vs Ad Settings */}
      <div className="mb-7 flex flex-wrap items-center gap-2 border-b border-white/10 pb-4">
        <button
          type="button"
          onClick={() => setAdminTab('catalog')}
          className={`inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-md px-4 text-sm font-bold transition-colors ${
            adminTab === 'catalog'
              ? 'bg-[#e50914] text-white'
              : 'border border-white/12 bg-white/5 text-neutral-300 hover:bg-white/10 hover:text-white'
          }`}
        >
          <Film className="h-4 w-4" />
          <span>Movies &amp; Catalog</span>
        </button>

        <button
          type="button"
          onClick={() => setAdminTab('ads')}
          className={`inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-md px-4 text-sm font-bold transition-colors tabular-nums ${
            adminTab === 'ads'
              ? 'bg-[#e50914] text-white'
              : 'border border-white/12 bg-white/5 text-neutral-300 hover:bg-white/10 hover:text-white'
          }`}
        >
          <Megaphone className="h-4 w-4" />
          <span>Ad Settings ({activeAdCount}/6 Active)</span>
        </button>
      </div>

      {adminTab === 'ads' ? (
        <AdSettingsPanel adSlots={adSlots} popupConfig={popupConfig} adminUid={user.uid} />
      ) : (
        <>
          {/* Empty Database Starter Seed Banner */}
          {!loadingMovies && adminMovies.length === 0 && (
        <div className="mb-7 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-white/12 bg-[#14171c] p-5">
          <div>
            <p className="font-display text-base font-bold text-white">
              Your live cloud catalog is ready
            </p>
            <p className="mt-1 text-sm text-neutral-400">
              Add your first movie below, or load 10 starter titles into Firestore in one click.
            </p>
          </div>
          <button
            type="button"
            disabled={seeding}
            onClick={handleSeedStarterCatalog}
            className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-md bg-[#e50914] px-4 text-sm font-semibold text-white hover:bg-[#ff1744] disabled:opacity-60"
          >
            <Database className="h-4 w-4" />
            <span>{seeding ? 'Loading...' : 'Load Starter Catalog'}</span>
          </button>
        </div>
      )}

      {/* Optional Blogger Feed Importer Panel */}
      {showImporter && (
        <div className="mb-8 rounded-xl border border-white/12 bg-[#121417] p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-base font-bold text-white">
              Import Posts from Blogger Feed JSON
            </h2>
            <button
              type="button"
              onClick={() => setShowImporter(false)}
              className="cursor-pointer text-xs font-semibold text-neutral-400 hover:text-white"
            >
              Close
            </button>
          </div>
          <p className="mt-1 text-xs text-neutral-400">
            Paste JSON from{' '}
            <code className="font-mono text-neutral-200">
              https://yourblog.blogspot.com/feeds/posts/default?alt=json&amp;max-results=25
            </code>{' '}
            to import titles, posters, Google Drive, YouTube, and MP4 links into Firestore.
          </p>
          <textarea
            rows={5}
            value={bloggerJson}
            onChange={(e) => setBloggerJson(e.target.value)}
            placeholder='{"version":"1.0","feed":{"entry":[...]}}'
            className="mt-3 w-full rounded-lg border border-white/15 bg-[#0a0c10] p-3 font-mono text-xs text-neutral-200 placeholder:text-neutral-500 focus:border-[#e50914] focus:outline-none"
          />
          <button
            type="button"
            disabled={importing || !bloggerJson.trim()}
            onClick={handleBloggerImport}
            className="mt-3 inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-md bg-[#e50914] px-4 text-sm font-semibold text-white hover:bg-[#ff1744] disabled:opacity-50"
          >
            <Upload className="h-4 w-4" />
            <span>{importing ? 'Importing...' : 'Import to Database'}</span>
          </button>
        </div>
      )}

      {/* Status Toast / Feedback */}
      {feedback && (
        <div
          className={`mb-6 flex items-center gap-2 rounded-lg border px-4 py-3 text-sm font-medium ${
            feedback.type === 'ok'
              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
              : 'border-red-500/30 bg-red-500/10 text-red-300'
          }`}
        >
          {feedback.type === 'ok' && <Check className="h-4 w-4 shrink-0" />}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Two-Column Admin Workspace */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Left: Publish / Edit Movie Form */}
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-xl border border-white/12 bg-[#121417] p-5 sm:p-6 lg:col-span-6"
        >
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-lg font-extrabold text-white">
              {editingId ? 'Edit Title' : 'Add New Movie / Drama'}
            </h2>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="cursor-pointer text-xs font-semibold text-neutral-400 hover:text-white"
              >
                Cancel Edit
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="block sm:col-span-2">
              <span className="mb-1.5 block text-xs font-semibold text-neutral-300">
                Movie / Drama Title *
              </span>
              <input
                type="text"
                required
                maxLength={180}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., THE HARD WAY : Angelina Jolie | New Action Movie 2026"
                className="h-11 w-full rounded-md border border-white/15 bg-[#0b0d11] px-3.5 text-sm text-white placeholder:text-neutral-500 focus:border-[#e50914] focus:outline-none"
              />
            </label>

            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-neutral-300">
                Category Section
              </span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as MovieCategory)}
                className="h-11 w-full rounded-md border border-white/15 bg-[#0b0d11] px-3 text-sm text-white focus:border-[#e50914] focus:outline-none"
              >
                <option value="Movie">Movie</option>
                <option value="Drama">Drama / নাটক</option>
                <option value="Netflix">Netflix</option>
              </select>
            </label>

            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-neutral-300">
                Visibility
              </span>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as MovieStatus)}
                className="h-11 w-full rounded-md border border-white/15 bg-[#0b0d11] px-3 text-sm text-white focus:border-[#e50914] focus:outline-none"
              >
                <option value="published">Published (Visible to Users)</option>
                <option value="draft">Draft (Admin Only)</option>
              </select>
            </label>

            {/* Google Drive / YouTube / MP4 Link Input */}
            <div className="sm:col-span-2">
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-neutral-300">
                  Video Link (Google Drive, YouTube, or MP4) *
                </span>
                <input
                  type="url"
                  required
                  maxLength={1000}
                  value={videoUrl}
                  onChange={(e) => {
                    setVideoUrl(e.target.value);
                    setShowPreviewPlayer(false);
                  }}
                  placeholder="https://drive.google.com/file/d/.../view  OR  https://youtu.be/..."
                  className="h-11 w-full rounded-md border border-white/15 bg-[#0b0d11] px-3.5 text-sm text-white placeholder:text-neutral-500 focus:border-[#e50914] focus:outline-none"
                />
              </label>

              <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-neutral-400">
                  {videoUrl.trim() ? (
                    <>
                      Detected:{' '}
                      <strong className="text-emerald-400">{resolvedVideo.label}</strong>
                    </>
                  ) : (
                    'Tip: For Google Drive, set Share access to "Anyone with the link".'
                  )}
                </span>

                {resolvedVideo.kind !== 'none' && (
                  <button
                    type="button"
                    onClick={() => setShowPreviewPlayer((prev) => !prev)}
                    className="inline-flex cursor-pointer items-center gap-1 font-semibold text-[#e50914] hover:text-[#ff1744]"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" />
                    <span>{showPreviewPlayer ? 'Hide Preview' : 'Test Video Preview'}</span>
                  </button>
                )}
              </div>

              {showPreviewPlayer && resolvedVideo.kind !== 'none' && (
                <div className="relative mt-3 aspect-video w-full overflow-hidden rounded-lg border border-white/15 bg-black">
                  {resolvedVideo.kind === 'mp4' ? (
                    <video controls playsInline className="h-full w-full bg-black">
                      <source src={resolvedVideo.src} type="video/mp4" />
                    </video>
                  ) : (
                    <iframe
                      src={resolvedVideo.src}
                      title="Admin video preview"
                      allow="autoplay; fullscreen; picture-in-picture"
                      allowFullScreen
                      className="h-full w-full border-0"
                    />
                  )}
                  {resolvedVideo.kind === 'gdrive' && (
                    <div
                      aria-hidden="true"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                      }}
                      className="pointer-events-auto absolute top-0 right-0 z-20 h-[44px] w-[52px] bg-black select-none sm:h-[54px] sm:w-[64px]"
                    />
                  )}
                </div>
              )}
            </div>

            <label className="block sm:col-span-2">
              <span className="mb-1.5 block text-xs font-semibold text-neutral-300">
                Cover / Poster Image URL (optional — auto-uses YouTube / Drive thumbnail)
              </span>
              <input
                type="url"
                maxLength={1000}
                value={posterUrl}
                onChange={(e) => setPosterUrl(e.target.value)}
                placeholder="https://..."
                className="h-11 w-full rounded-md border border-white/15 bg-[#0b0d11] px-3.5 text-sm text-white placeholder:text-neutral-500 focus:border-[#e50914] focus:outline-none"
              />
            </label>

            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-neutral-300">
                Watch Button Text
              </span>
              <input
                type="text"
                maxLength={80}
                value={ctaLabel}
                onChange={(e) => setCtaLabel(e.target.value)}
                placeholder="Watch Latest Movie"
                className="h-10 w-full rounded-md border border-white/15 bg-[#0b0d11] px-3 text-sm text-white focus:border-[#e50914] focus:outline-none"
              />
            </label>

            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-neutral-300">
                Fallback Poster Art
              </span>
              <select
                value={artTheme}
                onChange={(e) => setArtTheme(e.target.value as PosterArtTheme)}
                className="h-10 w-full rounded-md border border-white/15 bg-[#0b0d11] px-3 text-sm text-white focus:border-[#e50914] focus:outline-none"
              >
                {ART_THEMES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-neutral-300">
                Year
              </span>
              <input
                type="number"
                min={1900}
                max={2100}
                value={year}
                onChange={(e) => setYear(e.target.value)}
                className="h-10 w-full rounded-md border border-white/15 bg-[#0b0d11] px-3 text-sm text-white focus:border-[#e50914] focus:outline-none"
              />
            </label>

            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-neutral-300">
                Duration / Episodes
              </span>
              <input
                type="text"
                maxLength={40}
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                placeholder="2h 10m or 8 Episodes"
                className="h-10 w-full rounded-md border border-white/15 bg-[#0b0d11] px-3 text-sm text-white focus:border-[#e50914] focus:outline-none"
              />
            </label>

            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-neutral-300">
                Language
              </span>
              <input
                type="text"
                maxLength={80}
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                placeholder="Bangla / Hindi Dub / English"
                className="h-10 w-full rounded-md border border-white/15 bg-[#0b0d11] px-3 text-sm text-white focus:border-[#e50914] focus:outline-none"
              />
            </label>

            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-neutral-300">
                Subtitle / Tagline (optional)
              </span>
              <input
                type="text"
                maxLength={160}
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                placeholder="New Action Movie 2026"
                className="h-10 w-full rounded-md border border-white/15 bg-[#0b0d11] px-3 text-sm text-white focus:border-[#e50914] focus:outline-none"
              />
            </label>

            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-neutral-300">
                Director
              </span>
              <input
                type="text"
                maxLength={100}
                value={director}
                onChange={(e) => setDirector(e.target.value)}
                placeholder="Director name"
                className="h-10 w-full rounded-md border border-white/15 bg-[#0b0d11] px-3 text-sm text-white focus:border-[#e50914] focus:outline-none"
              />
            </label>

            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-neutral-300">
                Netflix Rank (optional, 1-10)
              </span>
              <input
                type="number"
                min={0}
                max={999}
                value={featuredRank}
                onChange={(e) => setFeaturedRank(e.target.value)}
                className="h-10 w-full rounded-md border border-white/15 bg-[#0b0d11] px-3 text-sm text-white focus:border-[#e50914] focus:outline-none"
              />
            </label>

            <label className="block sm:col-span-2">
              <span className="mb-1.5 block text-xs font-semibold text-neutral-300">
                Cast (comma separated)
              </span>
              <input
                type="text"
                value={castText}
                onChange={(e) => setCastText(e.target.value)}
                placeholder="Actor 1, Actor 2, Actor 3"
                className="h-10 w-full rounded-md border border-white/15 bg-[#0b0d11] px-3 text-sm text-white focus:border-[#e50914] focus:outline-none"
              />
            </label>

            <label className="block sm:col-span-2">
              <span className="mb-1.5 block text-xs font-semibold text-neutral-300">
                Synopsis / Story
              </span>
              <textarea
                rows={3}
                maxLength={2000}
                value={synopsis}
                onChange={(e) => setSynopsis(e.target.value)}
                placeholder="Short story summary shown in Movie Info..."
                className="w-full rounded-md border border-white/15 bg-[#0b0d11] p-3 text-sm text-white placeholder:text-neutral-500 focus:border-[#e50914] focus:outline-none"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-md bg-[#e50914] px-6 text-sm font-bold text-white transition-colors hover:bg-[#ff1744] disabled:opacity-60"
            >
              <Plus className="h-4 w-4" />
              <span>
                {saving
                  ? 'Saving...'
                  : editingId
                    ? 'Save Changes'
                    : 'Publish to Site'}
              </span>
            </button>

            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="inline-flex min-h-[44px] cursor-pointer items-center rounded-md border border-white/15 bg-white/5 px-4 text-sm font-semibold text-neutral-200 hover:bg-white/10"
              >
                New Post
              </button>
            )}
          </div>
        </form>

        {/* Right: Live Published Catalog Manager */}
        <div className="flex flex-col rounded-xl border border-white/12 bg-[#121417] p-5 sm:p-6 lg:col-span-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2.5">
            <h2 className="font-display text-lg font-extrabold text-white tabular-nums">
              Database Catalog ({filteredMovies.length})
            </h2>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setListSort((prev) => (prev === 'newest' ? 'views' : 'newest'))
                }
                className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border border-white/12 bg-[#0b0d11] px-2.5 text-xs font-semibold text-neutral-300 transition-colors hover:border-white/25 hover:text-white"
              >
                <ArrowUpDown className="h-3.5 w-3.5" />
                <span>{listSort === 'views' ? 'Most Viewed' : 'Newest'}</span>
              </button>

              <div className="flex items-center gap-1 rounded-lg bg-[#0b0d11] p-1">
                {(['All', 'Movie', 'Drama', 'Netflix'] as const).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setListFilter(cat)}
                    className={`cursor-pointer rounded px-2.5 py-1 text-xs font-semibold transition-colors ${
                      listFilter === cat
                        ? 'bg-[#e50914] text-white'
                        : 'text-neutral-400 hover:text-white'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="relative mb-4">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-neutral-500"
            />
            <input
              type="search"
              value={listQuery}
              onChange={(e) => setListQuery(e.target.value)}
              placeholder="Search your uploaded titles..."
              className="h-10 w-full rounded-md border border-white/15 bg-[#0b0d11] pr-3 pl-9 text-sm text-white placeholder:text-neutral-500 focus:border-[#e50914] focus:outline-none"
            />
          </div>

          {loadingMovies ? (
            <div className="py-12 text-center text-sm text-neutral-400">
              Loading cloud catalog...
            </div>
          ) : filteredMovies.length === 0 ? (
            <div className="rounded-lg border border-white/10 bg-[#0b0d11] px-4 py-12 text-center text-sm text-neutral-400">
              No titles in Firestore matching this filter yet.
            </div>
          ) : (
            <div className="max-h-[680px] divide-y divide-white/10 overflow-y-auto pr-1">
              {filteredMovies.map((item) => {
                const sourceInfo = resolveVideoSource(item.videoUrl);
                const viewCount = viewsByMovieId[item.id] || 0;
                const liveWatching = watchingBySlug[item.slug] || 0;
                return (
                  <div
                    key={item.id}
                    className="flex items-center gap-3.5 py-3.5 first:pt-1"
                  >
                    <div className="h-16 w-12 shrink-0 overflow-hidden rounded bg-[#1a1d22]">
                      <PosterArt movie={item} />
                    </div>

                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold text-white">
                        {item.title}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-neutral-400 tabular-nums">
                        <span className="font-semibold text-neutral-200">
                          {item.category}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{sourceInfo.label}</span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={
                            item.status === 'draft' ? 'text-amber-400' : 'text-emerald-400'
                          }
                        >
                          {item.status === 'draft' ? 'Draft' : 'Published'}
                        </span>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs tabular-nums">
                        <span className="inline-flex items-center gap-1 font-semibold text-neutral-200">
                          <Eye className="h-3.5 w-3.5 text-[#e50914]" />
                          <span>
                            {viewCount.toLocaleString()}{' '}
                            {viewCount === 1 ? 'view' : 'views'}
                          </span>
                        </span>
                        {liveWatching > 0 && (
                          <span className="font-semibold text-emerald-400">
                            · {liveWatching} watching now
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        title="Open Watch Page"
                        aria-label={`Open ${item.title}`}
                        onClick={() => onNavigate({ view: 'watch', slug: item.slug })}
                        className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-md border border-white/12 bg-white/5 text-neutral-300 hover:bg-white/10 hover:text-white"
                      >
                        <Eye className="h-4 w-4" />
                      </button>

                      <button
                        type="button"
                        title="Edit"
                        aria-label={`Edit ${item.title}`}
                        onClick={() => handleLoadForEdit(item)}
                        className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-md border border-white/12 bg-white/5 text-neutral-300 hover:bg-white/10 hover:text-white"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>

                      {confirmDeleteId === item.id ? (
                        <button
                          type="button"
                          onClick={() => handleDelete(item.id)}
                          className="inline-flex h-9 cursor-pointer items-center rounded-md bg-red-600 px-2.5 text-xs font-bold text-white hover:bg-red-500"
                        >
                          Confirm
                        </button>
                      ) : (
                        <button
                          type="button"
                          title="Delete"
                          aria-label={`Delete ${item.title}`}
                          onClick={() => setConfirmDeleteId(item.id)}
                          className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-md border border-white/12 bg-white/5 text-neutral-400 hover:border-red-500/40 hover:bg-red-500/15 hover:text-red-400"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
        </>
      )}
    </section>
  );
}
