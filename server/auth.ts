import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import type { IncomingMessage } from 'node:http';
import { createSession, deleteSession, getSession } from './db.ts';

export const ADMIN_USERNAME = process.env.ADMIN_USERNAME ?? 'admin';
export const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD ?? 'admin123';
export const USING_DEFAULT_CREDENTIALS = !process.env.ADMIN_USERNAME && !process.env.ADMIN_PASSWORD;
export const SESSION_COOKIE = 'mwm_session';

const parsedTtlHours = Number(process.env.SESSION_TTL_HOURS ?? 168);
export const SESSION_TTL_HOURS =
  Number.isFinite(parsedTtlHours) && parsedTtlHours > 0 ? parsedTtlHours : 168;
const SESSION_TTL_SECONDS = Math.trunc(SESSION_TTL_HOURS * 3600);

function digest(value: string): Buffer {
  return createHash('sha256').update(value).digest();
}

export function verifyCredentials(username: string, password: string): boolean {
  const userMatches = timingSafeEqual(digest(username), digest(ADMIN_USERNAME));
  const passMatches = timingSafeEqual(digest(password), digest(ADMIN_PASSWORD));
  return userMatches && passMatches;
}

function parseCookies(header: string | undefined): Record<string, string> {
  const cookies: Record<string, string> = {};
  if (!header) return cookies;
  for (const part of header.split(';')) {
    const index = part.indexOf('=');
    if (index < 0) continue;
    const name = part.slice(0, index).trim();
    const value = part.slice(index + 1).trim();
    if (name) cookies[name] = decodeURIComponent(value);
  }
  return cookies;
}

export function getRequestToken(req: IncomingMessage): string | null {
  const authorization = req.headers.authorization;
  if (typeof authorization === 'string' && authorization.toLowerCase().startsWith('bearer ')) {
    const token = authorization.slice(7).trim();
    if (token) return token;
  }
  const cookies = parseCookies(req.headers.cookie);
  return cookies[SESSION_COOKIE] ?? null;
}

export function getAuthenticatedUser(req: IncomingMessage): { username: string; token: string } | null {
  const token = getRequestToken(req);
  if (!token) return null;
  const session = getSession(token);
  if (!session) return null;
  return { username: session.username, token };
}

export function startSession(username: string): { token: string; username: string; expiresAt: string } {
  const token = randomBytes(32).toString('hex');
  return createSession(token, username, SESSION_TTL_SECONDS * 1000);
}

export function endSession(token: string): void {
  deleteSession(token);
}

export function sessionCookie(token: string): string {
  const parts = [
    `${SESSION_COOKIE}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${SESSION_TTL_SECONDS}`,
  ];
  if (process.env.COOKIE_SECURE === '1') parts.push('Secure');
  return parts.join('; ');
}

export function clearSessionCookie(): string {
  const parts = [
    `${SESSION_COOKIE}=`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    'Max-Age=0',
  ];
  if (process.env.COOKIE_SECURE === '1') parts.push('Secure');
  return parts.join('; ');
}
