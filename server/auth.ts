import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import type { IncomingMessage } from 'node:http';
import {
  createAdminAccount,
  createSession,
  deleteSession,
  getAdminAccount,
  getSession,
  updateAdminAccount,
  updateSessionUsernames,
} from './db.ts';

export const SESSION_COOKIE = 'mwm_session';

const parsedTtlHours = Number(process.env.SESSION_TTL_HOURS ?? 168);
export const SESSION_TTL_HOURS =
  Number.isFinite(parsedTtlHours) && parsedTtlHours > 0 ? parsedTtlHours : 168;
const SESSION_TTL_SECONDS = Math.trunc(SESSION_TTL_HOURS * 3600);

function digest(value: string): Buffer {
  return createHash('sha256').update(value).digest();
}

function hashPassword(password: string, salt = randomBytes(16).toString('hex')): {
  passwordHash: string;
  passwordSalt: string;
} {
  const passwordHash = scryptSync(password, salt, 64, {
    N: 16384,
    r: 8,
    p: 1,
    maxmem: 64 * 1024 * 1024,
  }).toString('hex');
  return { passwordHash, passwordSalt: salt };
}

export function isInitialized(): boolean {
  return getAdminAccount() !== null;
}

export function getAdminUsername(): string | null {
  return getAdminAccount()?.username ?? null;
}

export function initializeAdminAccount(username: string, password: string): { username: string } {
  if (getAdminAccount()) {
    throw new Error('管理员账号已经初始化。');
  }
  createAdminAccount({ username, ...hashPassword(password) });
  return { username };
}

export function updateAdminCredentials(input: {
  username: string;
  newPassword?: string;
}): { username: string } {
  const current = getAdminAccount();
  if (!current) {
    throw new Error('管理员账号尚未初始化。');
  }
  const credentials = input.newPassword
    ? hashPassword(input.newPassword)
    : {
        passwordHash: current.passwordHash,
        passwordSalt: current.passwordSalt,
      };
  updateAdminAccount({ username: input.username, ...credentials });
  updateSessionUsernames(current.username, input.username);
  return { username: input.username };
}

export function verifyCredentials(username: string, password: string): boolean {
  const account = getAdminAccount();
  if (!account) return false;
  const computed = scryptSync(password, account.passwordSalt, 64, {
    N: 16384,
    r: 8,
    p: 1,
    maxmem: 64 * 1024 * 1024,
  });
  const stored = Buffer.from(account.passwordHash, 'hex');
  const passMatches =
    stored.length === computed.length && timingSafeEqual(stored, computed);
  const userMatches = timingSafeEqual(digest(username), digest(account.username));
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
