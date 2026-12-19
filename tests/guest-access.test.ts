import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { startTestServer, type TestServer } from './helpers';

const jsonHeaders = { 'content-type': 'application/json' };

let server: TestServer;
let token = '';

async function setGuestAccess(enabled: boolean): Promise<void> {
  const response = await fetch(`${server.baseUrl}/api/settings`, {
    method: 'PUT',
    headers: { ...jsonHeaders, authorization: `Bearer ${token}` },
    body: JSON.stringify({ guestAccessEnabled: enabled }),
  });
  expect(response.status).toBe(200);
  const data = (await response.json()) as { guestAccessEnabled: boolean };
  expect(data.guestAccessEnabled).toBe(enabled);
}

beforeAll(async () => {
  server = await startTestServer();
  const setup = await fetch(`${server.baseUrl}/api/auth/setup`, {
    method: 'POST',
    headers: jsonHeaders,
    body: JSON.stringify({ username: 'admin', password: 'password' }),
  });
  expect(setup.status).toBe(201);
  token = ((await setup.json()) as { token: string }).token;
});

afterAll(async () => {
  await server.stop();
});

describe('guest access toggle', () => {
  test('defaults to enabled and exposes the flag in public settings and auth status', async () => {
    const settings = await fetch(`${server.baseUrl}/api/settings/public`);
    expect(settings.status).toBe(200);
    const settingsData = (await settings.json()) as { guestAccessEnabled: boolean };
    expect(settingsData.guestAccessEnabled).toBe(true);

    const status = await fetch(`${server.baseUrl}/api/auth/status`);
    expect(status.status).toBe(200);
    const statusData = (await status.json()) as {
      initialized: boolean;
      guestAccessEnabled: boolean;
      authenticated: boolean;
    };
    expect(statusData.initialized).toBe(true);
    expect(statusData.guestAccessEnabled).toBe(true);
    expect(statusData.authenticated).toBe(false);
  });

  test('blocks public media, history, stream, transcode and media info when disabled', async () => {
    await setGuestAccess(false);

    const publicSettings = await fetch(`${server.baseUrl}/api/settings/public`);
    expect(publicSettings.status).toBe(200);
    expect(((await publicSettings.json()) as { guestAccessEnabled: boolean }).guestAccessEnabled).toBe(
      false,
    );

    const statusGuest = await fetch(`${server.baseUrl}/api/auth/status`);
    const guestData = (await statusGuest.json()) as {
      guestAccessEnabled: boolean;
      authenticated: boolean;
    };
    expect(guestData.guestAccessEnabled).toBe(false);
    expect(guestData.authenticated).toBe(false);

    const statusAuthed = await fetch(`${server.baseUrl}/api/auth/status`, {
      headers: { authorization: `Bearer ${token}` },
    });
    expect(((await statusAuthed.json()) as { authenticated: boolean }).authenticated).toBe(true);

    const mediaList = await fetch(`${server.baseUrl}/api/media`);
    expect(mediaList.status).toBe(401);

    const history = await fetch(`${server.baseUrl}/api/history`, {
      method: 'POST',
      headers: jsonHeaders,
      body: JSON.stringify({
        title: 'Guest attempt',
        url: 'https://example.com/a.mp4',
        kind: 'video',
        source: 'remote',
      }),
    });
    expect(history.status).toBe(401);

    const stream = await fetch(
      `${server.baseUrl}/api/stream?url=${encodeURIComponent('http://127.0.0.1:1/a.mp4')}`,
    );
    expect(stream.status).toBe(401);

    const mediaInfo = await fetch(
      `${server.baseUrl}/api/media/info?url=${encodeURIComponent('http://127.0.0.1:1/a.mp4')}`,
    );
    expect(mediaInfo.status).toBe(401);

    const transcode = await fetch(
      `${server.baseUrl}/api/transcode?url=${encodeURIComponent('http://127.0.0.1:1/a.mp4')}`,
    );
    expect(transcode.status).toBe(401);

    const upload = await fetch(`${server.baseUrl}/api/transcode/upload`, {
      method: 'POST',
      body: Buffer.from('not media'),
    });
    expect(upload.status).toBe(401);

    const authedMedia = await fetch(`${server.baseUrl}/api/media`, {
      headers: { authorization: `Bearer ${token}` },
    });
    expect(authedMedia.status).toBe(200);
  });

  test('only authenticated users can change the guest access setting', async () => {
    const unauth = await fetch(`${server.baseUrl}/api/settings`, {
      method: 'PUT',
      headers: jsonHeaders,
      body: JSON.stringify({ guestAccessEnabled: true }),
    });
    expect(unauth.status).toBe(401);

    await setGuestAccess(true);
    const publicMedia = await fetch(`${server.baseUrl}/api/media`);
    expect(publicMedia.status).toBe(200);
  });

  test('rejects invalid setting payloads', async () => {
    const empty = await fetch(`${server.baseUrl}/api/settings`, {
      method: 'PUT',
      headers: { ...jsonHeaders, authorization: `Bearer ${token}` },
      body: JSON.stringify({}),
    });
    expect(empty.status).toBe(400);

    const invalid = await fetch(`${server.baseUrl}/api/settings`, {
      method: 'PUT',
      headers: { ...jsonHeaders, authorization: `Bearer ${token}` },
      body: JSON.stringify({ guestAccessEnabled: 'yes' }),
    });
    expect(invalid.status).toBe(400);
  });
});
