import { describe, expect, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { startTestServer, type TestServer } from './helpers';

const jsonHeaders = { 'content-type': 'application/json' };

describe('admin account initialization in SQLite', () => {
  test('starts uninitialized, accepts env-independent setup, and persists across restarts', async () => {
    const sharedDataDir = mkdtempSync(path.join(tmpdir(), 'mwm-test-auth-'));
    let server: TestServer | undefined;
    try {
      server = await startTestServer(
        { ADMIN_USERNAME: 'env-user', ADMIN_PASSWORD: 'env-password' },
        { dataDir: sharedDataDir },
      );

      const status = await fetch(`${server.baseUrl}/api/auth/status`);
      expect(status.status).toBe(200);
      expect(((await status.json()) as { initialized: boolean }).initialized).toBe(false);

      const loginBeforeSetup = await fetch(`${server.baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: jsonHeaders,
        body: JSON.stringify({ username: 'env-user', password: 'env-password' }),
      });
      expect(loginBeforeSetup.status).toBe(409);

      const invalid = await fetch(`${server.baseUrl}/api/auth/setup`, {
        method: 'POST',
        headers: jsonHeaders,
        body: JSON.stringify({ username: 'admin', password: '123' }),
      });
      expect(invalid.status).toBe(400);

      const setup = await fetch(`${server.baseUrl}/api/auth/setup`, {
        method: 'POST',
        headers: jsonHeaders,
        body: JSON.stringify({ username: 'root-admin', password: 'db-password' }),
      });
      expect(setup.status).toBe(201);
      const setupData = (await setup.json()) as {
        initialized: boolean;
        authenticated: boolean;
        username: string;
        token: string;
      };
      expect(setupData.initialized).toBe(true);
      expect(setupData.authenticated).toBe(true);
      expect(setupData.username).toBe('root-admin');
      expect(setup.headers.get('set-cookie')).toContain('mwm_session=');

      const statusAfter = await fetch(`${server.baseUrl}/api/auth/status`);
      expect(((await statusAfter.json()) as { initialized: boolean }).initialized).toBe(true);

      const secondSetup = await fetch(`${server.baseUrl}/api/auth/setup`, {
        method: 'POST',
        headers: jsonHeaders,
        body: JSON.stringify({ username: 'other', password: 'other-password' }),
      });
      expect(secondSetup.status).toBe(409);

      const oldEnvLogin = await fetch(`${server.baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: jsonHeaders,
        body: JSON.stringify({ username: 'env-user', password: 'env-password' }),
      });
      expect(oldEnvLogin.status).toBe(401);

      await server.stop();
      server = await startTestServer({}, { dataDir: sharedDataDir });

      const statusAfterRestart = await fetch(`${server.baseUrl}/api/auth/status`);
      expect(((await statusAfterRestart.json()) as { initialized: boolean }).initialized).toBe(true);

      const loginAfterRestart = await fetch(`${server.baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: jsonHeaders,
        body: JSON.stringify({ username: 'root-admin', password: 'db-password' }),
      });
      expect(loginAfterRestart.status).toBe(200);

      const loginData = (await loginAfterRestart.json()) as { token: string; username: string };
      expect(loginData.username).toBe('root-admin');

      const update = await fetch(`${server.baseUrl}/api/auth/credentials`, {
        method: 'PUT',
        headers: {
          ...jsonHeaders,
          authorization: `Bearer ${loginData.token}`,
        },
        body: JSON.stringify({ username: 'renamed-admin', newPassword: 'new-password' }),
      });
      expect(update.status).toBe(200);
      expect(((await update.json()) as { username: string }).username).toBe('renamed-admin');

      const meAfterRename = await fetch(`${server.baseUrl}/api/auth/me`, {
        headers: { authorization: `Bearer ${loginData.token}` },
      });
      expect(meAfterRename.status).toBe(200);
      expect(((await meAfterRename.json()) as { username: string }).username).toBe('renamed-admin');

      const oldLogin = await fetch(`${server.baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: jsonHeaders,
        body: JSON.stringify({ username: 'root-admin', password: 'db-password' }),
      });
      expect(oldLogin.status).toBe(401);

      const newLogin = await fetch(`${server.baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: jsonHeaders,
        body: JSON.stringify({ username: 'renamed-admin', password: 'new-password' }),
      });
      expect(newLogin.status).toBe(200);
    } finally {
      if (server) await server.stop();
      rmSync(sharedDataDir, { recursive: true, force: true });
    }
  });

  test('credentials update requires a valid session and username', async () => {
    const server = await startTestServer();
    try {
      const setup = await fetch(`${server.baseUrl}/api/auth/setup`, {
        method: 'POST',
        headers: jsonHeaders,
        body: JSON.stringify({ username: 'admin', password: 'password' }),
      });
      const { token } = (await setup.json()) as { token: string };

      const unauth = await fetch(`${server.baseUrl}/api/auth/credentials`, {
        method: 'PUT',
        headers: jsonHeaders,
        body: JSON.stringify({ username: 'changed' }),
      });
      expect(unauth.status).toBe(401);

      const emptyUsername = await fetch(`${server.baseUrl}/api/auth/credentials`, {
        method: 'PUT',
        headers: { ...jsonHeaders, authorization: `Bearer ${token}` },
        body: JSON.stringify({ username: '  ' }),
      });
      expect(emptyUsername.status).toBe(400);

      const shortPassword = await fetch(`${server.baseUrl}/api/auth/credentials`, {
        method: 'PUT',
        headers: { ...jsonHeaders, authorization: `Bearer ${token}` },
        body: JSON.stringify({ username: 'admin', newPassword: '123' }),
      });
      expect(shortPassword.status).toBe(400);
    } finally {
      await server.stop();
    }
  });
});
