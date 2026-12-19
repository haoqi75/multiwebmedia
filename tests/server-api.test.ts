import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { startTestServer, type TestServer } from './helpers';

let server: TestServer;
const USERNAME = 'tester';
const PASSWORD = 'secret-pass';

async function login(): Promise<{ token: string; cookie: string }> {
  const response = await fetch(`${server.baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ username: USERNAME, password: PASSWORD }),
  });
  expect(response.status).toBe(200);
  const data = (await response.json()) as { token: string };
  const cookieHeader = response.headers.get('set-cookie') ?? '';
  return { token: data.token, cookie: cookieHeader.split(';')[0] ?? '' };
}

beforeAll(async () => {
  server = await startTestServer();
  const setup = await fetch(`${server.baseUrl}/api/auth/setup`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ username: USERNAME, password: PASSWORD }),
  });
  if (setup.status !== 201) {
    throw new Error(`Failed to initialize test admin: ${setup.status} ${await setup.text()}`);
  }
});

afterAll(async () => {
  await server.stop();
});

describe('server health and auth', () => {
  test('health endpoint reports ready and database path', async () => {
    const response = await fetch(`${server.baseUrl}/api/health`);
    expect(response.status).toBe(200);
    const data = (await response.json()) as { status: string; database: string };
    expect(data.status).toBe('ok');
    expect(data.database.startsWith(server.dataDir)).toBe(true);
  });

  test('login rejects bad credentials and accepts configured credentials', async () => {
    const bad = await fetch(`${server.baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ username: USERNAME, password: 'wrong' }),
    });
    expect(bad.status).toBe(401);

    const good = await fetch(`${server.baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ username: USERNAME, password: PASSWORD }),
    });
    expect(good.status).toBe(200);
    const data = (await good.json()) as { authenticated: boolean; username: string; token: string };
    expect(data.authenticated).toBe(true);
    expect(data.username).toBe(USERNAME);
    expect(data.token.length).toBeGreaterThan(20);
    expect(good.headers.get('set-cookie')).toContain('mwm_session=');
  });

  test('me, bearer auth, cookie auth and logout', async () => {
    const unauth = await fetch(`${server.baseUrl}/api/auth/me`);
    expect(unauth.status).toBe(401);

    const { token, cookie } = await login();
    const viaBearer = await fetch(`${server.baseUrl}/api/auth/me`, {
      headers: { authorization: `Bearer ${token}` },
    });
    expect(viaBearer.status).toBe(200);
    expect(((await viaBearer.json()) as { username: string }).username).toBe(USERNAME);

    const viaCookie = await fetch(`${server.baseUrl}/api/auth/me`, {
      headers: { cookie },
    });
    expect(viaCookie.status).toBe(200);

    const logout = await fetch(`${server.baseUrl}/api/auth/logout`, {
      method: 'POST',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(logout.status).toBe(200);
    const afterLogout = await fetch(`${server.baseUrl}/api/auth/me`, {
      headers: { authorization: `Bearer ${token}` },
    });
    expect(afterLogout.status).toBe(401);
  });
});

describe('server media CRUD, history, stats and settings', () => {
  test('media library requires auth for writes and supports full CRUD', async () => {
    const unauthCreate = await fetch(`${server.baseUrl}/api/media`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ title: 'x', url: 'https://example.com/a.mp4', kind: 'video' }),
    });
    expect(unauthCreate.status).toBe(401);

    const { token } = await login();
    const headers = {
      authorization: `Bearer ${token}`,
      'content-type': 'application/json',
    };

    const create = await fetch(`${server.baseUrl}/api/media`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ title: 'Demo Video', url: 'https://example.com/demo.mp4', kind: 'video' }),
    });
    expect(create.status).toBe(201);
    const created = (await create.json()) as { id: number; title: string };
    expect(created.title).toBe('Demo Video');

    const list = await fetch(`${server.baseUrl}/api/media`);
    expect(list.status).toBe(200);
    const listData = (await list.json()) as { items: Array<{ id: number; title: string }> };
    expect(listData.items.some((item) => item.id === created.id)).toBe(true);

    const update = await fetch(`${server.baseUrl}/api/media/${created.id}`, {
      method: 'PUT',
      headers,
      body: JSON.stringify({ title: 'Updated Video', url: 'https://example.com/updated.mp4', kind: 'video' }),
    });
    expect(update.status).toBe(200);
    expect(((await update.json()) as { title: string }).title).toBe('Updated Video');

    const invalid = await fetch(`${server.baseUrl}/api/media`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ title: 'Bad', url: 'file:///etc/passwd', kind: 'video' }),
    });
    expect(invalid.status).toBe(400);

    const remove = await fetch(`${server.baseUrl}/api/media/${created.id}`, {
      method: 'DELETE',
      headers,
    });
    expect(remove.status).toBe(200);
    const removeAgain = await fetch(`${server.baseUrl}/api/media/${created.id}`, {
      method: 'DELETE',
      headers,
    });
    expect(removeAgain.status).toBe(404);
  });

  test('history records public plays and clears with auth', async () => {
    const record = await fetch(`${server.baseUrl}/api/history`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        title: 'Played Clip',
        url: 'https://example.com/clip.mp4',
        kind: 'video',
        source: 'remote',
      }),
    });
    expect(record.status).toBe(201);
    expect(((await record.json()) as { title: string }).title).toBe('Played Clip');

    const unauthList = await fetch(`${server.baseUrl}/api/history`);
    expect(unauthList.status).toBe(401);

    const { token } = await login();
    const headers = { authorization: `Bearer ${token}` };
    const list = await fetch(`${server.baseUrl}/api/history?limit=10`, { headers });
    expect(list.status).toBe(200);
    const items = (await list.json()) as { items: Array<{ title: string }> };
    expect(items.items.some((item) => item.title === 'Played Clip')).toBe(true);

    const clear = await fetch(`${server.baseUrl}/api/history`, { method: 'DELETE', headers });
    expect(clear.status).toBe(200);
    expect(((await clear.json()) as { removed: number }).removed).toBeGreaterThanOrEqual(1);
  });

  test('stats requires auth and reports counts', async () => {
    const unauth = await fetch(`${server.baseUrl}/api/stats`);
    expect(unauth.status).toBe(401);

    const { token } = await login();
    const response = await fetch(`${server.baseUrl}/api/stats`, {
      headers: { authorization: `Bearer ${token}` },
    });
    expect(response.status).toBe(200);
    const stats = (await response.json()) as {
      mediaTotal: number;
      videoCount: number;
      audioCount: number;
      historyCount: number;
    };
    expect(typeof stats.mediaTotal).toBe('number');
    expect(typeof stats.videoCount).toBe('number');
    expect(typeof stats.audioCount).toBe('number');
    expect(typeof stats.historyCount).toBe('number');
  });

  test('login hero setting can be toggled through authenticated settings API', async () => {
    const publicBefore = await fetch(`${server.baseUrl}/api/settings/public`);
    expect(publicBefore.status).toBe(200);
    expect(((await publicBefore.json()) as { loginGirlEnabled: boolean }).loginGirlEnabled).toBe(true);

    const unauth = await fetch(`${server.baseUrl}/api/settings`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ loginGirlEnabled: false }),
    });
    expect(unauth.status).toBe(401);

    const { token } = await login();
    const headers = { authorization: `Bearer ${token}`, 'content-type': 'application/json' };
    const update = await fetch(`${server.baseUrl}/api/settings`, {
      method: 'PUT',
      headers,
      body: JSON.stringify({ loginGirlEnabled: false }),
    });
    expect(update.status).toBe(200);
    expect(((await update.json()) as { loginGirlEnabled: boolean }).loginGirlEnabled).toBe(false);

    const publicAfter = await fetch(`${server.baseUrl}/api/settings/public`);
    expect(((await publicAfter.json()) as { loginGirlEnabled: boolean }).loginGirlEnabled).toBe(false);

    const restore = await fetch(`${server.baseUrl}/api/settings`, {
      method: 'PUT',
      headers,
      body: JSON.stringify({ loginGirlEnabled: true }),
    });
    expect(restore.status).toBe(200);
  });

  test('unknown API routes return JSON 404', async () => {
    const response = await fetch(`${server.baseUrl}/api/does-not-exist`);
    expect(response.status).toBe(404);
    expect(((await response.json()) as { error: string }).error).toContain('Unknown API route');
  });
});
