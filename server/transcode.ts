import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { createWriteStream, existsSync, mkdirSync, readdirSync, rmSync, statSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { pipeline } from 'node:stream/promises';

const ffmpegExecutable = process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg';

function resolveFfmpegPath(): string {
  const override = process.env.FFMPEG_PATH?.trim();
  if (override) return override;
  const entryDir = dirname(resolve(process.argv[1] || 'server.js'));
  const candidates = [
    join(entryDir, 'bin', ffmpegExecutable),
    join(entryDir, '..', 'node_modules', 'ffmpeg-static', ffmpegExecutable),
    join(process.cwd(), 'node_modules', 'ffmpeg-static', ffmpegExecutable),
  ];
  return candidates.find((candidate) => existsSync(candidate)) ?? ffmpegExecutable;
}

const FFMPEG_PATH = resolveFfmpegPath();
const UPLOAD_DIR = process.env.TRANSCODE_DIR || join(tmpdir(), 'multiwebmedia-transcode');
const UPLOAD_TTL_MS = 24 * 60 * 60 * 1000;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

let availabilityPromise: Promise<boolean> | null = null;
const durationCache = new Map<string, number>();
const DURATION_PATTERN = /Duration:\s*(\d+):(\d{2}):(\d{2}(?:\.\d+)?)/;

export function isFfmpegAvailable(): Promise<boolean> {
  if (!availabilityPromise) {
    availabilityPromise = new Promise((resolve) => {
      const child = spawn(FFMPEG_PATH, ['-version'], { stdio: 'ignore' });
      child.once('error', () => resolve(false));
      child.once('exit', (code) => resolve(code === 0));
    });
  }
  return availabilityPromise;
}

function ensureUploadDir(): void {
  mkdirSync(UPLOAD_DIR, { recursive: true });
}

function pruneUploads(): void {
  try {
    for (const name of readdirSync(UPLOAD_DIR)) {
      const filePath = join(UPLOAD_DIR, name);
      try {
        if (Date.now() - statSync(filePath).mtimeMs > UPLOAD_TTL_MS) {
          rmSync(filePath, { force: true });
        }
      } catch {
        // Ignore files removed concurrently.
      }
    }
  } catch {
    // Directory may not exist yet.
  }
}

export function resolveTranscodeUpload(id: string): string | null {
  if (!UUID_PATTERN.test(id)) return null;
  const filePath = join(UPLOAD_DIR, id);
  return existsSync(filePath) ? filePath : null;
}

export async function probeMediaDuration(
  input: string,
  userAgent?: string,
): Promise<number | null> {
  const cached = durationCache.get(input);
  if (cached !== undefined) return cached;
  if (!(await isFfmpegAvailable())) return null;

  return new Promise((resolve) => {
    const args = ['-hide_banner', '-nostdin'];
    if (userAgent && /^https?:/i.test(input)) {
      args.push('-user_agent', userAgent);
    }
    args.push('-i', input);

    const child = spawn(FFMPEG_PATH, args, { stdio: ['ignore', 'ignore', 'pipe'] });
    let stderr = '';
    let settled = false;
    const finish = (duration: number | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (duration !== null) durationCache.set(input, duration);
      resolve(duration);
    };
    const timer = setTimeout(() => {
      if (child.exitCode === null && !child.killed) child.kill('SIGKILL');
      finish(null);
    }, 15000);

    child.stderr?.on('data', (chunk: Buffer) => {
      if (stderr.length >= 64 * 1024) return;
      stderr += chunk.toString('utf8');
      const match = DURATION_PATTERN.exec(stderr);
      if (match) {
        const hours = Number(match[1]);
        const minutes = Number(match[2]);
        const seconds = Number(match[3]);
        const total = hours * 3600 + minutes * 60 + seconds;
        if (Number.isFinite(total) && total > 0) {
          if (child.exitCode === null && !child.killed) child.kill('SIGKILL');
          finish(total);
        }
      }
    });
    child.once('error', () => finish(null));
    child.once('close', () => {
      const match = DURATION_PATTERN.exec(stderr);
      if (match) {
        const hours = Number(match[1]);
        const minutes = Number(match[2]);
        const seconds = Number(match[3]);
        const total = hours * 3600 + minutes * 60 + seconds;
        finish(Number.isFinite(total) && total > 0 ? total : null);
      } else {
        finish(null);
      }
    });
  });
}

export async function saveTranscodeUpload(req: IncomingMessage): Promise<{ id: string; size: number }> {
  ensureUploadDir();
  pruneUploads();
  const id = randomUUID();
  const filePath = join(UPLOAD_DIR, id);
  try {
    await pipeline(req, createWriteStream(filePath));
    return { id, size: statSync(filePath).size };
  } catch (error) {
    rmSync(filePath, { force: true });
    throw error;
  }
}

function buildFfmpegArgs(
  input: string,
  options: { start: number; userAgent?: string },
): string[] {
  const args = ['-hide_banner', '-loglevel', 'error', '-nostdin'];
  if (options.start > 0) {
    args.push('-ss', options.start.toFixed(3));
  }
  if (options.userAgent && /^https?:/i.test(input)) {
    args.push('-user_agent', options.userAgent);
  }
  args.push(
    '-i',
    input,
    '-map',
    '0:v:0?',
    '-map',
    '0:a:0?',
    '-c:v',
    'libx264',
    '-preset',
    'veryfast',
    '-crf',
    '23',
    '-g',
    '48',
    '-vf',
    'scale=trunc(iw/2)*2:trunc(ih/2)*2',
    '-pix_fmt',
    'yuv420p',
    '-c:a',
    'aac',
    '-b:a',
    '128k',
    '-ac',
    '2',
    '-movflags',
    'frag_keyframe+empty_moov+default_base_moof',
    '-f',
    'mp4',
    '-flush_packets',
    '1',
    'pipe:1',
  );
  return args;
}

function sendError(res: ServerResponse, status: number, message: string): void {
  if (res.headersSent) {
    res.end();
    return;
  }
  const payload = JSON.stringify({ error: message });
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'content-length': Buffer.byteLength(payload),
  });
  res.end(payload);
}

export async function streamTranscodedMedia(
  req: IncomingMessage,
  res: ServerResponse,
  options: { input: string; start: number; userAgent?: string },
): Promise<void> {
  if (!(await isFfmpegAvailable())) {
    sendError(res, 503, '服务器未安装 ffmpeg，无法启用兼容转码播放。');
    return;
  }

  if (req.method === 'HEAD') {
    res.writeHead(200, {
      'content-type': 'video/mp4',
      'cache-control': 'no-store',
    });
    res.end();
    return;
  }

  const child = spawn(FFMPEG_PATH, buildFfmpegArgs(options.input, options), {
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  let headersSent = false;
  let stderr = '';
  let finished = false;

  const killChild = () => {
    if (!finished && !res.writableEnded && child.exitCode === null && !child.killed) {
      child.kill('SIGKILL');
    }
  };

  const onResponseClose = () => {
    killChild();
  };
  res.on('close', onResponseClose);

  child.stderr?.on('data', (chunk: Buffer) => {
    if (stderr.length < 4000) stderr += chunk.toString('utf8');
  });

  child.stdout?.on('data', (chunk: Buffer) => {
    if (res.destroyed || res.writableEnded) return;
    if (!headersSent) {
      headersSent = true;
      res.writeHead(200, {
        'content-type': 'video/mp4',
        'cache-control': 'no-store',
      });
    }
    if (!res.write(chunk)) {
      child.stdout?.pause();
    }
  });
  res.on('drain', () => child.stdout?.resume());

  child.once('error', (error) => {
    finished = true;
    res.off('close', onResponseClose);
    if (!headersSent) {
      sendError(res, 502, `无法启动 ffmpeg：${error.message}`);
    } else {
      res.destroy();
    }
  });

  child.once('close', (code) => {
    if (finished) return;
    finished = true;
    res.off('close', onResponseClose);
    if (!headersSent) {
      const detail = stderr.trim().split('\n').filter(Boolean).pop();
      sendError(
        res,
        502,
        detail ? `无法转码该媒体：${detail}` : '无法转码该媒体，文件格式可能不受支持。',
      );
      return;
    }
    if (code !== 0 && !res.writableEnded) {
      res.destroy();
      return;
    }
    res.end();
  });
}
