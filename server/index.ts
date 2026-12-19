import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { dirname, extname, join, normalize, resolve } from 'node:path';
import { Readable } from 'node:stream';
import { printBanner } from './console.ts';
import {
  clearSessionCookie,
  endSession,
  getAdminUsername,
  getAuthenticatedUser,
  getRequestToken,
  initializeAdminAccount,
  isInitialized,
  sessionCookie,
  startSession,
  updateAdminCredentials,
  verifyCredentials,
} from './auth.ts';
import {
  addHistory,
  clearHistory,
  createMedia,
  db,
  dbPath,
  deleteMedia,
  getMedia,
  getSiteSettings,
  getStats,
  listHistory,
  listMedia,
  updateMedia,
  updateSiteSettings,
  type HistorySource,
  type MediaKind,
} from './db.ts';
import {
  isFfmpegAvailable,
  probeMediaDuration,
  resolveTranscodeUpload,
  saveTranscodeUpload,
  streamTranscodedMedia,
} from './transcode.ts';

const PORT = Number(process.env.PORT ?? 3000);
const HOST = process.env.HOST ?? '0.0.0.0';

// Locate static assets relative to the entry file so the built dist/ folder is
// relocatable and runnable from any cwd: dist/server.js -> dist/static, while
// dev source server/index.ts -> ../dist/static. CLIENT_DIR always wins.
function resolveClientDir(): string {
  const envDir = process.env.CLIENT_DIR;
  if (envDir) return resolve(envDir);
  const entryDir = dirname(resolve(process.argv[1] || 'server.js'));
  const candidates = [
    resolve(entryDir, 'static'),
    resolve(entryDir, '../dist/static'),
    resolve(process.cwd(), 'dist/static'),
    resolve(process.cwd(), 'static'),
  ];
  return candidates.find((dir) => existsSync(join(dir, 'index.html'))) ?? candidates[0]!;
}

const clientDir = resolveClientDir();

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.map': 'application/json; charset=utf-8',
};

const STREAM_HEADERS = [
  'content-type',
  'content-length',
  'content-range',
  'accept-ranges',
  'last-modified',
  'etag',
  'cache-control',
] as const;

class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function sendJson(
  res: ServerResponse,
  status: number,
  body: unknown,
  extraHeaders: Record<string, string> = {},
) {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'content-length': Buffer.byteLength(payload),
    ...extraHeaders,
  });
  res.end(payload);
}

function requireAuth(req: IncomingMessage, res: ServerResponse) {
  const user = getAuthenticatedUser(req);
  if (!user) {
    sendJson(res, 401, { error: '未登录或会话已过期，请先登录。' });
    return null;
  }
  return user;
}

function requireMediaAccess(req: IncomingMessage, res: ServerResponse): boolean {
  if (getSiteSettings().guestAccessEnabled) return true;
  if (getAuthenticatedUser(req)) return true;
  sendJson(res, 401, { error: '当前已关闭访客使用，请先登录。' });
  return false;
}

async function readJsonBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += buffer.length;
    if (size > 1_000_000) throw new HttpError(413, 'Request body too large');
    chunks.push(buffer);
  }
  if (size === 0) return {};
  try {
    const parsed: unknown = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('not an object');
    }
    return parsed as Record<string, unknown>;
  } catch {
    throw new HttpError(400, 'Invalid JSON body');
  }
}

function asString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function inferKind(nameOrUrl: string): MediaKind {
  const clean = nameOrUrl.split(/[?#]/)[0] ?? '';
  const ext = clean.slice(clean.lastIndexOf('.') + 1).toLowerCase();
  return ['mp3', 'wav', 'ogg', 'oga', 'flac', 'm4a', 'aac', 'opus', 'weba'].includes(ext)
    ? 'audio'
    : 'video';
}

function titleFromUrl(url: URL): string {
  const last = url.pathname.split('/').filter(Boolean).pop();
  return last ? decodeURIComponent(last) : url.hostname;
}

function validateMediaPayload(
  body: Record<string, unknown>,
  existing?: { title: string; url: string; kind: MediaKind },
): { title: string; url: string; kind: MediaKind } {
  const rawUrl = asString(body.url) || existing?.url || '';
  if (!rawUrl) throw new HttpError(400, 'url is required');

  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new HttpError(400, 'url is invalid');
  }
  if (!['http:', 'https:'].includes(parsed.protocol)) {
    throw new HttpError(400, 'url must use http or https');
  }
  const url = parsed.toString();

  const rawKind = asString(body.kind) || existing?.kind || inferKind(url);
  if (rawKind !== 'video' && rawKind !== 'audio') {
    throw new HttpError(400, 'kind must be "video" or "audio"');
  }
  const kind: MediaKind = rawKind;

  const title = asString(body.title) || existing?.title || titleFromUrl(parsed);
  return { title, url, kind };
}

function validateAccountPayload(body: Record<string, unknown>): { username: string; password: string } {
  const username = asString(body.username);
  const password = typeof body.password === 'string' ? body.password : '';
  if (!username) throw new HttpError(400, '请输入用户名');
  if (username.length > 64) throw new HttpError(400, '用户名不能超过 64 个字符');
  if (!password) throw new HttpError(400, '请输入密码');
  if (password.length < 4) throw new HttpError(400, '密码至少需要 4 位');
  if (password.length > 128) throw new HttpError(400, '密码不能超过 128 位');
  return { username, password };
}

function validateHistoryPayload(body: Record<string, unknown>) {
  const title = asString(body.title);
  const url = asString(body.url);
  if (!title) throw new HttpError(400, 'title is required');
  if (!url) throw new HttpError(400, 'url is required');

  const rawKind = asString(body.kind) || 'video';
  if (rawKind !== 'video' && rawKind !== 'audio') {
    throw new HttpError(400, 'kind must be "video" or "audio"');
  }
  const rawSource = asString(body.source) || 'remote';
  const source: HistorySource =
    rawSource === 'local' || rawSource === 'library' ? rawSource : 'remote';

  const mediaIdRaw = body.mediaId;
  let mediaId: number | null = null;
  if (mediaIdRaw !== undefined && mediaIdRaw !== null && mediaIdRaw !== '') {
    const numeric = Number(mediaIdRaw);
    if (!Number.isInteger(numeric) || numeric <= 0) {
      throw new HttpError(400, 'mediaId must be a positive integer');
    }
    mediaId = numeric;
  }
  return { mediaId, title, url, kind: rawKind as MediaKind, source };
}

function handleApi(req: IncomingMessage, res: ServerResponse, requestUrl: URL): boolean {
  const { pathname } = requestUrl;

  if (pathname === '/api/health') {
    sendJson(res, 200, {
      status: 'ok',
      uptime: process.uptime(),
      database: dbPath,
    });
    return true;
  }

  if (pathname === '/api/auth/status') {
    if (req.method !== 'GET') {
      sendJson(res, 405, { error: 'Method not allowed' });
      return true;
    }
    sendJson(res, 200, {
      initialized: isInitialized(),
      guestAccessEnabled: getSiteSettings().guestAccessEnabled,
      authenticated: getAuthenticatedUser(req) !== null,
    });
    return true;
  }

  if (pathname === '/api/auth/setup') {
    if (req.method !== 'POST') {
      sendJson(res, 405, { error: 'Method not allowed' });
      return true;
    }
    void (async () => {
      try {
        const body = await readJsonBody(req);
        if (isInitialized()) {
          throw new HttpError(409, '管理员账号已经初始化，请直接登录。');
        }
        const input = validateAccountPayload(body);
        const account = initializeAdminAccount(input.username, input.password);
        const session = startSession(account.username);
        sendJson(
          res,
          201,
          {
            initialized: true,
            authenticated: true,
            username: session.username,
            token: session.token,
            expiresAt: session.expiresAt,
          },
          { 'set-cookie': sessionCookie(session.token) },
        );
      } catch (error) {
        sendApiError(res, error);
      }
    })();
    return true;
  }

  if (pathname === '/api/auth/login') {
    if (req.method !== 'POST') {
      sendJson(res, 405, { error: 'Method not allowed' });
      return true;
    }
    void (async () => {
      try {
        const body = await readJsonBody(req);
        const username = asString(body.username);
        const password = typeof body.password === 'string' ? body.password : '';
        if (!username || !password) {
          throw new HttpError(400, '请输入用户名和密码');
        }
        if (!isInitialized()) {
          throw new HttpError(409, '系统尚未初始化管理员账号，请先完成初始化设置。');
        }
        if (!verifyCredentials(username, password)) {
          throw new HttpError(401, '用户名或密码错误');
        }
        const session = startSession(username);
        sendJson(
          res,
          200,
          {
            initialized: true,
            authenticated: true,
            username: session.username,
            token: session.token,
            expiresAt: session.expiresAt,
          },
          { 'set-cookie': sessionCookie(session.token) },
        );
      } catch (error) {
        sendApiError(res, error);
      }
    })();
    return true;
  }

  if (pathname === '/api/auth/credentials') {
    if (req.method !== 'PUT' && req.method !== 'PATCH') {
      sendJson(res, 405, { error: 'Method not allowed' });
      return true;
    }
    if (!requireAuth(req, res)) return true;
    void (async () => {
      try {
        const body = await readJsonBody(req);
        if (!isInitialized()) {
          throw new HttpError(409, '管理员账号尚未初始化。');
        }
        const username = asString(body.username);
        if (!username) throw new HttpError(400, '请输入用户名');
        if (username.length > 64) throw new HttpError(400, '用户名不能超过 64 个字符');
        const rawPassword = body.newPassword !== undefined ? body.newPassword : body.password;
        let newPassword: string | undefined;
        if (rawPassword !== undefined && rawPassword !== null && rawPassword !== '') {
          if (typeof rawPassword !== 'string') {
            throw new HttpError(400, '密码格式无效');
          }
          if (rawPassword.length < 4) throw new HttpError(400, '密码至少需要 4 位');
          if (rawPassword.length > 128) throw new HttpError(400, '密码不能超过 128 位');
          newPassword = rawPassword;
        }
        const updated = updateAdminCredentials({ username, newPassword });
        sendJson(res, 200, { username: updated.username });
      } catch (error) {
        sendApiError(res, error);
      }
    })();
    return true;
  }

  if (pathname === '/api/auth/logout') {
    if (req.method !== 'POST') {
      sendJson(res, 405, { error: 'Method not allowed' });
      return true;
    }
    const token = getRequestToken(req);
    if (token) endSession(token);
    sendJson(res, 200, { ok: true }, { 'set-cookie': clearSessionCookie() });
    return true;
  }

  if (pathname === '/api/auth/me') {
    if (req.method !== 'GET') {
      sendJson(res, 405, { error: 'Method not allowed' });
      return true;
    }
    const user = getAuthenticatedUser(req);
    if (!user) {
      sendJson(res, 401, {
        authenticated: false,
        initialized: isInitialized(),
        error: '未登录或会话已过期。',
      });
      return true;
    }
    sendJson(res, 200, { authenticated: true, username: user.username });
    return true;
  }

  if (pathname === '/api/media/info') {
    if (req.method !== 'GET') {
      sendJson(res, 405, { error: 'Method not allowed' });
      return true;
    }
    if (!requireMediaAccess(req, res)) return true;
    const id = requestUrl.searchParams.get('id');
    const target = requestUrl.searchParams.get('url');
    let input: string;
    if (id) {
      const uploadPath = resolveTranscodeUpload(id);
      if (!uploadPath) {
        sendJson(res, 404, { error: 'Transcode upload not found' });
        return true;
      }
      input = uploadPath;
    } else if (target) {
      let targetUrl: URL;
      try {
        targetUrl = new URL(target);
      } catch {
        sendJson(res, 400, { error: 'Invalid url' });
        return true;
      }
      if (!['http:', 'https:'].includes(targetUrl.protocol)) {
        sendJson(res, 400, { error: 'Only http(s) urls are supported' });
        return true;
      }
      input = targetUrl.toString();
    } else {
      sendJson(res, 400, { error: 'Missing url or id query parameter' });
      return true;
    }
    const userAgent = req.headers['user-agent'];
    void (async () => {
      try {
        const duration = await probeMediaDuration(
          input,
          typeof userAgent === 'string' ? userAgent : undefined,
        );
        sendJson(res, 200, { duration });
      } catch (error) {
        sendApiError(res, error);
      }
    })();
    return true;
  }

  if (pathname === '/api/media') {
    if (req.method === 'GET') {
      if (!requireMediaAccess(req, res)) return true;
      sendJson(res, 200, { items: listMedia() });
      return true;
    }
    if (req.method === 'POST') {
      if (!requireAuth(req, res)) return true;
      void (async () => {
        try {
          const body = await readJsonBody(req);
          const input = validateMediaPayload(body);
          sendJson(res, 201, createMedia(input));
        } catch (error) {
          sendApiError(res, error);
        }
      })();
      return true;
    }
    sendJson(res, 405, { error: 'Method not allowed' });
    return true;
  }

  const mediaMatch = /^\/api\/media\/(\d+)$/.exec(pathname);
  if (mediaMatch) {
    const id = Number(mediaMatch[1]);
    if (req.method === 'PUT' || req.method === 'PATCH') {
      if (!requireAuth(req, res)) return true;
      void (async () => {
        try {
          const existing = getMedia(id);
          if (!existing) throw new HttpError(404, 'Media not found');
          const body = await readJsonBody(req);
          const input = validateMediaPayload(body, existing);
          sendJson(res, 200, updateMedia(id, input));
        } catch (error) {
          sendApiError(res, error);
        }
      })();
      return true;
    }
    if (req.method === 'DELETE') {
      if (!requireAuth(req, res)) return true;
      if (!deleteMedia(id)) {
        sendJson(res, 404, { error: 'Media not found' });
      } else {
        sendJson(res, 200, { ok: true });
      }
      return true;
    }
    sendJson(res, 405, { error: 'Method not allowed' });
    return true;
  }

  if (pathname === '/api/history') {
    if (req.method === 'GET') {
      if (!requireAuth(req, res)) return true;
      const limit = Number(requestUrl.searchParams.get('limit') ?? 50);
      sendJson(res, 200, { items: listHistory(limit) });
      return true;
    }
    if (req.method === 'POST') {
      if (!requireMediaAccess(req, res)) return true;
      void (async () => {
        try {
          const body = await readJsonBody(req);
          const input = validateHistoryPayload(body);
          if (input.mediaId !== null && !getMedia(input.mediaId)) {
            input.mediaId = null;
          }
          sendJson(res, 201, addHistory(input));
        } catch (error) {
          sendApiError(res, error);
        }
      })();
      return true;
    }
    if (req.method === 'DELETE') {
      if (!requireAuth(req, res)) return true;
      sendJson(res, 200, { removed: clearHistory() });
      return true;
    }
    sendJson(res, 405, { error: 'Method not allowed' });
    return true;
  }

  if (pathname === '/api/stats') {
    if (req.method !== 'GET') {
      sendJson(res, 405, { error: 'Method not allowed' });
      return true;
    }
    if (!requireAuth(req, res)) return true;
    sendJson(res, 200, getStats());
    return true;
  }

  if (pathname === '/api/settings/public') {
    if (req.method !== 'GET') {
      sendJson(res, 405, { error: 'Method not allowed' });
      return true;
    }
    sendJson(res, 200, getSiteSettings());
    return true;
  }

  if (pathname === '/api/settings') {
    if (req.method === 'GET') {
      if (!requireAuth(req, res)) return true;
      sendJson(res, 200, getSiteSettings());
      return true;
    }
    if (req.method === 'PUT' || req.method === 'PATCH') {
      if (!requireAuth(req, res)) return true;
      void (async () => {
        try {
          const body = await readJsonBody(req);
          const current = getSiteSettings();
          const updates: Partial<typeof current> = {};
          if (body.loginGirlEnabled !== undefined) {
            if (typeof body.loginGirlEnabled !== 'boolean') {
              throw new HttpError(400, 'loginGirlEnabled must be a boolean');
            }
            updates.loginGirlEnabled = body.loginGirlEnabled;
          }
          if (body.guestAccessEnabled !== undefined) {
            if (typeof body.guestAccessEnabled !== 'boolean') {
              throw new HttpError(400, 'guestAccessEnabled must be a boolean');
            }
            updates.guestAccessEnabled = body.guestAccessEnabled;
          }
          if (Object.keys(updates).length === 0) {
            throw new HttpError(400, 'No settings provided');
          }
          const updated = updateSiteSettings({
            ...current,
            ...updates,
          });
          sendJson(res, 200, updated);
        } catch (error) {
          sendApiError(res, error);
        }
      })();
      return true;
    }
    sendJson(res, 405, { error: 'Method not allowed' });
    return true;
  }

  if (pathname === '/api/stream') {
    if (!requireMediaAccess(req, res)) return true;
    void handleStream(req, res, requestUrl);
    return true;
  }

  if (pathname === '/api/transcode/upload') {
    if (req.method !== 'POST') {
      sendJson(res, 405, { error: 'Method not allowed' });
      return true;
    }
    if (!requireMediaAccess(req, res)) return true;
    void (async () => {
      try {
        if (!(await isFfmpegAvailable())) {
          throw new HttpError(503, '服务器未安装 ffmpeg，无法启用兼容转码播放。');
        }
        const upload = await saveTranscodeUpload(req);
        sendJson(res, 201, upload);
      } catch (error) {
        sendApiError(res, error);
      }
    })();
    return true;
  }

  if (pathname === '/api/transcode') {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      sendJson(res, 405, { error: 'Method not allowed' });
      return true;
    }
    if (!requireMediaAccess(req, res)) return true;

    const id = requestUrl.searchParams.get('id');
    const target = requestUrl.searchParams.get('url');
    let input: string;
    if (id) {
      const uploadPath = resolveTranscodeUpload(id);
      if (!uploadPath) {
        sendJson(res, 404, { error: 'Transcode upload not found' });
        return true;
      }
      input = uploadPath;
    } else if (target) {
      let targetUrl: URL;
      try {
        targetUrl = new URL(target);
      } catch {
        sendJson(res, 400, { error: 'Invalid url' });
        return true;
      }
      if (!['http:', 'https:'].includes(targetUrl.protocol)) {
        sendJson(res, 400, { error: 'Only http(s) urls are supported' });
        return true;
      }
      input = targetUrl.toString();
    } else {
      sendJson(res, 400, { error: 'Missing url or id query parameter' });
      return true;
    }

    const startRaw = Number(requestUrl.searchParams.get('start') ?? 0);
    const start = Number.isFinite(startRaw) && startRaw > 0 ? Math.min(startRaw, 864000) : 0;
    const userAgent = req.headers['user-agent'];
    void streamTranscodedMedia(req, res, {
      input,
      start,
      userAgent: typeof userAgent === 'string' ? userAgent : undefined,
    });
    return true;
  }

  if (pathname.startsWith('/api/')) {
    sendJson(res, 404, { error: 'Unknown API route' });
    return true;
  }

  return false;
}

function sendApiError(res: ServerResponse, error: unknown) {
  if (res.headersSent) {
    res.end();
    return;
  }
  if (error instanceof HttpError) {
    sendJson(res, error.status, { error: error.message });
    return;
  }
  console.error('[api] unexpected error:', error);
  sendJson(res, 500, { error: 'Internal server error' });
}

async function handleStream(req: IncomingMessage, res: ServerResponse, requestUrl: URL) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }

  const target = requestUrl.searchParams.get('url');
  if (!target) {
    sendJson(res, 400, { error: 'Missing url query parameter' });
    return;
  }

  let targetUrl: URL;
  try {
    targetUrl = new URL(target);
  } catch {
    sendJson(res, 400, { error: 'Invalid url' });
    return;
  }

  if (!['http:', 'https:'].includes(targetUrl.protocol)) {
    sendJson(res, 400, { error: 'Only http(s) urls are supported' });
    return;
  }

  const headers: Record<string, string> = {};
  const range = req.headers.range;
  if (typeof range === 'string' && range.length > 0) {
    headers.range = range;
  }
  const userAgent = req.headers['user-agent'];
  if (typeof userAgent === 'string') {
    headers['user-agent'] = userAgent;
  }

  const controller = new AbortController();
  req.on('close', () => controller.abort());

  let upstream: Response;
  try {
    upstream = await fetch(targetUrl, {
      method: req.method === 'HEAD' ? 'HEAD' : 'GET',
      headers,
      redirect: 'follow',
      signal: controller.signal,
    });
  } catch {
    if (!res.headersSent) sendJson(res, 502, { error: 'Failed to fetch upstream media' });
    return;
  }

  const outHeaders: Record<string, string> = {};
  for (const name of STREAM_HEADERS) {
    const value = upstream.headers.get(name);
    if (value) outHeaders[name] = value;
  }
  if (!outHeaders['content-type']) {
    outHeaders['content-type'] = 'application/octet-stream';
  }
  if (!outHeaders['accept-ranges']) {
    outHeaders['accept-ranges'] = 'bytes';
  }

  res.writeHead(upstream.status, outHeaders);

  if (req.method === 'HEAD' || !upstream.body) {
    res.end();
    return;
  }

  const body = Readable.fromWeb(upstream.body as Parameters<typeof Readable.fromWeb>[0]);
  body.on('error', () => res.destroy());
  res.on('close', () => controller.abort());
  body.pipe(res);
}

function serveStatic(req: IncomingMessage, res: ServerResponse, requestUrl: URL) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }

  if (!existsSync(clientDir)) {
    sendJson(res, 503, {
      error: 'Client assets not built. Run `bun run build` first.',
    });
    return;
  }

  let pathname: string;
  try {
    pathname = decodeURIComponent(requestUrl.pathname);
  } catch {
    sendJson(res, 400, { error: 'Invalid path' });
    return;
  }

  const relative = normalize(pathname).replace(/^(\.\.(\/|\\|$))+/, '');
  let filePath = resolve(join(clientDir, relative));

  if (!filePath.startsWith(clientDir)) {
    sendJson(res, 403, { error: 'Forbidden' });
    return;
  }

  if (!existsSync(filePath) || statSync(filePath).isDirectory()) {
    // SPA fallback for routes without a file extension (e.g. /admin).
    if (!extname(pathname)) {
      filePath = join(clientDir, 'index.html');
    } else {
      sendJson(res, 404, { error: 'Not found' });
      return;
    }
  }

  if (!existsSync(filePath)) {
    sendJson(res, 404, { error: 'Not found' });
    return;
  }

  const stat = statSync(filePath);
  const headers: Record<string, string | number> = {
    'content-type': MIME_TYPES[extname(filePath).toLowerCase()] ?? 'application/octet-stream',
    'content-length': stat.size,
  };

  if (pathname.startsWith('/assets/')) {
    headers['cache-control'] = 'public, max-age=31536000, immutable';
  }

  res.writeHead(200, headers);
  if (req.method === 'HEAD') {
    res.end();
    return;
  }
  createReadStream(filePath).pipe(res);
}

const server = createServer((req, res) => {
  const requestUrl = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`);

  try {
    if (handleApi(req, res, requestUrl)) return;
    serveStatic(req, res, requestUrl);
  } catch (error) {
    sendApiError(res, error);
  }
});

server.listen(PORT, HOST, () => {
  printBanner({
    port: PORT,
    host: HOST,
    dbPath,
    clientReady: existsSync(join(clientDir, 'index.html')),
    adminUsername: getAdminUsername(),
  });
});

function shutdown() {
  server.close(() => {
    db.close();
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
