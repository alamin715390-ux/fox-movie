import { useState } from 'react';
import type { MovieItem, PosterArtTheme } from '../types/movie';
import { resolveVideoSource } from '../utils/video';

interface PosterArtProps {
  movie: MovieItem;
  className?: string;
  showTitleOverlay?: boolean;
}

const THEME_PALETTES: Record<
  PosterArtTheme,
  { bg1: string; bg2: string; accent: string; accentSoft: string; motif: 'city' | 'orbit' | 'waves' | 'train' | 'spotlight' | 'arch' }
> = {
  'crimson-noir': {
    bg1: '#1d0a0e',
    bg2: '#07080c',
    accent: '#e50914',
    accentSoft: '#6b121b',
    motif: 'city',
  },
  'dhaka-monsoon': {
    bg1: '#23180c',
    bg2: '#0a0b10',
    accent: '#f59e0b',
    accentSoft: '#78350f',
    motif: 'waves',
  },
  'orbital-red': {
    bg1: '#1f0c18',
    bg2: '#060913',
    accent: '#ff2b55',
    accentSoft: '#4c1d95',
    motif: 'orbit',
  },
  'harbor-gold': {
    bg1: '#1c1509',
    bg2: '#07090e',
    accent: '#eab308',
    accentSoft: '#422006',
    motif: 'spotlight',
  },
  'coastal-mist': {
    bg1: '#0b1e24',
    bg2: '#05080d',
    accent: '#38bdf8',
    accentSoft: '#164e63',
    motif: 'waves',
  },
  'midnight-express': {
    bg1: '#12182b',
    bg2: '#05060a',
    accent: '#ef4444',
    accentSoft: '#1e3a8a',
    motif: 'train',
  },
  'emerald-shadow': {
    bg1: '#081f1c',
    bg2: '#04080a',
    accent: '#10b981',
    accentSoft: '#064e3b',
    motif: 'waves',
  },
  'amber-stage': {
    bg1: '#251409',
    bg2: '#090707',
    accent: '#f97316',
    accentSoft: '#7c2d12',
    motif: 'arch',
  },
  'cobalt-pulse': {
    bg1: '#0c1a36',
    bg2: '#05070e',
    accent: '#3b82f6',
    accentSoft: '#1e40af',
    motif: 'city',
  },
  'scarlet-echo': {
    bg1: '#280814',
    bg2: '#08050b',
    accent: '#f43f5e',
    accentSoft: '#881337',
    motif: 'orbit',
  },
  'velvet-dusk': {
    bg1: '#1e1026',
    bg2: '#08060c',
    accent: '#d946ef',
    accentSoft: '#581c87',
    motif: 'arch',
  },
};

function EditorialPosterSvg({ movie }: { movie: MovieItem }) {
  const palette = THEME_PALETTES[movie.artTheme] || THEME_PALETTES['crimson-noir'];
  const uid = `art-${movie.id.replace(/[^a-zA-Z0-9_-]/g, '')}`;

  return (
    <div className="relative h-full w-full overflow-hidden select-none">
      <svg
        viewBox="0 0 300 440"
        preserveAspectRatio="xMidYMid slice"
        className="h-full w-full"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`${uid}-bg`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={palette.bg1} />
            <stop offset="100%" stopColor={palette.bg2} />
          </linearGradient>
          <radialGradient id={`${uid}-glow`} cx="50%" cy="32%" r="58%">
            <stop offset="0%" stopColor={palette.accent} stopOpacity="0.42" />
            <stop offset="55%" stopColor={palette.accentSoft} stopOpacity="0.16" />
            <stop offset="100%" stopColor={palette.bg2} stopOpacity="0" />
          </radialGradient>
        </defs>

        <rect width="300" height="440" fill={`url(#${uid}-bg)`} />
        <rect width="300" height="440" fill={`url(#${uid}-glow)`} />

        {palette.motif === 'orbit' && (
          <g opacity="0.9">
            <circle cx="150" cy="150" r="68" fill={palette.accentSoft} opacity="0.7" />
            <circle cx="164" cy="142" r="56" fill={palette.bg2} opacity="0.88" />
            <ellipse
              cx="150"
              cy="154"
              rx="116"
              ry="26"
              fill="none"
              stroke={palette.accent}
              strokeWidth="2.5"
              transform="rotate(-18 150 154)"
              opacity="0.85"
            />
            <circle cx="62" cy="86" r="2.2" fill="#ffffff" opacity="0.6" />
            <circle cx="242" cy="72" r="1.8" fill="#ffffff" opacity="0.5" />
            <circle cx="222" cy="212" r="2" fill="#ffffff" opacity="0.45" />
          </g>
        )}

        {palette.motif === 'city' && (
          <g opacity="0.85">
            <circle cx="150" cy="138" r="62" fill={palette.accent} opacity="0.24" />
            <rect x="26" y="185" width="44" height="175" fill="#090c12" />
            <rect x="78" y="142" width="52" height="218" fill="#0c1018" />
            <rect x="138" y="168" width="42" height="192" fill="#080b10" />
            <rect x="188" y="128" width="56" height="232" fill="#0d111a" />
            <rect x="252" y="178" width="32" height="182" fill="#090c12" />
            <line x1="0" y1="300" x2="300" y2="300" stroke={palette.accent} strokeWidth="2" opacity="0.65" />
            <rect x="92" y="164" width="6" height="14" fill={palette.accent} opacity="0.8" />
            <rect x="206" y="152" width="8" height="16" fill="#fef3c7" opacity="0.7" />
            <rect x="206" y="182" width="8" height="16" fill="#fef3c7" opacity="0.35" />
          </g>
        )}

        {palette.motif === 'waves' && (
          <g opacity="0.9">
            <circle cx="150" cy="146" r="54" fill={palette.accent} opacity="0.32" />
            <circle cx="150" cy="146" r="34" fill={palette.accent} opacity="0.58" />
            <path
              d="M0 245 Q75 215 150 245 T300 245 L300 440 L0 440 Z"
              fill="#070b10"
              opacity="0.88"
            />
            <path
              d="M0 278 Q85 252 165 278 T300 274"
              fill="none"
              stroke={palette.accent}
              strokeWidth="2"
              opacity="0.55"
            />
            <path
              d="M0 308 Q95 288 180 308 T300 304"
              fill="none"
              stroke="#ffffff"
              strokeWidth="1"
              opacity="0.22"
            />
          </g>
        )}

        {palette.motif === 'train' && (
          <g opacity="0.9">
            <path d="M150 130 L42 360 L258 360 Z" fill={palette.accent} opacity="0.16" />
            <line x1="150" y1="130" x2="72" y2="360" stroke="#ffffff" strokeWidth="1.5" opacity="0.3" />
            <line x1="150" y1="130" x2="228" y2="360" stroke="#ffffff" strokeWidth="1.5" opacity="0.3" />
            <rect x="98" y="156" width="104" height="92" rx="14" fill="#090d16" stroke={palette.accent} strokeWidth="2" />
            <circle cx="122" cy="218" r="9" fill="#fef3c7" opacity="0.95" />
            <circle cx="178" cy="218" r="9" fill="#fef3c7" opacity="0.95" />
            <rect x="114" y="172" width="72" height="28" rx="4" fill={palette.accentSoft} opacity="0.65" />
          </g>
        )}

        {palette.motif === 'spotlight' && (
          <g opacity="0.9">
            <polygon points="150,24 44,350 256,350" fill={palette.accent} opacity="0.14" />
            <circle cx="150" cy="156" r="56" fill="none" stroke={palette.accent} strokeWidth="1.5" opacity="0.55" />
            <circle cx="150" cy="156" r="32" fill={palette.accent} opacity="0.28" />
            <rect x="128" y="198" width="44" height="122" rx="22" fill="#07090e" opacity="0.92" />
            <circle cx="150" cy="176" r="19" fill="#07090e" opacity="0.92" />
          </g>
        )}

        {palette.motif === 'arch' && (
          <g opacity="0.9">
            <path
              d="M66 330 L66 168 A84 84 0 0 1 234 168 L234 330 Z"
              fill="#090a0f"
              stroke={palette.accent}
              strokeWidth="2"
              opacity="0.9"
            />
            <path
              d="M92 330 L92 174 A58 58 0 0 1 208 174 L208 330 Z"
              fill={palette.accentSoft}
              opacity="0.35"
            />
            <circle cx="150" cy="150" r="24" fill={palette.accent} opacity="0.72" />
          </g>
        )}

        {/* Editorial frame border */}
        <rect
          x="14"
          y="14"
          width="272"
          height="412"
          rx="4"
          fill="none"
          stroke="#ffffff"
          strokeOpacity="0.12"
          strokeWidth="1"
        />
      </svg>

      {/* Bottom typographic poster lockup */}
      <div className="pointer-events-none absolute inset-0 flex flex-col justify-between bg-gradient-to-t from-black/95 via-black/25 to-black/35 p-4">
        <div className="flex items-center justify-between text-[10px] font-semibold tracking-[0.18em] text-white/65 uppercase">
          <span>{movie.category}</span>
          <span className="tabular-nums">{movie.year}</span>
        </div>
        <div className="space-y-1">
          <p className="font-display text-lg leading-tight font-extrabold tracking-tight text-white drop-shadow">
            {movie.title}
          </p>
          {movie.subtitle && (
            <p className="text-[11px] font-medium text-white/70">{movie.subtitle}</p>
          )}
        </div>
      </div>
    </div>
  );
}

export function PosterArt({ movie, className = '', showTitleOverlay = false }: PosterArtProps) {
  const [imgFailed, setImgFailed] = useState(false);

  const resolvedVideo = resolveVideoSource(movie.videoUrl);
  const candidateImage = movie.posterUrl?.trim() || resolvedVideo.youtubeThumb || '';

  if (!candidateImage || imgFailed) {
    return (
      <div className={`h-full w-full ${className}`}>
        <EditorialPosterSvg movie={movie} />
      </div>
    );
  }

  return (
    <div className={`relative h-full w-full overflow-hidden bg-[#121417] ${className}`}>
      <img
        src={candidateImage}
        alt={movie.title}
        referrerPolicy="no-referrer"
        loading="lazy"
        onError={() => setImgFailed(true)}
        className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-105"
      />
      {showTitleOverlay && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent p-4">
          <p className="font-display text-base font-bold text-white">{movie.title}</p>
        </div>
      )}
    </div>
  );
}
