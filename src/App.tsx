import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { AdminPage } from './components/AdminPage';
import { AdSlotView } from './components/AdSlotView';
import { CatalogGridView } from './components/CatalogGridView';
import { DirectLinkPopupOverlay } from './components/DirectLinkPopupOverlay';
import { Hero } from './components/Hero';
import { MovieRow } from './components/MovieRow';
import { Navbar } from './components/Navbar';
import { WatchPage } from './components/WatchPage';
import { DEFAULT_MOVIES } from './data/movies';
import {
  subscribeEnabledAdSlots,
  subscribeEnabledDirectLinkPopup,
  type AdSlotConfig,
  type AdSlotId,
  type DirectLinkPopupConfig,
} from './lib/adService';
import { auth } from './lib/firebase';
import {
  HEARTBEAT_INTERVAL_MS,
  getOrCreateVisitorSessionId,
  recordMovieView,
  upsertVisitorPresence,
} from './lib/analyticsService';
import { checkIsAdmin, subscribePublishedMovies } from './lib/movieService';
import type { AppRoute, MovieCategory, MovieItem } from './types/movie';

const WATCHLIST_STORAGE_KEY = 'fox_movie_watchlist_v1';

function parseRouteFromLocation(): AppRoute {
  const path = window.location.pathname.replace(/\/+$/, '') || '/';
  const params = new URLSearchParams(window.location.search);

  if (path === '/admin') {
    return { view: 'admin' };
  }

  if (path.startsWith('/watch/')) {
    const slug = decodeURIComponent(path.slice('/watch/'.length));
    if (slug) return { view: 'watch', slug };
  }

  if (path.startsWith('/category/')) {
    const raw = decodeURIComponent(path.slice('/category/'.length)).toLowerCase();
    if (raw === 'movie' || raw === 'movies') return { view: 'category', category: 'Movie' };
    if (raw === 'drama') return { view: 'category', category: 'Drama' };
    if (raw === 'netflix') return { view: 'category', category: 'Netflix' };
    if (raw === 'latest') return { view: 'category', category: 'Latest' };
  }

  if (path === '/search') {
    return { view: 'search', query: params.get('q') || '' };
  }

  if (path === '/watchlist') {
    return { view: 'watchlist' };
  }

  return { view: 'home' };
}

function routeToPath(route: AppRoute): string {
  switch (route.view) {
    case 'home':
      return '/';
    case 'admin':
      return '/admin';
    case 'watch':
      return `/watch/${encodeURIComponent(route.slug)}`;
    case 'category':
      return `/category/${route.category.toLowerCase()}`;
    case 'search':
      return route.query
        ? `/search?q=${encodeURIComponent(route.query)}`
        : '/search';
    case 'watchlist':
      return '/watchlist';
  }
}

function loadStoredWatchlist(): string[] {
  try {
    const raw = localStorage.getItem(WATCHLIST_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [cloudMovies, setCloudMovies] = useState<MovieItem[] | null>(null);
  const [enabledAdSlots, setEnabledAdSlots] = useState<Partial<Record<AdSlotId, AdSlotConfig>>>({});
  const [directLinkPopup, setDirectLinkPopup] = useState<DirectLinkPopupConfig | null>(null);
  const [watchlistIds, setWatchlistIds] = useState<string[]>(loadStoredWatchlist);
  const [route, setRoute] = useState<AppRoute>(parseRouteFromLocation);
  const [searchCategoryFilter, setSearchCategoryFilter] = useState<'All' | MovieCategory>('All');

  // Firebase Auth state
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminCheckDone, setAdminCheckDone] = useState(false);

  // Subscribe to Firebase Auth
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        setIsAdmin(false);
        setAdminCheckDone(true);
        return;
      }
      setAdminCheckDone(false);
      void checkIsAdmin(
        nextUser.uid,
        nextUser.email,
        nextUser.emailVerified,
      ).then((allowed) => {
        setIsAdmin(allowed);
        setAdminCheckDone(true);
      });
    });
    return unsub;
  }, []);

  // Subscribe to public published movies in Firestore
  useEffect(() => {
    const unsub = subscribePublishedMovies(
      (list) => {
        setCloudMovies(list);
      },
      (err) => {
        console.error('Public catalog subscription error:', err);
        setCloudMovies((prev) => prev ?? []);
      },
    );
    return unsub;
  }, []);

  // Subscribe to enabled admin-managed ad slots
  useEffect(() => {
    const unsub = subscribeEnabledAdSlots(
      (slots) => {
        setEnabledAdSlots(slots);
      },
      (err) => {
        console.error('Ad slots subscription error:', err);
      },
    );
    return unsub;
  }, []);

  // Subscribe to enabled fullscreen direct-link popup
  useEffect(() => {
    const unsub = subscribeEnabledDirectLinkPopup(
      (cfg) => {
        setDirectLinkPopup(cfg);
      },
      (err) => {
        console.error('Direct-link popup subscription error:', err);
      },
    );
    return unsub;
  }, []);

  // Display Firestore movies as soon as at least 1 published movie exists;
  // otherwise show starter showcase movies so first visit is never empty.
  const movies = useMemo<MovieItem[]>(() => {
    if (cloudMovies && cloudMovies.length > 0) {
      return cloudMovies;
    }
    return DEFAULT_MOVIES;
  }, [cloudMovies]);

  useEffect(() => {
    try {
      localStorage.setItem(WATCHLIST_STORAGE_KEY, JSON.stringify(watchlistIds));
    } catch {
      // Ignore restricted storage errors
    }
  }, [watchlistIds]);

  useEffect(() => {
    const handlePopState = () => {
      setRoute(parseRouteFromLocation());
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Track anonymous live visitor presence for the Admin Panel online counter
  const currentPath = routeToPath(route);
  const currentWatchingSlug = route.view === 'watch' ? route.slug : '';

  useEffect(() => {
    const sessionId = getOrCreateVisitorSessionId();
    const sendOnline = () => {
      if (document.visibilityState === 'hidden') return;
      void upsertVisitorPresence({
        sessionId,
        status: 'online',
        path: currentPath,
        watchingSlug: currentWatchingSlug,
      });
    };

    const initialTimer = window.setTimeout(sendOnline, 400);
    const intervalId = window.setInterval(sendOnline, HEARTBEAT_INTERVAL_MS);

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        sendOnline();
      }
    };

    const handlePageHide = () => {
      void upsertVisitorPresence({
        sessionId,
        status: 'offline',
        path: currentPath,
        watchingSlug: currentWatchingSlug,
      });
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('pagehide', handlePageHide);

    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('pagehide', handlePageHide);
    };
  }, [currentPath, currentWatchingSlug]);

  const navigate = (nextRoute: AppRoute) => {
    const nextPath = routeToPath(nextRoute);
    if (window.location.pathname + window.location.search !== nextPath) {
      window.history.pushState(null, '', nextPath);
    }
    setRoute(nextRoute);
    if (nextRoute.view === 'search') {
      setSearchCategoryFilter('All');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleQuickJump = (sectionId: string, category?: 'Latest' | MovieCategory) => {
    if (route.view === 'home') {
      const target = document.getElementById(sectionId);
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
    }
    if (category) {
      navigate({ view: 'category', category });
    }
  };

  const handleSelectMovie = (movie: MovieItem) => {
    navigate({ view: 'watch', slug: movie.slug });
  };

  const handleToggleSave = (movieId: string) => {
    setWatchlistIds((prev) =>
      prev.includes(movieId) ? prev.filter((id) => id !== movieId) : [...prev, movieId],
    );
  };

  const latestList = useMemo(
    () => [...movies].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)),
    [movies],
  );
  const movieList = useMemo(
    () => latestList.filter((m) => m.category === 'Movie'),
    [latestList],
  );
  const dramaList = useMemo(
    () => latestList.filter((m) => m.category === 'Drama'),
    [latestList],
  );
  const netflixList = useMemo(
    () =>
      latestList
        .filter((m) => m.category === 'Netflix')
        .sort((a, b) => (a.featuredRank ?? 99) - (b.featuredRank ?? 99)),
    [latestList],
  );

  const activeWatchMovie = useMemo(() => {
    if (route.view !== 'watch') return null;
    return movies.find((m) => m.slug === route.slug) || movies[0] || null;
  }, [movies, route]);

  const isActiveWatchCloudMovie = useMemo(() => {
    if (!activeWatchMovie || !cloudMovies) return false;
    return cloudMovies.some((m) => m.id === activeWatchMovie.id);
  }, [activeWatchMovie, cloudMovies]);

  // Increment per-movie view counter once per visitor session when viewing a published movie
  useEffect(() => {
    if (route.view !== 'watch' || !activeWatchMovie || !isActiveWatchCloudMovie) return;
    void recordMovieView(activeWatchMovie.id);
  }, [route.view, activeWatchMovie, isActiveWatchCloudMovie]);

  const searchResults = useMemo(() => {
    if (route.view !== 'search') return [];
    const q = route.query.trim().toLowerCase();
    return latestList.filter((m) => {
      if (searchCategoryFilter !== 'All' && m.category !== searchCategoryFilter) {
        return false;
      }
      if (!q) return true;
      const haystack = [
        m.title,
        m.subtitle || '',
        m.category,
        m.language,
        m.director,
        m.synopsis,
        ...m.tags,
        ...m.cast,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [latestList, route, searchCategoryFilter]);

  const categoryResults = useMemo(() => {
    if (route.view !== 'category') return [];
    if (route.category === 'Latest') return latestList;
    if (route.category === 'Movie') return movieList;
    if (route.category === 'Drama') return dramaList;
    return netflixList;
  }, [route, latestList, movieList, dramaList, netflixList]);

  const watchlistMovies = useMemo(
    () => latestList.filter((m) => watchlistIds.includes(m.id)),
    [latestList, watchlistIds],
  );

  const showHero = route.view === 'home' || route.view === 'watch';

  return (
    <div className="flex min-h-screen flex-col bg-[#030405] text-[#f5f6f8]">
      <Navbar currentRoute={route} onNavigate={navigate} />

      {showHero && (
        <Hero
          onSearch={(q) => navigate({ view: 'search', query: q })}
          onQuickJump={handleQuickJump}
        />
      )}

      <main className="flex-1 bg-[#030405]">
        {route.view === 'home' && (
          <div className="mx-auto w-full max-w-[1260px] px-4 pb-20 sm:px-8">
            <AdSlotView slot={enabledAdSlots['home-top']} className="pt-2 pb-4" />

            <MovieRow
              id="latest"
              title="Latest Posts"
              movies={latestList.slice(0, 12)}
              onSelectMovie={handleSelectMovie}
              onViewAll={() => navigate({ view: 'category', category: 'Latest' })}
            />

            <MovieRow
              id="movies"
              title="Movie"
              movies={movieList}
              onSelectMovie={handleSelectMovie}
              onViewAll={() => navigate({ view: 'category', category: 'Movie' })}
            />

            <AdSlotView slot={enabledAdSlots['home-mid']} className="my-5" />

            <MovieRow
              id="drama"
              title="Drama / নাটক"
              movies={dramaList}
              onSelectMovie={handleSelectMovie}
              onViewAll={() => navigate({ view: 'category', category: 'Drama' })}
            />

            <MovieRow
              id="netflix"
              title="Netflix"
              movies={netflixList}
              numbered
              onSelectMovie={handleSelectMovie}
              onViewAll={() => navigate({ view: 'category', category: 'Netflix' })}
            />
          </div>
        )}

        {route.view === 'watch' && activeWatchMovie && (
          <WatchPage
            movie={activeWatchMovie}
            allMovies={movies}
            adSlots={enabledAdSlots}
            isSaved={watchlistIds.includes(activeWatchMovie.id)}
            onToggleSave={handleToggleSave}
            onSelectMovie={handleSelectMovie}
            onNavigate={navigate}
          />
        )}

        {route.view === 'admin' && (
          <AdminPage
            user={user}
            authReady={authReady}
            isAdmin={isAdmin}
            adminCheckDone={adminCheckDone}
            onNavigate={navigate}
          />
        )}

        {route.view === 'category' && (
          <CatalogGridView
            heading={
              route.category === 'Drama'
                ? 'Drama / নাটক'
                : route.category === 'Latest'
                  ? 'Latest Posts'
                  : route.category
            }
            subtitle="Complete curated catalog"
            movies={categoryResults}
            onSearchSubmit={(q) => navigate({ view: 'search', query: q })}
            onSelectMovie={handleSelectMovie}
            onNavigate={navigate}
          />
        )}

        {route.view === 'search' && (
          <CatalogGridView
            heading={
              route.query ? `Search Results for "${route.query}"` : 'Browse All Titles'
            }
            subtitle="Instant catalog search"
            movies={searchResults}
            initialSearch={route.query}
            activeCategoryFilter={searchCategoryFilter}
            onCategoryChange={setSearchCategoryFilter}
            onSearchSubmit={(q) => navigate({ view: 'search', query: q })}
            onSelectMovie={handleSelectMovie}
            onNavigate={navigate}
          />
        )}

        {route.view === 'watchlist' && (
          <CatalogGridView
            heading="My Watchlist"
            subtitle="Saved in this browser"
            movies={watchlistMovies}
            onSearchSubmit={(q) => navigate({ view: 'search', query: q })}
            onSelectMovie={handleSelectMovie}
            onNavigate={navigate}
          />
        )}
      </main>

      {/* Clean Quiet Footer */}
      <footer className="border-t border-white/10 bg-[#050608] py-9 text-sm text-neutral-400">
        <div className="mx-auto flex w-full max-w-[1260px] flex-col items-center justify-between gap-4 px-4 sm:flex-row sm:px-8">
          <p className="text-center sm:text-left">
            &copy; {new Date().getFullYear()} FOX Movie — All Rights Reserved.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-6 text-xs font-semibold text-neutral-400">
            <button
              type="button"
              onClick={() => navigate({ view: 'home' })}
              className="cursor-pointer transition-colors hover:text-white"
            >
              Home
            </button>
            <button
              type="button"
              onClick={() => navigate({ view: 'watchlist' })}
              className="cursor-pointer transition-colors hover:text-white tabular-nums"
            >
              Watchlist ({watchlistIds.length})
            </button>
            <button
              type="button"
              onClick={() => navigate({ view: 'admin' })}
              className="cursor-pointer transition-colors hover:text-[#e50914]"
            >
              Admin Panel
            </button>
          </div>
        </div>
      </footer>
      {/* Sticky Footer Ad Banner & Timed Fullscreen Direct-Link Popup on public pages only (never on Admin Panel) */}
      {route.view !== 'admin' && (
        <>
          <AdSlotView slot={enabledAdSlots['sticky-footer']} sticky />
          <DirectLinkPopupOverlay config={directLinkPopup} />
        </>
      )}
    </div>
  );
}
