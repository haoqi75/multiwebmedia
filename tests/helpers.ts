import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { createServer as createHttpServer, type Server as HttpServer } from 'node:http';
import net from 'node:net';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ffmpegStatic from 'ffmpeg-static';

export const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export function getFfmpegPath(): string {
  const candidate = process.env.FFMPEG_PATH || ffmpegStatic;
  if (!candidate) throw new Error('ffmpeg-static binary is not available');
  return candidate;
}

export function runFfmpeg(args: string[]): string {
  const result = spawnSync(getFfmpegPath(), args, { encoding: 'utf8' });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    throw new Error(`ffmpeg exited with ${result.status}: ${result.stderr}`);
  }
  return result.stderr;
}

export function probeFfmpeg(filePath: string): string {
  const result = spawnSync(getFfmpegPath(), ['-hide_banner', '-i', filePath], { encoding: 'utf8' });
  return result.stderr;
}

export async function getFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      const port = typeof address === 'object' && address ? address.port : 0;
      server.close(() => resolve(port));
    });
  });
}

export interface TestServer {
  baseUrl: string;
  dataDir: string;
  child: ChildProcess;
  logs: () => string;
  stop: () => Promise<void>;
}

export async function startTestServer(
  env: Record<string, string> = {},
  options: { dataDir?: string } = {},
): Promise<TestServer> {
  const ownsDataDir = !options.dataDir;
  const dataDir = options.dataDir ?? mkdtempSync(path.join(tmpdir(), 'mwm-test-data-'));
  const port = await getFreePort();
  let logs = '';
  const child = spawn(process.execPath, [path.join(ROOT_DIR, 'server', 'index.ts')], {
    cwd: ROOT_DIR,
    env: {
      ...process.env,
      PORT: String(port),
      HOST: '127.0.0.1',
      DATA_DIR: dataDir,
      NODE_ENV: 'test',
      ...env,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  child.stdout?.on('data', (chunk) => {
    logs += chunk.toString();
  });
  child.stderr?.on('data', (chunk) => {
    logs += chunk.toString();
  });

  const baseUrl = `http://127.0.0.1:${port}`;
  const deadline = Date.now() + 10000;
  let ready = false;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) break;
    try {
      const response = await fetch(`${baseUrl}/api/health`);
      if (response.ok) {
        ready = true;
        break;
      }
    } catch {
      // Server is still starting.
    }
    await new Promise((resolve) => setTimeout(resolve, 30));
  }

  if (!ready) {
    child.kill('SIGKILL');
    if (ownsDataDir) rmSync(dataDir, { recursive: true, force: true });
    throw new Error(`Test server failed to start:\n${logs}`);
  }

  return {
    baseUrl,
    dataDir,
    child,
    logs: () => logs,
    async stop() {
      if (child.exitCode === null) {
        child.kill('SIGTERM');
        await Promise.race([
          new Promise<void>((resolve) => child.once('exit', () => resolve())),
          new Promise<void>((resolve) =>
            setTimeout(() => {
              if (child.exitCode === null) child.kill('SIGKILL');
              resolve();
            }, 2000),
          ),
        ]);
      }
      if (ownsDataDir) rmSync(dataDir, { recursive: true, force: true });
    },
  };
}

export interface StaticFileServer {
  url: string;
  close: () => Promise<void>;
}

export async function serveFile(filePath: string, contentType: string): Promise<StaticFileServer> {
  const server = createHttpServer((req, res) => {
    const data = readFileSync(filePath);
    res.writeHead(200, {
      'content-type': contentType,
      'content-length': data.length,
      'accept-ranges': 'bytes',
    });
    if (req.method === 'HEAD') {
      res.end();
    } else {
      res.end(data);
    }
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const address = server.address();
  const port = typeof address === 'object' && address ? address.port : 0;
  return {
    url: `http://127.0.0.1:${port}/media`,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}

export async function startHttpServer(
  handler: Parameters<typeof createHttpServer>[1],
): Promise<{ server: HttpServer; url: string; close: () => Promise<void> }> {
  const server = createHttpServer(handler);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const address = server.address();
  const port = typeof address === 'object' && address ? address.port : 0;
  return {
    server,
    url: `http://127.0.0.1:${port}`,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}

export function createMediaSamples(dir: string): {
  avi: string;
  flac: string;
  hevc: string;
} {
  const avi = path.join(dir, 'sample.avi');
  const flac = path.join(dir, 'tone.flac');
  const hevc = path.join(dir, 'hevc.mkv');

  runFfmpeg([
    '-y',
    '-hide_banner',
    '-loglevel',
    'error',
    '-f',
    'lavfi',
    '-i',
    'testsrc=size=161x121:rate=10',
    '-f',
    'lavfi',
    '-i',
    'sine=frequency=440:sample_rate=44100',
    '-t',
    '0.8',
    '-c:v',
    'mpeg4',
    '-c:a',
    'mp3',
    avi,
  ]);

  runFfmpeg([
    '-y',
    '-hide_banner',
    '-loglevel',
    'error',
    '-f',
    'lavfi',
    '-i',
    'sine=frequency=880:sample_rate=44100',
    '-t',
    '0.8',
    '-c:a',
    'flac',
    flac,
  ]);

  runFfmpeg([
    '-y',
    '-hide_banner',
    '-loglevel',
    'error',
    '-f',
    'lavfi',
    '-i',
    'testsrc=size=160x120:rate=10',
    '-f',
    'lavfi',
    '-i',
    'sine=frequency=330:sample_rate=48000',
    '-t',
    '0.5',
    '-preset',
    'ultrafast',
    '-c:v',
    'libx265',
    '-pix_fmt',
    'yuv420p10le',
    '-c:a',
    'aac',
    hevc,
  ]);

  return { avi, flac, hevc };
}

export function writeTempFile(dir: string, name: string, content: Buffer | string): string {
  const filePath = path.join(dir, name);
  writeFileSync(filePath, content);
  return filePath;
}
