import { useState, type FormEvent } from 'react';
import {
  Check,
  Copy,
  Download,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { MovieCategory, MovieItem, PosterArtTheme } from '../types/movie';
import { createSlug, resolveVideoSource } from '../utils/video';

interface StudioModalProps {
  isOpen: boolean;
  movies: MovieItem[];
  onClose: () => void;
  onAddMovie: (movie: MovieItem) => void;
  onDeleteMovie: (movieId: string) => void;
  onImportMovies: (imported: MovieItem[]) => void;
  onResetCatalog: () => void;
}

type StudioTab = 'manage' | 'import' | 'deploy';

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

function parseBloggerFeedJson(rawJson: string): MovieItem[] {
  const parsed = JSON.parse(rawJson);
  const entries: BloggerEntry[] = parsed?.feed?.entry || [];
  if (!Array.isArray(entries) || entries.length === 0) {
    throw new Error('No Blogger posts found in feed.entry.');
  }

  return entries.map((entry, idx): MovieItem => {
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
    const mp4Match = html.match(/(https?:\/\/[^\s"'<>]+\.mp4(?:\?[^\s"'<>]*)?)/i);
    if (mp4Match) {
      videoUrl = mp4Match[1];
    } else {
      const ytMatch = html.match(
        /(https?:\/\/(?:www\.|m\.)?(?:youtube(?:-nocookie)?\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)[A-Za-z0-9_-]{11}[^\s"'<>]*)/i,
      );
      if (ytMatch) videoUrl = ytMatch[1];
    }

    const publishedRaw = entry.published?.$t || new Date().toISOString();
    const publishedAt = publishedRaw.slice(0, 10);
    const yearNum = Number.parseInt(publishedAt.slice(0, 4), 10) || 2026;

    return {
      id: `blogger-${Date.now()}-${idx}`,
      slug: createSlug(title),
      title,
      category,
      tags: terms.length ? terms.slice(0, 3).map((t) => t.charAt(0).toUpperCase() + t.slice(1)) : [category],
      year: yearNum,
      duration: category === 'Drama' ? '55m' : '2h 00m',
      language: category === 'Drama' ? 'Bangla' : 'English / Dubbed',
      rating: '8.2',
      director: 'FOX Movie Archive',
      cast: ['Featured Cast'],
      publishedAt,
      posterUrl: posterUrl || undefined,
      backdropUrl: posterUrl || undefined,
      artTheme: ART_THEMES[idx % ART_THEMES.length].value,
      videoUrl,
      synopsis:
        plainText.slice(0, 260) ||
        'Imported directly from Blogger feed into FOX Movie.',
    };
  });
}

export function StudioModal({
  isOpen,
  movies,
  onClose,
  onAddMovie,
  onDeleteMovie,
  onImportMovies,
  onResetCatalog,
}: StudioModalProps) {
  const [activeTab, setActiveTab] = useState<StudioTab>('manage');

  // Add post form state
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<MovieCategory>('Movie');
  const [year, setYear] = useState('2026');
  const [duration, setDuration] = useState('2h 05m');
  const [language, setLanguage] = useState('Bangla / English');
  const [videoUrl, setVideoUrl] = useState('');
  const [posterUrl, setPosterUrl] = useState('');
  const [cast, setCast] = useState('');
  const [director, setDirector] = useState('');
  const [synopsis, setSynopsis] = useState('');
  const [artTheme, setArtTheme] = useState<PosterArtTheme>('crimson-noir');
  const [formStatus, setFormStatus] = useState<string | null>(null);

  // Blogger importer state
  const [bloggerJson, setBloggerJson] = useState('');
  const [importStatus, setImportStatus] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Export state
  const [copiedExport, setCopiedExport] = useState(false);

  if (!isOpen) return null;

  const detectedSource = resolveVideoSource(videoUrl);

  const handlePublish = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!title.trim()) {
      setFormStatus('Please enter a title before publishing.');
      return;
    }

    const newItem: MovieItem = {
      id: `custom-${Date.now()}`,
      slug: createSlug(title),
      title: title.trim(),
      category,
      tags: [category, year.trim() || '2026'],
      year: Number.parseInt(year, 10) || 2026,
      duration: duration.trim() || '1h 55m',
      language: language.trim() || 'English',
      rating: '8.5',
      director: director.trim() || 'FOX Studio',
      cast: cast
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 6),
      publishedAt: new Date().toISOString().slice(0, 10),
      posterUrl: posterUrl.trim() || undefined,
      backdropUrl: posterUrl.trim() || undefined,
      artTheme,
      videoUrl: videoUrl.trim(),
      synopsis:
        synopsis.trim() ||
        'Watch this newly added title directly inside the FOX Movie player.',
    };

    if (newItem.cast.length === 0) {
      newItem.cast = ['Featured Cast'];
    }

    onAddMovie(newItem);
    setTitle('');
    setVideoUrl('');
    setPosterUrl('');
    setCast('');
    setDirector('');
    setSynopsis('');
    setFormStatus(`Published "${newItem.title}" to ${category}.`);
  };

  const handleImportSubmit = () => {
    setImportStatus(null);
    if (!bloggerJson.trim()) {
      setImportStatus({ type: 'err', text: 'Paste your Blogger JSON feed output first.' });
      return;
    }
    try {
      const items = parseBloggerFeedJson(bloggerJson);
      onImportMovies(items);
      setBloggerJson('');
      setImportStatus({
        type: 'ok',
        text: `Imported ${items.length} posts into your FOX Movie catalog.`,
      });
    } catch (err) {
      setImportStatus({
        type: 'err',
        text: err instanceof Error ? err.message : 'Invalid Blogger JSON format.',
      });
    }
  };

  const handleCopyJson = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(movies, null, 2));
      setCopiedExport(true);
      setTimeout(() => setCopiedExport(false), 2200);
    } catch {
      setCopiedExport(false);
    }
  };

  const handleDownloadJson = () => {
    const blob = new Blob([JSON.stringify(movies, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'fox-movie-catalog.json';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Manage FOX Movie Catalog"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm sm:p-6"
    >
      <div className="flex max-h-[90vh] w-full max-w-[880px] flex-col overflow-hidden rounded-xl border border-white/15 bg-[#0e1014] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 border-b border-white/10 px-5 py-4 sm:px-7">
          <div>
            <h2 className="font-display text-lg font-extrabold text-white sm:text-xl">
              Catalog Studio &amp; Vercel Deploy
            </h2>
            <p className="text-xs text-neutral-400">
              Publish movies, import Blogger posts, and export your catalog for GitHub &amp; Vercel.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Catalog Studio"
            className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-md border border-white/15 bg-white/5 text-neutral-200 hover:bg-white/10"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex gap-1 border-b border-white/10 bg-[#090b0e] px-5 py-2.5 sm:px-7">
          {(
            [
              { id: 'manage', label: 'Add & Manage Posts' },
              { id: 'import', label: 'Import from Blogger' },
              { id: 'deploy', label: 'GitHub & Vercel' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`min-h-[38px] cursor-pointer rounded-md px-3.5 text-sm font-semibold whitespace-nowrap transition-colors ${
                activeTab === tab.id
                  ? 'bg-[#e50914] text-white'
                  : 'text-neutral-300 hover:bg-white/5 hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-7">
          {activeTab === 'manage' && (
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
              {/* Publish Form */}
              <form onSubmit={handlePublish} className="space-y-4 lg:col-span-7">
                <h3 className="font-display text-base font-bold text-white">
                  Publish New Movie or Drama
                </h3>

                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <label className="block sm:col-span-2">
                    <span className="mb-1 block text-xs font-semibold text-neutral-300">
                      Title *
                    </span>
                    <input
                      type="text"
                      required
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="e.g., Shondha Tara or Action Movie 2026"
                      className="h-10 w-full rounded-md border border-white/15 bg-[#15181e] px-3 text-sm text-white placeholder:text-neutral-500 focus:border-[#e50914] focus:outline-none"
                    />
                  </label>

                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-neutral-300">
                      Category
                    </span>
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value as MovieCategory)}
                      className="h-10 w-full rounded-md border border-white/15 bg-[#15181e] px-3 text-sm text-white focus:border-[#e50914] focus:outline-none"
                    >
                      <option value="Movie">Movie</option>
                      <option value="Drama">Drama / নাটক</option>
                      <option value="Netflix">Netflix</option>
                    </select>
                  </label>

                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-neutral-300">
                      Poster Theme (Fallback Art)
                    </span>
                    <select
                      value={artTheme}
                      onChange={(e) => setArtTheme(e.target.value as PosterArtTheme)}
                      className="h-10 w-full rounded-md border border-white/15 bg-[#15181e] px-3 text-sm text-white focus:border-[#e50914] focus:outline-none"
                    >
                      {ART_THEMES.map((t) => (
                        <option key={t.value} value={t.value}>
                          {t.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block sm:col-span-2">
                    <span className="mb-1 block text-xs font-semibold text-neutral-300">
                      Video URL (YouTube link, direct .mp4, or embed URL)
                    </span>
                    <input
                      type="url"
                      value={videoUrl}
                      onChange={(e) => setVideoUrl(e.target.value)}
                      placeholder="https://www.youtube.com/watch?v=... or https://.../movie.mp4"
                      className="h-10 w-full rounded-md border border-white/15 bg-[#15181e] px-3 text-sm text-white placeholder:text-neutral-500 focus:border-[#e50914] focus:outline-none"
                    />
                    {videoUrl.trim() && (
                      <span className="mt-1 block text-[11px] text-neutral-400">
                        Detected format:{' '}
                        <strong className="text-neutral-200">
                          {detectedSource.kind.toUpperCase()}
                        </strong>
                      </span>
                    )}
                  </label>

                  <label className="block sm:col-span-2">
                    <span className="mb-1 block text-xs font-semibold text-neutral-300">
                      Poster Image URL (optional — auto-uses YouTube thumbnail if empty)
                    </span>
                    <input
                      type="url"
                      value={posterUrl}
                      onChange={(e) => setPosterUrl(e.target.value)}
                      placeholder="https://..."
                      className="h-10 w-full rounded-md border border-white/15 bg-[#15181e] px-3 text-sm text-white placeholder:text-neutral-500 focus:border-[#e50914] focus:outline-none"
                    />
                  </label>

                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-neutral-300">
                      Year
                    </span>
                    <input
                      type="text"
                      value={year}
                      onChange={(e) => setYear(e.target.value)}
                      className="h-10 w-full rounded-md border border-white/15 bg-[#15181e] px-3 text-sm text-white focus:border-[#e50914] focus:outline-none"
                    />
                  </label>

                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-neutral-300">
                      Duration
                    </span>
                    <input
                      type="text"
                      value={duration}
                      onChange={(e) => setDuration(e.target.value)}
                      placeholder="2h 10m or 8 Episodes"
                      className="h-10 w-full rounded-md border border-white/15 bg-[#15181e] px-3 text-sm text-white focus:border-[#e50914] focus:outline-none"
                    />
                  </label>

                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-neutral-300">
                      Language
                    </span>
                    <input
                      type="text"
                      value={language}
                      onChange={(e) => setLanguage(e.target.value)}
                      className="h-10 w-full rounded-md border border-white/15 bg-[#15181e] px-3 text-sm text-white focus:border-[#e50914] focus:outline-none"
                    />
                  </label>

                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-neutral-300">
                      Director
                    </span>
                    <input
                      type="text"
                      value={director}
                      onChange={(e) => setDirector(e.target.value)}
                      placeholder="Director name"
                      className="h-10 w-full rounded-md border border-white/15 bg-[#15181e] px-3 text-sm text-white focus:border-[#e50914] focus:outline-none"
                    />
                  </label>

                  <label className="block sm:col-span-2">
                    <span className="mb-1 block text-xs font-semibold text-neutral-300">
                      Cast (comma separated)
                    </span>
                    <input
                      type="text"
                      value={cast}
                      onChange={(e) => setCast(e.target.value)}
                      placeholder="Actor 1, Actor 2, Actor 3"
                      className="h-10 w-full rounded-md border border-white/15 bg-[#15181e] px-3 text-sm text-white placeholder:text-neutral-500 focus:border-[#e50914] focus:outline-none"
                    />
                  </label>

                  <label className="block sm:col-span-2">
                    <span className="mb-1 block text-xs font-semibold text-neutral-300">
                      Synopsis
                    </span>
                    <textarea
                      rows={3}
                      value={synopsis}
                      onChange={(e) => setSynopsis(e.target.value)}
                      placeholder="Short story summary..."
                      className="w-full rounded-md border border-white/15 bg-[#15181e] p-3 text-sm text-white placeholder:text-neutral-500 focus:border-[#e50914] focus:outline-none"
                    />
                  </label>
                </div>

                {formStatus && (
                  <p className="text-xs font-semibold text-emerald-400">{formStatus}</p>
                )}

                <button
                  type="submit"
                  className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-md bg-[#e50914] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#ff1744]"
                >
                  <Plus className="h-4 w-4" />
                  <span>Add to Catalog</span>
                </button>
              </form>

              {/* Current Catalog List */}
              <div className="flex flex-col lg:col-span-5">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <h3 className="font-display text-base font-bold text-white tabular-nums">
                    Published Titles ({movies.length})
                  </h3>
                  <button
                    type="button"
                    onClick={onResetCatalog}
                    className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-neutral-400 hover:text-white"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Reset Defaults</span>
                  </button>
                </div>

                <div className="max-h-[440px] divide-y divide-white/10 overflow-y-auto rounded-lg border border-white/10 bg-[#121417]">
                  {movies.map((m) => (
                    <div
                      key={m.id}
                      className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-white">
                          {m.title}
                        </p>
                        <p className="text-xs text-neutral-400 tabular-nums">
                          {m.category} · {m.year} · {m.duration}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onDeleteMovie(m.id)}
                        aria-label={`Delete ${m.title}`}
                        className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-md text-neutral-400 hover:bg-red-500/15 hover:text-red-400"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'import' && (
            <div className="space-y-4">
              <div>
                <h3 className="font-display text-base font-bold text-white">
                  Import Existing Blogger Posts
                </h3>
                <p className="mt-1 text-sm text-neutral-400">
                  Open{' '}
                  <code className="font-mono text-xs text-neutral-200">
                    https://foxmovie258.blogspot.com/feeds/posts/default?alt=json&amp;max-results=100
                  </code>{' '}
                  in your browser, copy the JSON output, and paste it below to bring your movies, YouTube embeds, and MP4 posts straight into this site.
                </p>
              </div>

              <textarea
                rows={9}
                value={bloggerJson}
                onChange={(e) => setBloggerJson(e.target.value)}
                placeholder='{"version":"1.0","feed":{"entry":[...]}}'
                className="w-full rounded-lg border border-white/15 bg-[#121417] p-3.5 font-mono text-xs text-neutral-200 placeholder:text-neutral-500 focus:border-[#e50914] focus:outline-none"
              />

              {importStatus && (
                <p
                  className={`text-sm font-semibold ${
                    importStatus.type === 'ok' ? 'text-emerald-400' : 'text-red-400'
                  }`}
                >
                  {importStatus.text}
                </p>
              )}

              <button
                type="button"
                onClick={handleImportSubmit}
                className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-md bg-[#e50914] px-5 text-sm font-semibold text-white hover:bg-[#ff1744]"
              >
                <Upload className="h-4 w-4" />
                <span>Import Blogger Posts</span>
              </button>
            </div>
          )}

          {activeTab === 'deploy' && (
            <div className="space-y-6">
              <div>
                <h3 className="font-display text-base font-bold text-white">
                  Ready for GitHub &amp; Vercel
                </h3>
                <p className="mt-1 text-sm text-neutral-400">
                  This project includes <code className="font-mono text-xs text-neutral-200">vercel.json</code> SPA rewrite rules so direct URLs like{' '}
                  <code className="font-mono text-xs text-neutral-200">/watch/...</code> and{' '}
                  <code className="font-mono text-xs text-neutral-200">/category/drama</code> work without 404 errors on Vercel.
                </p>
              </div>

              <ol className="space-y-3 rounded-lg border border-white/10 bg-[#121417] p-5 text-sm text-neutral-200">
                <li>
                  <strong className="text-white">1. Push to GitHub:</strong> Sync this project to a new GitHub repository.
                </li>
                <li>
                  <strong className="text-white">2. Import into Vercel:</strong> Go to{' '}
                  <span className="font-mono text-xs text-neutral-300">vercel.com/new</span>, select your GitHub repository, and click Deploy (Vite build command{' '}
                  <code className="font-mono text-xs text-neutral-300">npm run build</code> and{' '}
                  <code className="font-mono text-xs text-neutral-300">dist</code> output are already configured).
                </li>
                <li>
                  <strong className="text-white">3. Publish New Movies Permanently:</strong> Export your catalog JSON below and paste updated items into{' '}
                  <code className="font-mono text-xs text-neutral-300">src/data/movies.ts</code>, then push to GitHub to auto-deploy.
                </li>
              </ol>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={handleCopyJson}
                  className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-md bg-[#e50914] px-5 text-sm font-semibold text-white hover:bg-[#ff1744]"
                >
                  {copiedExport ? (
                    <>
                      <Check className="h-4 w-4" />
                      <span>Copied Catalog JSON</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4" />
                      <span>Copy Catalog JSON</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleDownloadJson}
                  className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-md border border-white/15 bg-white/5 px-5 text-sm font-semibold text-white hover:bg-white/10"
                >
                  <Download className="h-4 w-4" />
                  <span>Download fox-movie-catalog.json</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
