import { Database } from 'bun:sqlite';
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

export type MediaKind = 'video' | 'audio';
export type HistorySource = 'local' | 'remote' | 'library';

export interface LibraryMedia {
  id: number;
  title: string;
  url: string;
  kind: MediaKind;
  createdAt: string;
  updatedAt: string;
}

export interface HistoryEntry {
  id: number;
  mediaId: number | null;
  title: string;
  url: string;
  kind: MediaKind;
  source: string;
  playedAt: string;
}

export interface Stats {
  mediaTotal: number;
  videoCount: number;
  audioCount: number;
  historyCount: number;
}

export interface SessionRecord {
  token: string;
  username: string;
  expiresAt: string;
}

const NOW_SQL = "strftime('%Y-%m-%dT%H:%M:%fZ', 'now')";

export const dataDir = resolve(process.env.DATA_DIR ?? resolve(process.cwd(), 'data'));
mkdirSync(dataDir, { recursive: true });
export const dbPath = join(dataDir, 'multiwebmedia.db');

export const db = new Database(dbPath, { create: true });

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS media (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    url TEXT NOT NULL,
    kind TEXT NOT NULL CHECK (kind IN ('video', 'audio')),
    created_at TEXT NOT NULL DEFAULT (${NOW_SQL}),
    updated_at TEXT NOT NULL DEFAULT (${NOW_SQL})
  );

  CREATE TABLE IF NOT EXISTS play_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    media_id INTEGER,
    title TEXT NOT NULL,
    url TEXT NOT NULL,
    kind TEXT NOT NULL CHECK (kind IN ('video', 'audio')),
    source TEXT NOT NULL DEFAULT 'remote',
    played_at TEXT NOT NULL DEFAULT (${NOW_SQL}),
    FOREIGN KEY (media_id) REFERENCES media(id) ON DELETE SET NULL
  );

  CREATE INDEX IF NOT EXISTS idx_play_history_played_at
    ON play_history (played_at DESC);

  CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY,
    username TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (${NOW_SQL}),
    expires_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at TEXT NOT NULL DEFAULT (${NOW_SQL})
  );
`);

export function listMedia(): LibraryMedia[] {
  return db
    .query<LibraryMedia, []>(
      `SELECT id, title, url, kind,
              created_at AS createdAt,
              updated_at AS updatedAt
       FROM media
       ORDER BY id DESC`,
    )
    .all();
}

export function getMedia(id: number): LibraryMedia | null {
  return (
    db
      .query<LibraryMedia, [number]>(
        `SELECT id, title, url, kind,
                created_at AS createdAt,
                updated_at AS updatedAt
         FROM media
         WHERE id = ?`,
      )
      .get(id) ?? null
  );
}

export function createMedia(input: { title: string; url: string; kind: MediaKind }): LibraryMedia {
  const result = db
    .query<{ id: number }, [string, string, MediaKind]>(
      `INSERT INTO media (title, url, kind)
       VALUES (?, ?, ?)
       RETURNING id`,
    )
    .get(input.title, input.url, input.kind);
  return getMedia(result?.id ?? 0) as LibraryMedia;
}

export function updateMedia(
  id: number,
  input: { title: string; url: string; kind: MediaKind },
): LibraryMedia | null {
  const exists = getMedia(id);
  if (!exists) return null;
  db.query<unknown, [string, string, MediaKind, number]>(
    `UPDATE media
     SET title = ?, url = ?, kind = ?, updated_at = ${NOW_SQL}
     WHERE id = ?`,
  ).run(input.title, input.url, input.kind, id);
  return getMedia(id);
}

export function deleteMedia(id: number): boolean {
  const result = db.query<unknown, [number]>('DELETE FROM media WHERE id = ?').run(id);
  return result.changes > 0;
}

export function listHistory(limit = 50): HistoryEntry[] {
  const clamped = Math.min(Math.max(Math.trunc(limit) || 50, 1), 200);
  return db
    .query<HistoryEntry, [number]>(
      `SELECT id,
              media_id AS mediaId,
              title, url, kind, source,
              played_at AS playedAt
       FROM play_history
       ORDER BY id DESC
       LIMIT ?`,
    )
    .all(clamped);
}

export function addHistory(input: {
  mediaId: number | null;
  title: string;
  url: string;
  kind: MediaKind;
  source: HistorySource;
}): HistoryEntry {
  const result = db
    .query<{ id: number }, [number | null, string, string, MediaKind, string]>(
      `INSERT INTO play_history (media_id, title, url, kind, source)
       VALUES (?, ?, ?, ?, ?)
       RETURNING id`,
    )
    .get(input.mediaId, input.title, input.url, input.kind, input.source);
  return db
    .query<HistoryEntry, [number]>(
      `SELECT id,
              media_id AS mediaId,
              title, url, kind, source,
              played_at AS playedAt
       FROM play_history
       WHERE id = ?`,
    )
    .get(result?.id ?? 0) as HistoryEntry;
}

export function clearHistory(): number {
  const result = db.query<unknown, []>('DELETE FROM play_history').run();
  return result.changes;
}

export interface SiteSettings {
  loginGirlEnabled: boolean;
}

const LOGIN_GIRL_KEY = 'login_girl_enabled';

export function getSiteSettings(): SiteSettings {
  const row = db
    .query<{ value: string }, [string]>('SELECT value FROM settings WHERE key = ?')
    .get(LOGIN_GIRL_KEY);
  return {
    loginGirlEnabled: row ? row.value !== '0' && row.value !== 'false' : true,
  };
}

export function updateSiteSettings(input: SiteSettings): SiteSettings {
  db.query<unknown, [string, string]>(
    `INSERT INTO settings (key, value)
     VALUES (?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = ${NOW_SQL}`,
  ).run(LOGIN_GIRL_KEY, input.loginGirlEnabled ? '1' : '0');
  return getSiteSettings();
}

export function createSession(
  token: string,
  username: string,
  ttlMs: number,
): SessionRecord {
  db.query<unknown, []>(`DELETE FROM sessions WHERE expires_at <= ${NOW_SQL}`).run();
  const expiresAt = new Date(Date.now() + ttlMs).toISOString();
  db.query<unknown, [string, string, string]>(
    'INSERT INTO sessions (token, username, expires_at) VALUES (?, ?, ?)',
  ).run(token, username, expiresAt);
  return { token, username, expiresAt };
}

export function getSession(token: string): SessionRecord | null {
  return (
    db
      .query<SessionRecord, [string]>(
        `SELECT token, username, expires_at AS expiresAt
         FROM sessions
         WHERE token = ? AND expires_at > ${NOW_SQL}`,
      )
      .get(token) ?? null
  );
}

export function deleteSession(token: string): void {
  db.query<unknown, [string]>('DELETE FROM sessions WHERE token = ?').run(token);
}

export function getStats(): Stats {
  const media = db
    .query<{ total: number; videos: number; audios: number }, []>(
      `SELECT COUNT(*) AS total,
              SUM(CASE WHEN kind = 'video' THEN 1 ELSE 0 END) AS videos,
              SUM(CASE WHEN kind = 'audio' THEN 1 ELSE 0 END) AS audios
       FROM media`,
    )
    .get();
  const history = db
    .query<{ total: number }, []>('SELECT COUNT(*) AS total FROM play_history')
    .get();
  return {
    mediaTotal: media?.total ?? 0,
    videoCount: media?.videos ?? 0,
    audioCount: media?.audios ?? 0,
    historyCount: history?.total ?? 0,
  };
}
