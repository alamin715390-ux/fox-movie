import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  BookmarkCheck,
  Check,
  Info,
  Play,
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
  const [showDetails, setShowDetails] = useState(true);
  const [videoError, setVideoError] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    setIsPlaying(false);
    setVideoError(false);
    setCopiedLink(false);
  }, [movie.id]);

  const resolvedVideo = resolveVideoSource(movie.videoUrl);

  const relatedLatest = [...allMovies]
    .filter((item) => item.id !== movie.id)
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
    .slice(0, 10);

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
    <div className="mx-auto w-full max-w-[1260px] px-4 pt-7 pb-16 sm:px-8 sm:pt-10">
      {/* Back navigation */}
      <div className="mb-5">
        <button
          type="button"
          onClick={() => onNavigate({ view: 'home' })}
          className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 text-sm font-semibold text-neutral-300 transition-colors hover:text-[#e50914] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#e50914]"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Home</span>
        </button>
      </div>

      {/* Main Watch Card Shell */}
      <article className="mx-auto max-w-[960px] overflow-hidden rounded-xl border border-white/10 bg-[#121417]">
        {/* Title & Unboxed Metadata */}
        <header className="px-5 pt-6 pb-5 sm:px-9 sm:pt-8">
          <h1 className="font-display text-[clamp(1.75rem,3.6vw,3rem)] leading-[1.12] font-extrabold tracking-tight text-balance text-white">
            {movie.title}
          </h1>
          <div className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[13px] font-medium text-neutral-400 tabular-nums sm:text-sm">
            <span className="font-semibold text-[#e50914]">
              {movie.category === 'Drama' ? 'Drama / নাটক' : movie.category}
            </span>
            <span aria-hidden="true">·</span>
            <span>{movie.year}</span>
            <span aria-hidden="true">·</span>
            <span>{movie.duration}</span>
            <span aria-hidden="true">·</span>
            <span>{movie.language}</span>
            <span aria-hidden="true">·</span>
            <span>Rating {movie.rating}/10</span>
            <span aria-hidden="true">·</span>
            <span>Published {formatPublishDate(movie.publishedAt)}</span>
          </div>
        </header>

        {/* Video Player / Cover Stage */}
        <div className="bg-black px-0 sm:px-9">
          <div className="relative aspect-video w-full overflow-hidden bg-[#060709] sm:rounded-lg">
            {isPlaying ? (
              <>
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

                {(resolvedVideo.kind === 'youtube' || resolvedVideo.kind === 'embed') && (
                  <iframe
                    key={resolvedVideo.src}
                    src={resolvedVideo.src}
                    title={movie.title}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                    allowFullScreen
                    referrerPolicy="strict-origin-when-cross-origin"
                    className="h-full w-full border-0 bg-black"
                  />
                )}

                {(resolvedVideo.kind === 'none' || videoError) && (
                  <div className="flex h-full w-full flex-col items-center justify-center gap-3 p-6 text-center">
                    <p className="text-base font-bold text-white">
                      Video stream could not be loaded
                    </p>
                    <p className="max-w-md text-sm text-neutral-400">
                      Check that the direct MP4 or YouTube embed link is valid inside Manage Catalog.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setVideoError(false);
                        setIsPlaying(false);
                      }}
                      className="mt-1 cursor-pointer rounded-md bg-white/10 px-4 py-2 text-sm font-semibold text-white hover:bg-white/20"
                    >
                      Return to Preview
                    </button>
                  </div>
                )}
              </>
            ) : (
              <div className="relative h-full w-full">
                <PosterArt movie={movie} className="h-full w-full" />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/45 to-black/30"
                />
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 p-6 text-center">
                  <button
                    type="button"
                    onClick={() => setIsPlaying(true)}
                    className="group inline-flex min-h-[54px] cursor-pointer items-center gap-3 rounded-full bg-[#e50914] px-8 text-base font-bold text-white shadow-[0_12px_36px_rgba(229,9,20,0.45)] transition-transform duration-150 hover:scale-[1.03] hover:bg-[#ff1744] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
                  >
                    <Play className="h-5 w-5 fill-current" />
                    <span>Watch Now</span>
                  </button>
                  <p className="text-xs font-medium text-neutral-300">
                    {resolvedVideo.kind === 'youtube'
                      ? 'YouTube HD Stream Ready'
                      : resolvedVideo.kind === 'mp4'
                        ? 'Direct HD MP4 Player Ready'
                        : 'Embedded Stream Player Ready'}
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Action Strip & Synopsis Details */}
        <div className="px-5 py-6 sm:px-9 sm:py-7">
          <div className="flex flex-wrap items-center gap-3 border-b border-white/10 pb-5">
            {!isPlaying && (
              <button
                type="button"
                onClick={() => setIsPlaying(true)}
                className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-md bg-[#e50914] px-5 text-sm font-semibold whitespace-nowrap text-white transition-colors hover:bg-[#ff1744]"
              >
                <Play className="h-4 w-4 fill-current" />
                <span>Play Video</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowDetails((prev) => !prev)}
              className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-md border border-white/15 bg-white/5 px-4 text-sm font-semibold whitespace-nowrap text-neutral-100 transition-colors hover:bg-white/10"
            >
              <Info className="h-4 w-4" />
              <span>{showDetails ? 'Hide Info' : 'Movie Info'}</span>
            </button>

            <button
              type="button"
              onClick={() => onToggleSave(movie.id)}
              className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-md border border-white/15 bg-white/5 px-4 text-sm font-semibold whitespace-nowrap text-neutral-100 transition-colors hover:bg-white/10"
            >
              {isSaved ? (
                <>
                  <BookmarkCheck className="h-4 w-4 text-[#e50914]" />
                  <span>Saved</span>
                </>
              ) : (
                <>
                  <Bookmark className="h-4 w-4" />
                  <span>Save</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleCopyShare}
              className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-md border border-white/15 bg-white/5 px-4 text-sm font-semibold whitespace-nowrap text-neutral-100 transition-colors hover:bg-white/10"
            >
              {copiedLink ? (
                <>
                  <Check className="h-4 w-4 text-emerald-400" />
                  <span>Link Copied</span>
                </>
              ) : (
                <>
                  <Share2 className="h-4 w-4" />
                  <span>Share</span>
                </>
              )}
            </button>
          </div>

          {showDetails && (
            <div className="mt-5 space-y-5">
              <p className="max-w-[74ch] text-[16px] leading-[1.75] text-neutral-200">
                {movie.synopsis}
              </p>

              <dl className="grid grid-cols-1 gap-4 border-t border-white/10 pt-5 text-sm sm:grid-cols-3">
                <div>
                  <dt className="text-xs font-medium text-neutral-400">Director</dt>
                  <dd className="mt-1 font-semibold text-white">{movie.director}</dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-neutral-400">Cast</dt>
                  <dd className="mt-1 font-medium text-neutral-200">
                    {movie.cast.join(', ')}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-neutral-400">Genres</dt>
                  <dd className="mt-1 font-medium text-neutral-200">
                    {movie.tags.join(' / ')}
                  </dd>
                </div>
              </dl>
            </div>
          )}
        </div>
      </article>

      {/* Related Carousels Below Single Post */}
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
