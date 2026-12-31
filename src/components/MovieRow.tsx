import { useRef } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { MovieItem } from '../types/movie';
import { MovieCard } from './MovieCard';

interface MovieRowProps {
  id: string;
  title: string;
  movies: MovieItem[];
  numbered?: boolean;
  onSelectMovie: (movie: MovieItem) => void;
  onViewAll?: () => void;
  viewAllLabel?: string;
}

export function MovieRow({
  id,
  title,
  movies,
  numbered = false,
  onSelectMovie,
  onViewAll,
  viewAllLabel = 'View All',
}: MovieRowProps) {
  const scrollerRef = useRef<HTMLDivElement>(null);

  const scrollByAmount = (direction: -1 | 1) => {
    const el = scrollerRef.current;
    if (!el) return;
    const distance = Math.max(320, el.clientWidth * 0.72);
    el.scrollBy({ left: direction * distance, behavior: 'smooth' });
  };

  return (
    <section id={id} className="scroll-mt-24 pt-9 first:pt-2 sm:pt-11">
      <div className="mb-4 flex items-baseline justify-between gap-4">
        <h2 className="font-display flex items-center gap-3 text-[22px] font-extrabold tracking-tight text-white sm:text-[26px]">
          <span
            aria-hidden="true"
            className="inline-block h-6 w-1.5 rounded-full bg-[#e50914]"
          />
          <span>{title}</span>
        </h2>

        {onViewAll && (
          <button
            type="button"
            onClick={onViewAll}
            className="shrink-0 cursor-pointer text-[13px] font-semibold whitespace-nowrap text-neutral-400 transition-colors hover:text-[#e50914] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#e50914]"
          >
            {viewAllLabel}
          </button>
        )}
      </div>

      {movies.length === 0 ? (
        <div className="rounded-lg border border-white/10 bg-[#121417] px-6 py-10 text-center text-sm text-neutral-400">
          No titles published in this section yet.
        </div>
      ) : (
        <div className="group/row relative">
          {/* Left Arrow */}
          <button
            type="button"
            aria-label={`Scroll ${title} left`}
            onClick={() => scrollByAmount(-1)}
            className="absolute top-[38%] -left-2 z-20 hidden h-14 w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md bg-black/85 text-white shadow-lg transition-colors duration-150 hover:bg-[#e50914] focus-visible:outline-2 focus-visible:outline-white sm:flex"
          >
            <ChevronLeft className="h-6 w-6" />
          </button>

          {/* Horizontal Scroll Track */}
          <div
            ref={scrollerRef}
            className="no-scrollbar flex gap-4 overflow-x-auto px-0.5 pt-1 pb-4"
          >
            {movies.map((movie, idx) => (
              <MovieCard
                key={movie.id}
                movie={movie}
                rankNumber={numbered ? idx + 1 : undefined}
                variant="row"
                onSelect={onSelectMovie}
              />
            ))}
          </div>

          {/* Right Arrow */}
          <button
            type="button"
            aria-label={`Scroll ${title} right`}
            onClick={() => scrollByAmount(1)}
            className="absolute top-[38%] -right-2 z-20 hidden h-14 w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md bg-black/85 text-white shadow-lg transition-colors duration-150 hover:bg-[#e50914] focus-visible:outline-2 focus-visible:outline-white sm:flex"
          >
            <ChevronRight className="h-6 w-6" />
          </button>
        </div>
      )}
    </section>
  );
}
