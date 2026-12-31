import { useState, type FormEvent } from 'react';
import { ArrowLeft, Search } from 'lucide-react';
import type { AppRoute, MovieCategory, MovieItem } from '../types/movie';
import { MovieCard } from './MovieCard';

interface CatalogGridViewProps {
  heading: string;
  subtitle: string;
  movies: MovieItem[];
  initialSearch?: string;
  activeCategoryFilter?: 'All' | MovieCategory;
  onCategoryChange?: (cat: 'All' | MovieCategory) => void;
  onSearchSubmit: (query: string) => void;
  onSelectMovie: (movie: MovieItem) => void;
  onNavigate: (route: AppRoute) => void;
}

const FILTER_OPTIONS: Array<{ id: 'All' | MovieCategory; label: string }> = [
  { id: 'All', label: 'All' },
  { id: 'Movie', label: 'Movie' },
  { id: 'Drama', label: 'Drama / নাটক' },
  { id: 'Netflix', label: 'Netflix' },
];

export function CatalogGridView({
  heading,
  subtitle,
  movies,
  initialSearch = '',
  activeCategoryFilter,
  onCategoryChange,
  onSearchSubmit,
  onSelectMovie,
  onNavigate,
}: CatalogGridViewProps) {
  const [searchInput, setSearchInput] = useState(initialSearch);

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    onSearchSubmit(searchInput.trim());
  };

  return (
    <section className="mx-auto w-full max-w-[1260px] px-4 pt-8 pb-20 sm:px-8 sm:pt-10">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <button
            type="button"
            onClick={() => onNavigate({ view: 'home' })}
            className="mb-3 inline-flex cursor-pointer items-center gap-2 text-sm font-semibold text-neutral-400 transition-colors hover:text-[#e50914]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back Home</span>
          </button>
          <h1 className="font-display flex items-center gap-3 text-[26px] font-extrabold tracking-tight text-white sm:text-[34px]">
            <span
              aria-hidden="true"
              className="inline-block h-7 w-1.5 rounded-full bg-[#e50914]"
            />
            <span>{heading}</span>
          </h1>
          <p className="mt-1.5 text-sm text-neutral-400 tabular-nums">
            {subtitle} · {movies.length} {movies.length === 1 ? 'title' : 'titles'}
          </p>
        </div>

        {/* Inline search bar */}
        <form
          onSubmit={handleSubmit}
          className="flex h-11 w-full max-w-[360px] items-center rounded-full border border-white/15 bg-[#121417] p-1 focus-within:border-[#e50914]"
        >
          <Search aria-hidden="true" className="ml-3 h-4 w-4 shrink-0 text-neutral-400" />
          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search movies, drama, actors..."
            aria-label="Filter catalog"
            className="h-full min-w-0 flex-1 bg-transparent px-3 text-sm text-white placeholder:text-neutral-500 focus:outline-none"
          />
          <button
            type="submit"
            className="h-full shrink-0 cursor-pointer rounded-full bg-[#e50914] px-4 text-xs font-bold whitespace-nowrap text-white transition-colors hover:bg-[#ff1744]"
          >
            Search
          </button>
        </form>
      </div>

      {/* Optional Segmented Filter Tabs */}
      {activeCategoryFilter && onCategoryChange && (
        <div
          role="tablist"
          aria-label="Filter by category"
          className="mb-7 inline-flex flex-wrap items-center gap-1 rounded-lg bg-[#121417] p-1"
        >
          {FILTER_OPTIONS.map((opt) => {
            const active = activeCategoryFilter === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onCategoryChange(opt.id)}
                className={`min-h-[38px] cursor-pointer rounded-md px-4 text-sm font-semibold whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-[#e50914] text-white'
                    : 'text-neutral-300 hover:bg-white/5 hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      )}

      {/* Responsive 5-Column Grid */}
      {movies.length === 0 ? (
        <div className="rounded-xl border border-white/10 bg-[#121417] px-6 py-16 text-center">
          <p className="font-display text-lg font-bold text-white">No matching titles found</p>
          <p className="mt-2 text-sm text-neutral-400">
            Try searching another movie title, actor name, or browse the full homepage catalog.
          </p>
          <button
            type="button"
            onClick={() => onNavigate({ view: 'home' })}
            className="mt-5 inline-flex min-h-[42px] cursor-pointer items-center rounded-md bg-[#e50914] px-5 text-sm font-semibold text-white hover:bg-[#ff1744]"
          >
            Browse All Categories
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 sm:gap-5 md:grid-cols-4 lg:grid-cols-5">
          {movies.map((movie) => (
            <MovieCard
              key={movie.id}
              movie={movie}
              variant="grid"
              onSelect={onSelectMovie}
            />
          ))}
        </div>
      )}
    </section>
  );
}
