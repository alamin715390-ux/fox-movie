import { Play } from 'lucide-react';
import type { MovieItem } from '../types/movie';
import { formatPublishDate } from '../utils/video';
import { PosterArt } from './PosterArt';

interface MovieCardProps {
  movie: MovieItem;
  rankNumber?: number;
  variant?: 'row' | 'grid';
  onSelect: (movie: MovieItem) => void;
}

export function MovieCard({
  movie,
  rankNumber,
  variant = 'row',
  onSelect,
}: MovieCardProps) {
  return (
    <article
      className={`group relative overflow-hidden rounded-lg bg-[#121417] transition-transform duration-200 ease-out hover:z-10 hover:scale-[1.03] ${
        variant === 'row' ? 'w-[152px] shrink-0 sm:w-[192px]' : 'w-full'
      }`}
    >
      <a
        href={`/watch/${movie.slug}`}
        onClick={(e) => {
          e.preventDefault();
          onSelect(movie);
        }}
        className="block h-full focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#e50914]"
      >
        {/* Poster Container */}
        <div className="relative aspect-[2/3] w-full overflow-hidden bg-[#181b20]">
          <PosterArt movie={movie} />

          {/* Bottom Scrim */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent"
          />

          {/* Centered Play Affordance */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-1/2 flex h-12 w-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white/90 bg-[#e50914]/92 pl-0.5 text-white opacity-85 shadow-[0_8px_24px_rgba(0,0,0,0.6)] transition-all duration-200 group-hover:scale-110 group-hover:opacity-100 sm:h-14 sm:w-14"
          >
            <Play className="h-5 w-5 fill-current sm:h-6 sm:w-6" />
          </span>

          {/* Oversized Italic Ranking Numeral for Netflix Row */}
          {typeof rankNumber === 'number' && (
            <span
              aria-hidden="true"
              className="font-display pointer-events-none absolute bottom-1 left-2 text-[54px] leading-none font-extrabold italic text-white/85 tabular-nums drop-shadow-[2px_3px_6px_rgba(0,0,0,0.95)] sm:text-[62px]"
            >
              {rankNumber}
            </span>
          )}
        </div>

        {/* Clean Unboxed Card Metadata */}
        <div className="p-3">
          <h3 className="line-clamp-2 text-[14px] leading-[1.35] font-bold text-[#f5f6f8] transition-colors group-hover:text-white sm:text-[15px]">
            {movie.title}
          </h3>
          <div className="mt-1.5 flex items-center gap-1.5 truncate text-[12px] text-neutral-400 tabular-nums">
            <span>{formatPublishDate(movie.publishedAt)}</span>
            <span aria-hidden="true">·</span>
            <span>{movie.duration}</span>
          </div>
        </div>
      </a>
    </article>
  );
}
