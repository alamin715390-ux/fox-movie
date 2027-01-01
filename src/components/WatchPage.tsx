import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  BookmarkCheck,
  Check,
  Info,
  Maximize2,
  Minimize2,
  Play,
  RotateCw,
  Share2,
} from 'lucide-react';
import type { AppRoute, MovieItem } from '../types/movie';
import { formatPublishDate, resolveVideoSource } from '../utils/video';
import { MovieRow } from './MovieRow';
import { PosterArt } from './PosterArt';

interface WatchPageProps {
  movie: MovieItem;
  allMovies: MovieItem[];
  isSaved: boolean;
  onToggleSave: (movieId: string) => void;
  onSelectMovie: (movie: MovieItem) => void;
  onNavigate: (route: AppRoute) => void;
}

export function WatchPage({
  movie,
  allMovies,
  isSaved,
  onToggleSave,
  onSelectMovie,
  onNavigate,
}: WatchPageProps) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  const [videoError, setVideoError] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isRotated, setIsRotated] = useState(false);
  const playerContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setIsPlaying(false);
    setShowDetails(false);
    setVideoError(false);
    setCopiedLink(false);
    setIsFullscreen(false);
    setIsRotated(false);
  }, [movie.id]);

  useEffect(() => {
    const onFsChange = () => {
      if (!document.fullscreenElement && isFullscreen) {
        // Keep CSS fullscreen only if native wasn't entered; when native exits, sync cleanly
        setIsFullscreen(false);
        setIsRotated(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isFullscreen) {
        setIsFullscreen(false);
        setIsRotated(false);
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isFullscreen]);

  useEffect(() => {
    if (isFullscreen) {
      const prev = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = prev;
      };
    }
  }, [isFullscreen]);

  const handleEnterFullscreen = () => {
    setIsFullscreen(true);
    const el = playerContainerRef.current as
      | (HTMLDivElement & { webkitRequestFullscreen?: () => Promise<void> | void })
      | null;
    if (el) {
      const req = el.requestFullscreen?.() ?? el.webkitRequestFullscreen?.();
      if (req && typeof (req as Promise<void>).catch === 'function') {
        (req as Promise<void>).catch(() => {
          // CSS full-viewport fullscreen remains active on iOS / restricted mobile browsers
        });
      }
    }
    try {
      const orientation = screen.orientation as ScreenOrientation & {
        lock?: (type: string) => Promise<void>;
      };
      void orientation?.lock?.('landscape')?.catch(() => {});
    } catch {
      // Orientation lock not supported on this browser
    }
  };

  const handleExitFullscreen = () => {
    setIsFullscreen(false);
    setIsRotated(false);
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => {});
    }
    try {
      screen.orientation?.unlock?.();
    } catch {
      // Ignore unlock errors
    }
  };

  const resolvedVideo = resolveVideoSource(movie.videoUrl);
  const ctaText = movie.ctaLabel?.trim() || 'Watch Latest Movie';

  const relatedLatest = [...allMovies]
    .filter((item) => item.id !== movie.id)
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
    .slice(0, 12);

  const relatedMovies = allMovies.filter(
    (item) => item.category === 'Movie' && item.id !== movie.id,
  );
  const relatedDrama = allMovies.filter(
    (item) => item.category === 'Drama' && item.id !== movie.id,
  );
  const relatedNetflix = allMovies
    .filter((item) => item.category === 'Netflix' && item.id !== movie.id)
    .sort((a, b) => (a.featuredRank ?? 99) - (b.featuredRank ?? 99));

  const handleCopyShare = async () => {
    try {
      const shareUrl = `${window.location.origin}/watch/${movie.slug}`;
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      setCopiedLink(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-[1180px] px-4 pt-3 pb-20 sm:px-8 sm:pt-5">
      {/* Centered Single Post Card matching reference screenshot */}
      <article className="mx-auto max-w-[820px] overflow-hidden rounded-xl border border-white/12 bg-[#141518] shadow-[0_18px_60px_rgba(0,0,0,0.65)]">
        {/* Title & Date Header */}
        <header className="px-5 pt-6 pb-5 sm:px-8 sm:pt-8">
          <h1 className="font-display text-[clamp(1.65rem,3.4vw,2.65rem)] leading-[1.14] font-extrabold tracking-tight text-balance text-white">
            {movie.title}
            {movie.subtitle ? ` | ${movie.subtitle}` : ''}
          </h1>
          <div className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] font-medium text-neutral-400 tabular-nums">
            <span>{formatPublishDate(movie.publishedAt)}</span>
            <span aria-hidden="true">·</span>
            <span className="text-neutral-300">
              {movie.category === 'Drama' ? 'Drama / নাটক' : movie.category}
            </span>
            {movie.duration && (
              <>
                <span aria-hidden="true">·</span>
                <span>{movie.duration}</span>
              </>
            )}
            {movie.language && (
              <>
                <span aria-hidden="true">·</span>
                <span>{movie.language}</span>
              </>
            )}
          </div>
        </header>

        {/* Full-Width Cover Poster OR Active Video Player */}
        <div className="w-full bg-black">
          {isPlaying ? (
            <div
              ref={playerContainerRef}
              className={
                isFullscreen
                  ? 'fixed inset-0 z-[100] flex h-[100dvh] w-[100vw] items-center justify-center overflow-hidden bg-black'
                  : 'relative aspect-video min-h-[240px] w-full overflow-hidden bg-black sm:min-h-0'
              }
            >
              {/* Floating Exit & Rotate Controls during Fullscreen */}
              {isFullscreen && (
                <div className="absolute top-3 left-3 z-30 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleExitFullscreen}
                    className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-full border border-white/20 bg-black/80 px-3.5 text-xs font-bold text-white backdrop-blur-md hover:bg-[#e50914]"
                  >
                    <Minimize2 className="h-3.5 w-3.5" />
                    <span>Exit Fullscreen</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsRotated((prev) => !prev)}
                    className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-full border border-white/20 bg-black/80 px-3.5 text-xs font-bold text-white backdrop-blur-md hover:bg-[#e50914] md:hidden"
                  >
                    <RotateCw className="h-3.5 w-3.5" />
                    <span>{isRotated ? 'Portrait' : 'Rotate'}</span>
                  </button>
                </div>
              )}

              {/* Inner Video Stage (supports 90deg landscape rotation on portrait phones) */}
              <div
                className={
                  isFullscreen && isRotated
                    ? 'relative h-[100vw] w-[100dvh] shrink-0 rotate-90 bg-black'
                    : 'relative h-full w-full bg-black'
                }
              >
                {resolvedVideo.kind === 'mp4' && !videoError && (
                  <video
                    key={resolvedVideo.src}
                    controls
                    autoPlay
                    playsInline
                    controlsList="nodownload"
                    poster={movie.backdropUrl || movie.posterUrl}
                    onError={() => setVideoError(true)}
                    className="h-full w-full bg-black object-contain"
                  >
                    <source src={resolvedVideo.src} type="video/mp4" />
                    Your browser does not support HTML5 video playback.
                  </video>
                )}

                {(resolvedVideo.kind === 'gdrive' ||
                  resolvedVideo.kind === 'youtube' ||
                  resolvedVideo.kind === 'embed') && (
                  <iframe
                    key={resolvedVideo.src}
                    src={resolvedVideo.src}
                    title={movie.title}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen"
                    allowFullScreen
                    referrerPolicy="strict-origin-when-cross-origin"
                    className="h-full w-full border-0 bg-black"
                  />
                )}

                {/* Tight corner shield that covers ONLY Google Drive's top-right pop-out icon without clipping video on mobile */}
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

                {(resolvedVideo.kind === 'none' || videoError) && (
                  <div className="flex h-full w-full flex-col items-center justify-center gap-3 p-6 text-center">
                    <p className="text-base font-bold text-white">
                      Video link could not be played
                    </p>
                    <p className="max-w-md text-sm text-neutral-400">
                      Make sure the Google Drive file is shared with &ldquo;Anyone with the link&rdquo;, or verify the YouTube / MP4 link in Admin Panel.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setVideoError(false);
                        setIsPlaying(false);
                      }}
                      className="mt-1 cursor-pointer rounded-md bg-white/10 px-4 py-2 text-sm font-semibold text-white hover:bg-white/20"
                    >
                      Back to Poster
                    </button>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setIsPlaying(true)}
              aria-label={`Play ${movie.title}`}
              className="group relative block aspect-[16/10] w-full cursor-pointer overflow-hidden bg-[#0b0c0f] text-left focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#e50914]"
            >
              <PosterArt movie={movie} className="h-full w-full" />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent transition-opacity group-hover:opacity-80"
              />
            </button>
          )}
        </div>

        {/* Center Red Watch CTA + Controls (matching reference screenshot) */}
        <div className="px-5 py-7 sm:px-8 sm:py-8">
          <div className="flex flex-col items-center justify-center gap-3 text-center">
            {!isPlaying ? (
              <button
                type="button"
                onClick={() => setIsPlaying(true)}
                className="inline-flex min-h-[58px] min-w-[230px] cursor-pointer items-center justify-center gap-2.5 rounded-lg bg-[#e50914] px-8 py-3.5 text-[16px] font-extrabold text-white shadow-[0_10px_28px_rgba(229,9,20,0.4)] transition-transform duration-150 hover:scale-[1.02] hover:bg-[#ff1744] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
              >
                <Play className="h-5 w-5 fill-current" />
                <span>{ctaText}</span>
              </button>
            ) : (
              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={handleEnterFullscreen}
                  className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-md bg-[#e50914] px-5 text-sm font-bold text-white transition-colors hover:bg-[#ff1744]"
                >
                  <Maximize2 className="h-4 w-4" />
                  <span>Full Screen</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsPlaying(false)}
                  className="inline-flex min-h-[42px] cursor-pointer items-center rounded-md border border-white/15 bg-white/5 px-4 text-xs font-semibold text-neutral-200 hover:bg-white/10"
                >
                  Show Cover Poster
                </button>
              </div>
            )}

            {/* Quiet utility actions */}
            <div className="mt-2 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setShowDetails((prev) => !prev)}
                className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-md border border-white/12 bg-white/5 px-3.5 text-xs font-semibold text-neutral-200 transition-colors hover:bg-white/10"
              >
                <Info className="h-3.5 w-3.5" />
                <span>{showDetails ? 'Hide Info' : 'Movie Info'}</span>
              </button>

              <button
                type="button"
                onClick={() => onToggleSave(movie.id)}
                className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-md border border-white/12 bg-white/5 px-3.5 text-xs font-semibold text-neutral-200 transition-colors hover:bg-white/10"
              >
                {isSaved ? (
                  <>
                    <BookmarkCheck className="h-3.5 w-3.5 text-[#e50914]" />
                    <span>Saved</span>
                  </>
                ) : (
                  <>
                    <Bookmark className="h-3.5 w-3.5" />
                    <span>Watchlist</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleCopyShare}
                className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-md border border-white/12 bg-white/5 px-3.5 text-xs font-semibold text-neutral-200 transition-colors hover:bg-white/10"
              >
                {copiedLink ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                    <span>Link Copied</span>
                  </>
                ) : (
                  <>
                    <Share2 className="h-3.5 w-3.5" />
                    <span>Share</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Expandable Movie Synopsis & Cast Details */}
          {showDetails && (
            <div className="mt-6 space-y-4 border-t border-white/10 pt-6">
              {movie.synopsis && (
                <p className="max-w-[70ch] text-[15px] leading-[1.75] text-neutral-200">
                  {movie.synopsis}
                </p>
              )}
              <dl className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-3">
                <div>
                  <dt className="text-xs font-medium text-neutral-400">Director</dt>
                  <dd className="mt-1 font-semibold text-white">
                    {movie.director || 'FOX Studio'}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-neutral-400">Cast</dt>
                  <dd className="mt-1 font-medium text-neutral-200">
                    {movie.cast.length > 0 ? movie.cast.join(', ') : 'Featured Cast'}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-neutral-400">Release &amp; Rating</dt>
                  <dd className="mt-1 font-medium text-neutral-200 tabular-nums">
                    {movie.year} · {movie.rating}/10
                  </dd>
                </div>
              </dl>
            </div>
          )}

          {/* Bottom-left Back to Home Red Pill Button (matching reference screenshot) */}
          <div className="mt-7 border-t border-white/8 pt-5">
            <button
              type="button"
              onClick={() => onNavigate({ view: 'home' })}
              className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-full bg-[#e50914] px-5 text-sm font-bold text-white transition-colors hover:bg-[#ff1744] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Back to Home</span>
            </button>
          </div>
        </div>
      </article>

      {/* Related Horizontal Carousels below the card (matching reference screenshot) */}
      <div className="mt-10 space-y-2">
        <MovieRow
          id="related-latest"
          title="Latest"
          movies={relatedLatest}
          onSelectMovie={onSelectMovie}
          onViewAll={() => onNavigate({ view: 'category', category: 'Latest' })}
        />
        <MovieRow
          id="related-movie"
          title="Movie"
          movies={relatedMovies}
          onSelectMovie={onSelectMovie}
          onViewAll={() => onNavigate({ view: 'category', category: 'Movie' })}
        />
        <MovieRow
          id="related-drama"
          title="Drama / নাটক"
          movies={relatedDrama}
          onSelectMovie={onSelectMovie}
          onViewAll={() => onNavigate({ view: 'category', category: 'Drama' })}
        />
        <MovieRow
          id="related-netflix"
          title="Netflix"
          movies={relatedNetflix}
          numbered
          onSelectMovie={onSelectMovie}
          onViewAll={() => onNavigate({ view: 'category', category: 'Netflix' })}
        />
      </div>
    </div>
  );
}
