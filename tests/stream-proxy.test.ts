import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { startHttpServer, startTestServer, type TestServer } from './helpers';

const payload = Buffer.from('0123456789abcdef');

let server: TestServer;
let upstream: Awaited<ReturnType<typeof startHttpServer>>;

beforeAll(async () => {
  upstream = await startHttpServer((req, res) => {
    if (req.url !== '/media.bin') {
      res.writeHead(404);
      res.end();
      return;
    }
    const range = req.headers.range;
    if (typeof range === 'string') {
      const match = /^bytes=(\d+)-(\d*)$/.exec(range);
      if (!match) {
        res.writeHead(416, { 'content-range': `bytes */${payload.length}` });
        res.end();
        return;
      }
      const start = Number(match[1]);
      const end = match[2] ? Math.min(Number(match[2]), payload.length - 1) : payload.length - 1;
      if (start > end || start >= payload.length) {
        res.writeHead(416, { 'content-range': `bytes */${payload.length}` });
        res.end();
        return;
      }
      const slice = payload.subarray(start, end + 1);
      res.writeHead(206, {
        'content-type': 'application/octet-stream',
        'content-length': slice.length,
        'content-range': `bytes ${start}-${end}/${payload.length}`,
        'accept-ranges': 'bytes',
      });
      res.end(req.method === 'HEAD' ? undefined : slice);
      return;
    }
    res.writeHead(200, {
      'content-type': 'application/octet-stream',
      'content-length': payload.length,
      'accept-ranges': 'bytes',
    });
    res.end(req.method === 'HEAD' ? undefined : payload);
  });
  server = await startTestServer();
});

afterAll(async () => {
  await server.stop();
  await upstream.close();
});

describe('stream proxy endpoint', () => {
  test('forwards full media body and headers', async () => {
    const target = `${upstream.url}/media.bin`;
    const response = await fetch(`${server.baseUrl}/api/stream?url=${encodeURIComponent(target)}`);
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('application/octet-stream');
    expect(response.headers.get('accept-ranges')).toBe('bytes');
    const body = Buffer.from(await response.arrayBuffer());
    expect(body.equals(payload)).toBe(true);
  });

  test('forwards Range requests and returns partial content', async () => {
    const target = `${upstream.url}/media.bin`;
    const response = await fetch(`${server.baseUrl}/api/stream?url=${encodeURIComponent(target)}`, {
      headers: { range: 'bytes=4-9' },
    });
    expect(response.status).toBe(206);
    expect(response.headers.get('content-range')).toBe('bytes 4-9/16');
    expect(await response.text()).toBe('456789');
  });

  test('forwards HEAD requests without a body', async () => {
    const target = `${upstream.url}/media.bin`;
    const response = await fetch(`${server.baseUrl}/api/stream?url=${encodeURIComponent(target)}`, {
      method: 'HEAD',
    });
    expect(response.status).toBe(200);
    expect(response.headers.get('content-length')).toBe(String(payload.length));
    expect((await response.arrayBuffer()).byteLength).toBe(0);
  });

  test('validates missing, malformed and non-http URLs', async () => {
    const missing = await fetch(`${server.baseUrl}/api/stream`);
    expect(missing.status).toBe(400);

    const malformed = await fetch(`${server.baseUrl}/api/stream?url=not-a-url`);
    expect(malformed.status).toBe(400);

    const fileUrl = await fetch(
      `${server.baseUrl}/api/stream?url=${encodeURIComponent('file:///etc/passwd')}`,
    );
    expect(fileUrl.status).toBe(400);
  });

  test('rejects unsupported methods', async () => {
    const response = await fetch(`${server.baseUrl}/api/stream?url=${encodeURIComponent(`${upstream.url}/media.bin`)}`, {
      method: 'POST',
    });
    expect(response.status).toBe(405);
  });
});
