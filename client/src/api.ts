import type { MediaKind } from './types';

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

export interface SessionInfo {
  authenticated: boolean;
  initialized?: boolean;
  username: string;
  token?: string;
  expiresAt?: string;
}

export interface AuthStatus {
  initialized: boolean;
  guestAccessEnabled: boolean;
  authenticated: boolean;
}

export interface SiteSettings {
  loginGirlEnabled: boolean;
  guestAccessEnabled: boolean;
}

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    ...init,
    headers: {
      ...(init?.body ? { 'content-type': 'application/json' } : {}),
      ...init?.headers,
    },
  });
  const text = await response.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }
  if (!response.ok) {
    const message =
      data && typeof data === 'object' && 'error' in data
        ? String((data as { error: unknown }).error)
        : `请求失败 (${response.status})`;
    throw new ApiError(response.status, message);
  }
  return data as T;
}

export async function getAuthStatus(): Promise<AuthStatus> {
  return request<AuthStatus>('/api/auth/status');
}

export async function setupAdmin(username: string, password: string): Promise<SessionInfo> {
  return request<SessionInfo>('/api/auth/setup', {
    method: 'POST',
    body: JSON.stringify({ username, password }),
  });
}

export async function login(username: string, password: string): Promise<SessionInfo> {
  return request<SessionInfo>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ username, password }),
  });
}

export async function updateCredentials(input: {
  username: string;
  newPassword?: string;
}): Promise<{ username: string }> {
  return request<{ username: string }>('/api/auth/credentials', {
    method: 'PUT',
    body: JSON.stringify(input),
  });
}

export async function logout(): Promise<void> {
  await request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' });
}

export async function getMe(): Promise<SessionInfo> {
  return request<SessionInfo>('/api/auth/me');
}

export async function fetchStats(): Promise<Stats> {
  return request<Stats>('/api/stats');
}

export async function listMedia(): Promise<LibraryMedia[]> {
  const data = await request<{ items: LibraryMedia[] }>('/api/media');
  return data.items;
}

export async function createMedia(input: {
  title: string;
  url: string;
  kind: MediaKind;
}): Promise<LibraryMedia> {
  return request<LibraryMedia>('/api/media', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function updateMedia(
  id: number,
  input: { title: string; url: string; kind: MediaKind },
): Promise<LibraryMedia> {
  return request<LibraryMedia>(`/api/media/${id}`, {
    method: 'PUT',
    body: JSON.stringify(input),
  });
}

export async function deleteMedia(id: number): Promise<void> {
  await request<{ ok: boolean }>(`/api/media/${id}`, { method: 'DELETE' });
}

export async function listHistory(limit = 50): Promise<HistoryEntry[]> {
  const data = await request<{ items: HistoryEntry[] }>(`/api/history?limit=${limit}`);
  return data.items;
}

export async function recordPlay(input: {
  mediaId: number | null;
  title: string;
  url: string;
  kind: MediaKind;
  source: string;
}): Promise<void> {
  await request<HistoryEntry>('/api/history', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function clearPlayHistory(): Promise<number> {
  const data = await request<{ removed: number }>('/api/history', { method: 'DELETE' });
  return data.removed;
}

export async function fetchPublicSettings(): Promise<SiteSettings> {
  return request<SiteSettings>('/api/settings/public');
}

export async function fetchSettings(): Promise<SiteSettings> {
  return request<SiteSettings>('/api/settings');
}

export async function updateSettings(input: Partial<SiteSettings>): Promise<SiteSettings> {
  return request<SiteSettings>('/api/settings', {
    method: 'PUT',
    body: JSON.stringify(input),
  });
}
