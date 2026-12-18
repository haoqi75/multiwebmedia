import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import {
  createMediaSamples,
  probeFfmpeg,
  runFfmpeg,
  serveFile,
  startTestServer,
  type TestServer,
} from './helpers';

let server: TestServer;
let sampleDir: string;
let samples: ReturnType<typeof createMediaSamples>;

beforeAll(async () => {
  sampleDir = mkdtempSync(path.join(tmpdir(), 'mwm-test-media-'));
  samples = createMediaSamples(sampleDir);
  server = await startTestServer();
});

afterAll(async () => {
  await server.stop();
  rmSync(sampleDir, { recursive: true, force: true });
});

async function uploadFile(filePath: string): Promise<{ id: string; size: number }> {
  const body = readFileSync(filePath);
  const response = await fetch(`${server.baseUrl}/api/transcode/upload`, {
    method: 'POST',
    headers: { 'content-type': 'application/octet-stream' },
    body,
  });
  expect(response.status).toBe(201);
  return (await response.json()) as { id: string; size: number };
}

function assertValidMp4(buffer: Buffer, expectedWidth?: number): void {
  expect(buffer.length).toBeGreaterThan(100);
  expect(buffer.subarray(4, 8).toString('ascii')).toBe('ftyp');
  const outputPath = path.join(sampleDir, `out-${Date.now()}-${Math.random().toString(16).slice(2)}.mp4`);
  writeFileSync(outputPath, buffer);
  try {
    runFfmpeg(['-hide_banner', '-loglevel', 'error', '-i', outputPath, '-f', 'null', '-']);
    const info = probeFfmpeg(outputPath);
    expect(info).toContain('Video: h264');
    expect(info).toContain('Audio: aac');
    expect(info).toContain('yuv420p');
    if (expectedWidth !== undefined) {
      expect(info).toContain(`${expectedWidth}x`);
    }
  } finally {
    rmSync(outputPath, { force: true });
  }
}

describe('transcode upload and playback', () => {
  test('uploads local media and returns an id and size', async () => {
    const upload = await uploadFile(samples.avi);
    expect(upload.id).toMatch(/^[0-9a-f-]{36}$/i);
    expect(upload.size).toBe(readFileSync(samples.avi).length);
  });

  test('transcodes AVI with odd dimensions into H.264/AAC MP4', async () => {
    const upload = await uploadFile(samples.avi);
    const response = await fetch(`${server.baseUrl}/api/transcode?id=${upload.id}`);
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('video/mp4');
    const buffer = Buffer.from(await response.arrayBuffer());
    assertValidMp4(buffer, 160);
  });

  test('transcodes 10-bit HEVC MKV into browser-compatible MP4', async () => {
    const upload = await uploadFile(samples.hevc);
    const response = await fetch(`${server.baseUrl}/api/transcode?id=${upload.id}`);
    expect(response.status).toBe(200);
    const buffer = Buffer.from(await response.arrayBuffer());
    assertValidMp4(buffer, 160);
  });

  test('transcodes audio-only FLAC into AAC MP4', async () => {
    const upload = await uploadFile(samples.flac);
    const response = await fetch(`${server.baseUrl}/api/transcode?id=${upload.id}`);
    expect(response.status).toBe(200);
    const buffer = Buffer.from(await response.arrayBuffer());
    expect(buffer.subarray(4, 8).toString('ascii')).toBe('ftyp');
    const outputPath = path.join(sampleDir, 'audio-out.mp4');
    writeFileSync(outputPath, buffer);
    try {
      runFfmpeg(['-hide_banner', '-loglevel', 'error', '-i', outputPath, '-f', 'null', '-']);
      const info = probeFfmpeg(outputPath);
      expect(info).toContain('Audio: aac');
    } finally {
      rmSync(outputPath, { force: true });
    }
  });

  test('supports start offset for seeking transcoded streams', async () => {
    const upload = await uploadFile(samples.avi);
    const full = await fetch(`${server.baseUrl}/api/transcode?id=${upload.id}`);
    const fullBuffer = Buffer.from(await full.arrayBuffer());
    const partial = await fetch(`${server.baseUrl}/api/transcode?id=${upload.id}&start=0.4`);
    expect(partial.status).toBe(200);
    const partialBuffer = Buffer.from(await partial.arrayBuffer());
    expect(partialBuffer.length).toBeGreaterThan(100);
    expect(partialBuffer.length).toBeLessThan(fullBuffer.length);
  });

  test('transcodes remote URLs through the api', async () => {
    const fileServer = await serveFile(samples.avi, 'video/x-msvideo');
    try {
      const response = await fetch(
        `${server.baseUrl}/api/transcode?url=${encodeURIComponent(fileServer.url)}`,
      );
      expect(response.status).toBe(200);
      const buffer = Buffer.from(await response.arrayBuffer());
      assertValidMp4(buffer, 160);
    } finally {
      await fileServer.close();
    }
  });

  test('validates transcode requests and missing uploads', async () => {
    const missing = await fetch(`${server.baseUrl}/api/transcode`);
    expect(missing.status).toBe(400);

    const badUrl = await fetch(
      `${server.baseUrl}/api/transcode?url=${encodeURIComponent('file:///etc/passwd')}`,
    );
    expect(badUrl.status).toBe(400);

    const unknownUpload = await fetch(
      `${server.baseUrl}/api/transcode?id=00000000-0000-4000-8000-000000000000`,
    );
    expect(unknownUpload.status).toBe(404);

    const wrongMethod = await fetch(`${server.baseUrl}/api/transcode/upload`);
    expect(wrongMethod.status).toBe(405);
  });
});

describe('media duration probing for streaming progress bars', () => {
  test('returns duration for uploaded local files', async () => {
    const upload = await uploadFile(samples.avi);
    const response = await fetch(`${server.baseUrl}/api/media/info?id=${upload.id}`);
    expect(response.status).toBe(200);
    const data = (await response.json()) as { duration: number | null };
    expect(data.duration).not.toBeNull();
    expect(data.duration!).toBeGreaterThan(0.5);
    expect(data.duration!).toBeLessThan(1.2);
  });

  test('returns duration for remote urls', async () => {
    const fileServer = await serveFile(samples.flac, 'audio/flac');
    try {
      const response = await fetch(
        `${server.baseUrl}/api/media/info?url=${encodeURIComponent(fileServer.url)}`,
      );
      expect(response.status).toBe(200);
      const data = (await response.json()) as { duration: number | null };
      expect(data.duration).not.toBeNull();
      expect(data.duration!).toBeGreaterThan(0.5);
      expect(data.duration!).toBeLessThan(1.2);
    } finally {
      await fileServer.close();
    }
  });

  test('validates media info parameters', async () => {
    const missing = await fetch(`${server.baseUrl}/api/media/info`);
    expect(missing.status).toBe(400);

    const invalid = await fetch(`${server.baseUrl}/api/media/info?url=not-a-url`);
    expect(invalid.status).toBe(400);

    const unsupported = await fetch(
      `${server.baseUrl}/api/media/info?url=${encodeURIComponent('ftp://example.com/a.mp4')}`,
    );
    expect(unsupported.status).toBe(400);

    const notFound = await fetch(
      `${server.baseUrl}/api/media/info?id=00000000-0000-4000-8000-000000000000`,
    );
    expect(notFound.status).toBe(404);
  });
});

describe('missing ffmpeg handling', () => {
  test('returns clear 503 errors when ffmpeg cannot be started', async () => {
    const broken = await startTestServer({ FFMPEG_PATH: '/nonexistent/ffmpeg-binary' });
    try {
      const upload = await fetch(`${broken.baseUrl}/api/transcode/upload`, {
        method: 'POST',
        body: Buffer.from('not a video'),
      });
      expect(upload.status).toBe(503);
      const uploadData = (await upload.json()) as { error: string };
      expect(uploadData.error).toContain('ffmpeg');

      const transcode = await fetch(
        `${broken.baseUrl}/api/transcode?url=${encodeURIComponent('http://127.0.0.1:1/a.mp4')}`,
      );
      expect(transcode.status).toBe(503);
      const transcodeData = (await transcode.json()) as { error: string };
      expect(transcodeData.error).toContain('ffmpeg');

      const info = await fetch(
        `${broken.baseUrl}/api/media/info?url=${encodeURIComponent('http://127.0.0.1:1/a.mp4')}`,
      );
      expect(info.status).toBe(200);
      expect(((await info.json()) as { duration: number | null }).duration).toBeNull();
    } finally {
      await broken.stop();
    }
  });
});
