export type MovieCategory = 'Movie' | 'Drama' | 'Netflix';

export type PosterArtTheme =
  | 'crimson-noir'
  | 'dhaka-monsoon'
  | 'orbital-red'
  | 'harbor-gold'
  | 'coastal-mist'
  | 'midnight-express'
  | 'emerald-shadow'
  | 'amber-stage'
  | 'cobalt-pulse'
  | 'scarlet-echo'
  | 'velvet-dusk';

export interface MovieItem {
  id: string;
  slug: string;
  title: string;
  subtitle?: string;
  category: MovieCategory;
  tags: string[];
  year: number;
  duration: string;
  language: string;
  rating: string;
  director: string;
  cast: string[];
  publishedAt: string;
  posterUrl?: string;
  backdropUrl?: string;
  artTheme: PosterArtTheme;
  videoUrl: string;
  synopsis: string;
  featuredRank?: number;
}

export type AppRoute =
  | { view: 'home' }
  | { view: 'watch'; slug: string }
  | { view: 'category'; category: 'Latest' | MovieCategory }
  | { view: 'search'; query: string }
  | { view: 'watchlist' };
