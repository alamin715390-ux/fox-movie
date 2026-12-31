import { useEffect, useMemo, useState } from 'react';
import { CatalogGridView } from './components/CatalogGridView';
import { Hero } from './components/Hero';
import { MovieRow } from './components/MovieRow';
import { Navbar } from './components/Navbar';
import { StudioModal } from './components/StudioModal';
import { WatchPage } from './components/WatchPage';
import { DEFAULT_MOVIES } from './data/movies';
import type { AppRoute, MovieCategory, MovieItem } from './types/movie';

const CATALOG_STORAGE_KEY = 'fox_movie_catalog_v1';
const WATCHLIST_STORAGE_KEY = 'fox_movie_watchlist_v1';

function parseRouteFromLocation(): AppRoute {
  const path = window.location.pathname.replace(/\/+$/, '') || '/';
  const params = new URLSearchParams(window.location.search);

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

function loadStoredCatalog(): MovieItem[] {
  try {
    const raw = localStorage.getItem(CATALOG_STORAGE_KEY);
    if (!raw) return DEFAULT_MOVIES;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_MOVIES;
  } catch {
    return DEFAULT_MOVIES;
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
  const [movies, setMovies] = useState<MovieItem[]>(loadStoredCatalog);
  const [watchlistIds, setWatchlistIds] = useState<string[]>(loadStoredWatchlist);
  const [route, setRoute] = useState<AppRoute>(parseRouteFromLocation);
  const [studioOpen, setStudioOpen] = useState(false);
  const [searchCategoryFilter, setSearchCategoryFilter] = useState<'All' | MovieCategory>('All');

  useEffect(() => {
    try {
      localStorage.setItem(CATALOG_STORAGE_KEY, JSON.stringify(movies));
    } catch {
      // Ignore storage quota errors in restricted browsing modes
    }
  }, [movies]);

  useEffect(() => {
    try {
      localStorage.setItem(WATCHLIST_STORAGE_KEY, JSON.stringify(watchlistIds));
    } catch {
      // Ignore storage quota errors
    }
  }, [watchlistIds]);

  useEffect(() => {
    const handlePopState = () => {
      setRoute(parseRouteFromLocation());
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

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

  const handleAddMovie = (movie: MovieItem) => {
    setMovies((prev) => [movie, ...prev]);
  };

  const handleDeleteMovie = (movieId: string) => {
    setMovies((prev) => prev.filter((item) => item.id !== movieId));
  };

  const handleImportMovies = (imported: MovieItem[]) => {
    setMovies((prev) => [...imported, ...prev]);
  };

  const handleResetCatalog = () => {
    setMovies(DEFAULT_MOVIES);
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

  return (
    <div className="flex min-h-screen flex-col bg-[#030405] text-[#f5f6f8]">
      <Navbar
        currentRoute={route}
        onNavigate={navigate}
        onOpenStudio={() => setStudioOpen(true)}
      />

      {route.view === 'home' && (
        <Hero
          onSearch={(q) => navigate({ view: 'search', query: q })}
          onQuickJump={handleQuickJump}
        />
      )}

      <main className="flex-1 bg-[#030405]">
        {route.view === 'home' && (
          <div className="mx-auto w-full max-w-[1260px] px-4 pb-20 sm:px-8">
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
            isSaved={watchlistIds.includes(activeWatchMovie.id)}
            onToggleSave={handleToggleSave}
            onSelectMovie={handleSelectMovie}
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
              onClick={() => setStudioOpen(true)}
              className="cursor-pointer transition-colors hover:text-[#e50914]"
            >
              Manage Catalog &amp; Deploy
            </button>
          </div>
        </div>
      </footer>

      <StudioModal
        isOpen={studioOpen}
        movies={movies}
        onClose={() => setStudioOpen(false)}
        onAddMovie={handleAddMovie}
        onDeleteMovie={handleDeleteMovie}
        onImportMovies={handleImportMovies}
        onResetCatalog={handleResetCatalog}
      />
    </div>
  );
}
