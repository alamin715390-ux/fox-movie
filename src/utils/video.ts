export type VideoSourceKind = 'gdrive' | 'youtube' | 'mp4' | 'embed' | 'none';

export interface ResolvedVideoSource {
  kind: VideoSourceKind;
  src: string;
  label: string;
  youtubeId?: string;
  youtubeThumb?: string;
  driveId?: string;
  driveThumb?: string;
}

export function extractYouTubeId(input: string): string {
  const value = (input || '').trim();
  if (!value) return '';
  const match = value.match(
    /(?:youtube(?:-nocookie)?\.com\/(?:watch\?(?:[^#]*&)?v=|embed\/|shorts\/|live\/|v\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/i,
  );
  return match ? match[1] : '';
}

export function extractGoogleDriveId(input: string): string {
  const value = (input || '').trim();
  if (!value) return '';

  // Matches:
  // - https://drive.google.com/file/d/FILE_ID/view?usp=sharing
  // - https://drive.google.com/file/d/FILE_ID/preview
  // - https://docs.google.com/file/d/FILE_ID/edit
  const filePathMatch = value.match(
    /(?:drive|docs)\.google\.com\/file\/d\/([a-zA-Z0-9_-]{10,})/i,
  );
  if (filePathMatch) return filePathMatch[1];

  // Matches:
  // - https://drive.google.com/open?id=FILE_ID
  // - https://drive.google.com/uc?id=FILE_ID&export=download
  const queryIdMatch = value.match(
    /drive\.google\.com\/(?:open|uc|thumbnail)\?(?:[^#]*&)?id=([a-zA-Z0-9_-]{10,})/i,
  );
  if (queryIdMatch) return queryIdMatch[1];

  return '';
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
    return { kind: 'none', src: '', label: 'No Video Link' };
  }

  const driveId = extractGoogleDriveId(url);
  if (driveId) {
    return {
      kind: 'gdrive',
      src: `https://drive.google.com/file/d/${driveId}/preview`,
      label: 'Google Drive Player',
      driveId,
      driveThumb: `https://drive.google.com/thumbnail?id=${driveId}&sz=w800`,
    };
  }

  const ytId = extractYouTubeId(url);
  if (ytId) {
    return {
      kind: 'youtube',
      src: `https://www.youtube-nocookie.com/embed/${ytId}?rel=0&modestbranding=1&autoplay=1`,
      label: 'YouTube HD Player',
      youtubeId: ytId,
      youtubeThumb: `https://img.youtube.com/vi/${ytId}/hqdefault.jpg`,
    };
  }

  if (isDirectVideoUrl(url) && isSafeHttpUrl(url)) {
    return {
      kind: 'mp4',
      src: url,
      label: 'Direct MP4 Player',
    };
  }

  if (isSafeHttpUrl(url)) {
    return {
      kind: 'embed',
      src: url,
      label: 'Embedded Stream Player',
    };
  }

  return { kind: 'none', src: '', label: 'Invalid Video URL' };
}

export function createSlug(title: string): string {
  const ascii = title
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 80);
  if (ascii.length >= 2) {
    return ascii;
  }
  return `movie-${Date.now().toString(36)}`;
}

export function createSafeDocId(prefix = 'mv'): string {
  const randomPart = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now().toString(36)}-${randomPart}`;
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
