export type MediaKind = 'video' | 'audio';

export interface MediaItem {
  id: string;
  title: string;
  /** Playable source URL (blob: for local files, remote URL for network media). */
  src: string;
  kind: MediaKind;
  source: 'local' | 'remote';
  /** Original remote URL when a stream proxy is used. */
  origin?: string;
  /** Set when the item comes from the backend SQL media library. */
  libraryId?: number;
  /** Original File object for local playback, used when server-side transcoding is needed. */
  file?: File;
}

const VIDEO_EXTENSIONS = ['mp4', 'webm', 'ogv', 'mov', 'm4v', 'mkv', 'avi'];
const AUDIO_EXTENSIONS = ['mp3', 'wav', 'ogg', 'oga', 'flac', 'm4a', 'aac', 'opus', 'weba'];

function extensionOf(name: string): string {
  const clean = name.split(/[?#]/)[0] ?? '';
  const dot = clean.lastIndexOf('.');
  return dot >= 0 ? clean.slice(dot + 1).toLowerCase() : '';
}

export function detectKind(nameOrType: string, mimeType = ''): MediaKind {
  if (mimeType.startsWith('audio/')) return 'audio';
  if (mimeType.startsWith('video/')) return 'video';
  const ext = extensionOf(nameOrType);
  if (AUDIO_EXTENSIONS.includes(ext)) return 'audio';
  if (VIDEO_EXTENSIONS.includes(ext)) return 'video';
  return 'video';
}

export function titleFromUrl(rawUrl: string): string {
  try {
    const url = new URL(rawUrl);
    const last = url.pathname.split('/').filter(Boolean).pop();
    return last ? decodeURIComponent(last) : rawUrl;
  } catch {
    return rawUrl;
  }
}

export function normalizeMediaUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  let candidate = trimmed;
  if (!/^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(candidate)) {
    candidate = `https://${candidate}`;
  }
  try {
    const url = new URL(candidate);
    if (!['http:', 'https:'].includes(url.protocol)) return null;
    return url.toString();
  } catch {
    return null;
  }
}

export function proxiedStreamUrl(origin: string): string {
  return `/api/stream?url=${encodeURIComponent(origin)}`;
}
