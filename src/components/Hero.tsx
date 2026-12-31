import { useState, type FormEvent } from 'react';
import { Search } from 'lucide-react';
import { HERO_BACKDROP_IMAGE } from '../data/movies';
import type { MovieCategory } from '../types/movie';

interface HeroProps {
  initialQuery?: string;
  onSearch: (query: string) => void;
  onQuickJump: (sectionId: string, category?: 'Latest' | MovieCategory) => void;
}

const QUICK_CATEGORIES: Array<{
  label: string;
  sectionId: string;
  category: 'Latest' | MovieCategory;
}> = [
  { label: 'Latest', sectionId: 'latest', category: 'Latest' },
  { label: 'Movies', sectionId: 'movies', category: 'Movie' },
  { label: 'Drama', sectionId: 'drama', category: 'Drama' },
  { label: 'Netflix', sectionId: 'netflix', category: 'Netflix' },
];

export function Hero({ initialQuery = '', onSearch, onQuickJump }: HeroProps) {
  const [query, setQuery] = useState(initialQuery);
  const [bgFailed, setBgFailed] = useState(false);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onSearch(query.trim());
  };

  return (
    <div className="relative w-full overflow-hidden bg-[#030405]">
      <section className="relative flex min-h-[500px] w-full items-center justify-center overflow-hidden px-4 py-16 text-center sm:min-h-[570px] sm:py-20">
        {/* Atmospheric Cinema Backdrop */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0 bg-[#070a10]"
        >
          {!bgFailed && (
            <img
              src={HERO_BACKDROP_IMAGE}
              alt=""
              referrerPolicy="no-referrer"
              onError={() => setBgFailed(true)}
              className="h-full w-full object-cover object-center opacity-75"
            />
          )}
          {/* Measured dual-axis contrast scrim for crisp WCAG AA legibility */}
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(90deg, rgba(3,4,5,0.82) 0%, rgba(3,4,5,0.42) 48%, rgba(3,4,5,0.80) 100%), linear-gradient(180deg, rgba(3,4,5,0.28) 0%, rgba(3,4,5,0.34) 52%, rgba(3,4,5,0.98) 100%)',
            }}
          />
        </div>

        {/* Center Hero Content */}
        <div className="relative z-10 mx-auto w-full max-w-[960px]">
          <h1 className="font-display mx-auto mb-4 max-w-[920px] text-[clamp(2.25rem,4.3vw,4.15rem)] leading-[1.06] font-extrabold tracking-[-0.03em] text-balance text-white drop-shadow-[0_4px_24px_rgba(0,0,0,0.85)]">
            Free Watch Movies &amp; TV Show Online
          </h1>
          <p className="mx-auto mb-7 max-w-[740px] text-base leading-relaxed text-neutral-100/95 drop-shadow-[0_2px_12px_rgba(0,0,0,0.9)] sm:mb-8 sm:text-[19px]">
            Watch movies, TV shows, dramas and entertainment online in one place.
          </p>

          {/* Iconic White Search Bar */}
          <form
            onSubmit={handleSubmit}
            role="search"
            aria-label="Search movies and dramas"
            className="mx-auto mb-6 flex h-[56px] w-full max-w-[790px] items-center rounded-full bg-white p-1.5 shadow-[0_14px_45px_rgba(0,0,0,0.55)] focus-within:ring-2 focus-within:ring-[#e50914] sm:h-[66px]"
          >
            <Search
              aria-hidden="true"
              className="ml-4 hidden h-5 w-5 shrink-0 text-neutral-400 sm:block"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search movies, drama, actors..."
              aria-label="Search movies, drama, actors"
              className="h-full min-w-0 flex-1 rounded-full bg-transparent px-4 text-sm text-neutral-900 placeholder:text-neutral-500 focus:outline-none sm:px-4 sm:text-[17px]"
            />
            <button
              type="submit"
              className="h-full shrink-0 cursor-pointer rounded-full bg-[#e50914] px-6 text-sm font-bold whitespace-nowrap text-white transition-colors duration-150 hover:bg-[#ff1744] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 sm:min-w-[144px] sm:px-8 sm:text-[16px]"
            >
              Search
            </button>
          </form>

          {/* Interactive Category Quick-Jump Controls */}
          <div className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-3.5">
            {QUICK_CATEGORIES.map((item) => (
              <button
                key={item.sectionId}
                type="button"
                onClick={() => onQuickJump(item.sectionId, item.category)}
                className="min-h-[42px] shrink-0 cursor-pointer rounded-full border border-white/20 bg-neutral-900/75 px-5 text-sm font-semibold whitespace-nowrap text-white backdrop-blur-md transition-colors duration-150 hover:border-[#e50914] hover:bg-[#e50914] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:px-6 sm:text-[15px]"
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Signature Smooth Cinematic Curved Neon Arc Divider */}
      <div
        aria-hidden="true"
        className="relative -mt-1 h-[76px] w-full overflow-hidden bg-[#030405] sm:h-[96px]"
      >
        <svg
          className="absolute top-0 left-0 block h-[108px] w-full sm:h-[132px]"
          preserveAspectRatio="none"
          viewBox="0 0 1200 150"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <linearGradient id="foxCurveGradient" x1="0%" x2="100%" y1="0%" y2="0%">
              <stop offset="0%" stopColor="#ff1744" />
              <stop offset="28%" stopColor="#ff2b9a" />
              <stop offset="50%" stopColor="#1677ff" />
              <stop offset="72%" stopColor="#ff2b9a" />
              <stop offset="100%" stopColor="#ff1744" />
            </linearGradient>
            <filter height="300%" id="foxCurveGlow" width="140%" x="-20%" y="-100%">
              <feGaussianBlur result="blur" stdDeviation="7" />
            </filter>
          </defs>
          <path
            d="M -20 18 Q 600 176 1220 18"
            fill="none"
            filter="url(#foxCurveGlow)"
            opacity="0.4"
            stroke="url(#foxCurveGradient)"
            strokeWidth="16"
          />
          <path
            d="M -20 18 Q 600 176 1220 18"
            fill="none"
            stroke="url(#foxCurveGradient)"
            strokeWidth="3.8"
          />
          <path
            d="M -20 18 Q 600 176 1220 18"
            fill="none"
            opacity="0.72"
            stroke="#ffffff"
            strokeWidth="1.1"
          />
        </svg>
      </div>
    </div>
  );
}
