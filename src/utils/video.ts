export type VideoSourceKind = 'mp4' | 'youtube' | 'embed' | 'none';

export interface ResolvedVideoSource {
  kind: VideoSourceKind;
  src: string;
  youtubeId?: string;
  youtubeThumb?: string;
}

export function extractYouTubeId(input: string): string {
  const value = (input || '').trim();
  if (!value) return '';
  const match = value.match(
    /(?:youtube(?:-nocookie)?\.com\/(?:watch\?(?:[^#]*&)?v=|embed\/|shorts\/|live\/|v\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/i,
  );
  return match ? match[1] : '';
}

export function isDirectVideoUrl(input: string): boolean {
  const value = (input || '').trim();
  return /\.(?:mp4|webm|ogg|m3u8)(?:[?#].*)?$/i.test(value);
}

export function isSafeHttpUrl(input: string): boolean {
  try {
    const parsed = new URL(input.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function resolveVideoSource(rawUrl: string): ResolvedVideoSource {
  const url = (rawUrl || '').trim();
  if (!url) {
    return { kind: 'none', src: '' };
  }

  const ytId = extractYouTubeId(url);
  if (ytId) {
    return {
      kind: 'youtube',
      src: `https://www.youtube-nocookie.com/embed/${ytId}?rel=0&modestbranding=1`,
      youtubeId: ytId,
      youtubeThumb: `https://img.youtube.com/vi/${ytId}/hqdefault.jpg`,
    };
  }

  if (isDirectVideoUrl(url) && isSafeHttpUrl(url)) {
    return {
      kind: 'mp4',
      src: url,
    };
  }

  if (isSafeHttpUrl(url)) {
    return {
      kind: 'embed',
      src: url,
    };
  }

  return { kind: 'none', src: '' };
}

export function createSlug(title: string): string {
  const base = title
    .toLowerCase()
    .trim()
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 64);
  return base || `title-${Date.now()}`;
}

export function formatPublishDate(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return isoDate;
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}
