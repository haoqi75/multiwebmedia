import { mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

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

export interface SiteSettings {
  loginGirlEnabled: boolean;
  guestAccessEnabled: boolean;
}

export interface AdminAccountRecord {
  username: string;
  passwordHash: string;
  passwordSalt: string;
}

type SqlParam = string | number | null;

const NOW_SQL = "strftime('%Y-%m-%dT%H:%M:%fZ', 'now')";

// Store the database beside the entry executable (e.g. dist/server.js ->
// dist/data/storage.db), regardless of the process working directory.
const entryDir = dirname(resolve(process.argv[1] || 'server.js'));
export const dataDir = resolve(process.env.DATA_DIR ?? join(entryDir, 'data'));
mkdirSync(dataDir, { recursive: true });
export const dbPath = join(dataDir, 'storage.db');

export const db = new DatabaseSync(dbPath);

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

  CREATE TABLE IF NOT EXISTS admin_account (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    username TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    password_salt TEXT NOT NULL,
    updated_at TEXT NOT NULL DEFAULT (${NOW_SQL})
  );
`);

function all<T>(sql: string, ...params: SqlParam[]): T[] {
  const rows = db.prepare(sql).all(...params);
  return rows as unknown as T[];
}

function get<T>(sql: string, ...params: SqlParam[]): T | null {
  const row = db.prepare(sql).get(...params);
  return (row as unknown as T | undefined) ?? null;
}

function run(sql: string, ...params: SqlParam[]): number {
  const result = db.prepare(sql).run(...params);
  return Number(result.changes);
}

export function listMedia(): LibraryMedia[] {
  return all<LibraryMedia>(
    `SELECT id, title, url, kind,
            created_at AS createdAt,
            updated_at AS updatedAt
     FROM media
     ORDER BY id DESC`,
  );
}

export function getMedia(id: number): LibraryMedia | null {
  return get<LibraryMedia>(
    `SELECT id, title, url, kind,
            created_at AS createdAt,
            updated_at AS updatedAt
     FROM media
     WHERE id = ?`,
    id,
  );
}

export function createMedia(input: { title: string; url: string; kind: MediaKind }): LibraryMedia {
  const result = get<{ id: number }>(
    `INSERT INTO media (title, url, kind)
     VALUES (?, ?, ?)
     RETURNING id`,
    input.title,
    input.url,
    input.kind,
  );
  return getMedia(result?.id ?? 0) as LibraryMedia;
}

export function updateMedia(
  id: number,
  input: { title: string; url: string; kind: MediaKind },
): LibraryMedia | null {
  const exists = getMedia(id);
  if (!exists) return null;
  run(
    `UPDATE media
     SET title = ?, url = ?, kind = ?, updated_at = ${NOW_SQL}
     WHERE id = ?`,
    input.title,
    input.url,
    input.kind,
    id,
  );
  return getMedia(id);
}

export function deleteMedia(id: number): boolean {
  return run('DELETE FROM media WHERE id = ?', id) > 0;
}

export function listHistory(limit = 50): HistoryEntry[] {
  const clamped = Math.min(Math.max(Math.trunc(limit) || 50, 1), 200);
  return all<HistoryEntry>(
    `SELECT id,
            media_id AS mediaId,
            title, url, kind, source,
            played_at AS playedAt
     FROM play_history
     ORDER BY id DESC
     LIMIT ?`,
    clamped,
  );
}

export function addHistory(input: {
  mediaId: number | null;
  title: string;
  url: string;
  kind: MediaKind;
  source: HistorySource;
}): HistoryEntry {
  const result = get<{ id: number }>(
    `INSERT INTO play_history (media_id, title, url, kind, source)
     VALUES (?, ?, ?, ?, ?)
     RETURNING id`,
    input.mediaId,
    input.title,
    input.url,
    input.kind,
    input.source,
  );
  return get<HistoryEntry>(
    `SELECT id,
            media_id AS mediaId,
            title, url, kind, source,
            played_at AS playedAt
     FROM play_history
     WHERE id = ?`,
    result?.id ?? 0,
  ) as HistoryEntry;
}

export function clearHistory(): number {
  return run('DELETE FROM play_history');
}

const LOGIN_GIRL_KEY = 'login_girl_enabled';
const GUEST_ACCESS_KEY = 'guest_access_enabled';

function getBooleanSetting(key: string, defaultValue: boolean): boolean {
  const row = get<{ value: string }>('SELECT value FROM settings WHERE key = ?', key);
  if (!row) return defaultValue;
  return row.value !== '0' && row.value !== 'false';
}

function setBooleanSetting(key: string, value: boolean): void {
  run(
    `INSERT INTO settings (key, value)
     VALUES (?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = ${NOW_SQL}`,
    key,
    value ? '1' : '0',
  );
}

export function getSiteSettings(): SiteSettings {
  return {
    loginGirlEnabled: getBooleanSetting(LOGIN_GIRL_KEY, true),
    guestAccessEnabled: getBooleanSetting(GUEST_ACCESS_KEY, true),
  };
}

export function updateSiteSettings(input: SiteSettings): SiteSettings {
  setBooleanSetting(LOGIN_GIRL_KEY, input.loginGirlEnabled);
  setBooleanSetting(GUEST_ACCESS_KEY, input.guestAccessEnabled);
  return getSiteSettings();
}

export function getAdminAccount(): AdminAccountRecord | null {
  return get<AdminAccountRecord>(
    `SELECT username,
            password_hash AS passwordHash,
            password_salt AS passwordSalt
     FROM admin_account
     WHERE id = 1`,
  );
}

export function createAdminAccount(input: {
  username: string;
  passwordHash: string;
  passwordSalt: string;
}): void {
  run(
    `INSERT INTO admin_account (id, username, password_hash, password_salt)
     VALUES (1, ?, ?, ?)`,
    input.username,
    input.passwordHash,
    input.passwordSalt,
  );
}

export function updateAdminAccount(input: {
  username: string;
  passwordHash: string;
  passwordSalt: string;
}): void {
  run(
    `UPDATE admin_account
     SET username = ?, password_hash = ?, password_salt = ?, updated_at = ${NOW_SQL}
     WHERE id = 1`,
    input.username,
    input.passwordHash,
    input.passwordSalt,
  );
}

export function updateSessionUsernames(oldUsername: string, newUsername: string): void {
  if (oldUsername === newUsername) return;
  run('UPDATE sessions SET username = ? WHERE username = ?', newUsername, oldUsername);
}

export function createSession(token: string, username: string, ttlMs: number): SessionRecord {
  run(`DELETE FROM sessions WHERE expires_at <= ${NOW_SQL}`);
  const expiresAt = new Date(Date.now() + ttlMs).toISOString();
  run('INSERT INTO sessions (token, username, expires_at) VALUES (?, ?, ?)', token, username, expiresAt);
  return { token, username, expiresAt };
}

export function getSession(token: string): SessionRecord | null {
  return get<SessionRecord>(
    `SELECT token, username, expires_at AS expiresAt
     FROM sessions
     WHERE token = ? AND expires_at > ${NOW_SQL}`,
    token,
  );
}

export function deleteSession(token: string): void {
  run('DELETE FROM sessions WHERE token = ?', token);
}

export function getStats(): Stats {
  const media = get<{ total: number; videos: number; audios: number }>(
    `SELECT COUNT(*) AS total,
            SUM(CASE WHEN kind = 'video' THEN 1 ELSE 0 END) AS videos,
            SUM(CASE WHEN kind = 'audio' THEN 1 ELSE 0 END) AS audios
     FROM media`,
  );
  const history = get<{ total: number }>('SELECT COUNT(*) AS total FROM play_history');
  return {
    mediaTotal: media?.total ?? 0,
    videoCount: media?.videos ?? 0,
    audioCount: media?.audios ?? 0,
    historyCount: history?.total ?? 0,
  };
}
