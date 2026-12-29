import { spawn, spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import net from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST_DIR = path.join(ROOT, 'dist');
const STATIC_INDEX = path.join(DIST_DIR, 'static', 'index.html');
const SERVER_ENTRY = path.join(DIST_DIR, 'server.js');
const IMAGES_DIR = path.join(ROOT, 'images');
const PUBLIC_IMAGES_DIR = path.join(ROOT, 'public', 'images');
const VIEWPORT = { width: 1440, height: 900 };
const BUN = process.versions.bun ? process.execPath : process.env.BUN_PATH || 'bun';

const LINUX_HEADLESS_ARGS = [
  '--no-sandbox',
  '--disable-dev-shm-usage',
  '--disable-gpu',
  '--use-gl=swiftshader',
];

function ensureBuilt() {
  if (process.env.SKIP_BUILD === '1') {
    if (!existsSync(STATIC_INDEX) || !existsSync(SERVER_ENTRY)) {
      throw new Error(
        'dist/static/index.html 或 dist/server.js 不存在，请先运行 `bun run build` 或取消 SKIP_BUILD。',
      );
    }
    return;
  }
  const result = spawnSync(BUN, ['run', 'build'], { cwd: ROOT, stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}

function getFreePort() {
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

async function waitForHealth(baseUrl, child, logs) {
  const deadline = Date.now() + 15000;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) break;
    try {
      const response = await fetch(`${baseUrl}/api/health`);
      if (response.ok) return;
    } catch {
      // Server is still starting.
    }
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new Error(`测试服务启动失败：\n${logs()}`);
}

function stopServer(child) {
  if (!child || child.exitCode !== null) return Promise.resolve();
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      if (child.exitCode === null) child.kill('SIGKILL');
      resolve();
    }, 2000);
    child.once('exit', () => {
      clearTimeout(timer);
      resolve();
    });
    child.kill('SIGTERM');
  });
}

function launchBrowser() {
  return chromium.launch({
    headless: true,
    args: process.platform === 'linux' ? LINUX_HEADLESS_ARGS : [],
  });
}

async function createContext(browser, token) {
  const context = await browser.newContext({
    viewport: VIEWPORT,
    deviceScaleFactor: 1,
    locale: 'zh-CN',
    colorScheme: 'light',
  });
  await context.addInitScript(() => {
    try {
      sessionStorage.setItem('mwm-splash-shown', '1');
      localStorage.setItem('mwm-theme', 'light');
    } catch {
      // Storage may be unavailable in restricted contexts.
    }
  });
  if (token) {
    await context.addCookies([
      {
        name: 'mwm_session',
        value: token,
        url: baseUrl,
        httpOnly: true,
        sameSite: 'Lax',
      },
    ]);
  }
  return context;
}

let baseUrl = '';
let child;
let dataDir = '';
let logs = '';
let browser;

async function capture(browserInstance, { name, route, selector, token }) {
  const context = await createContext(browserInstance, token);
  const page = await context.newPage();
  const errors = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`[console] ${msg.text()}`);
  });
  page.on('pageerror', (error) => errors.push(`[pageerror] ${error.message}`));

  await page.goto(`${baseUrl}${route}`, { waitUntil: 'load' });
  await page.waitForSelector(selector, { state: 'visible', timeout: 15000 });
  await page.waitForFunction(
    () => Array.from(document.images).every((image) => image.complete),
    undefined,
    { timeout: 15000 },
  );
  await page.waitForTimeout(500);

  const outputPath = path.join(IMAGES_DIR, `${name}.png`);
  await page.screenshot({ path: outputPath, fullPage: false });
  const publicPath = path.join(PUBLIC_IMAGES_DIR, `${name}.png`);
  copyFileSync(outputPath, publicPath);
  const size = page.viewportSize();
  console.log(`[screenshot] ${path.relative(ROOT, outputPath)} (${size?.width ?? 0}x${size?.height ?? 0})`);
  if (errors.length) console.log(`  warnings: ${errors.join(' | ')}`);
  await context.close();
}

ensureBuilt();
mkdirSync(IMAGES_DIR, { recursive: true });
mkdirSync(PUBLIC_IMAGES_DIR, { recursive: true });
dataDir = mkdtempSync(path.join(tmpdir(), 'mwm-screenshots-'));
const port = await getFreePort();
baseUrl = `http://127.0.0.1:${port}`;

try {
  child = spawn(process.execPath, [SERVER_ENTRY], {
    cwd: ROOT,
    env: {
      ...process.env,
      PORT: String(port),
      HOST: '127.0.0.1',
      DATA_DIR: dataDir,
      CLIENT_DIR: path.join(DIST_DIR, 'static'),
      NODE_ENV: 'production',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  child.stdout?.on('data', (chunk) => {
    logs += chunk.toString();
  });
  child.stderr?.on('data', (chunk) => {
    logs += chunk.toString();
  });
  await waitForHealth(baseUrl, child, () => logs);

  const setup = await fetch(`${baseUrl}/api/auth/setup`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ username: 'admin', password: 'admin123' }),
  });
  if (!setup.ok) {
    throw new Error(`初始化测试管理员失败：${setup.status} ${await setup.text()}`);
  }
  const { token } = await setup.json();

  browser = await launchBrowser();

  await capture(browser, { name: 'home', route: '/', selector: '.player' });
  await capture(browser, { name: 'admin', route: '/admin', selector: '.admin', token });
  await capture(browser, { name: 'login', route: '/login', selector: '.login-card' });
  await capture(browser, { name: 'about', route: '/about', selector: '.about' });
} finally {
  if (browser) await browser.close();
  await stopServer(child);
  if (dataDir) rmSync(dataDir, { recursive: true, force: true });
}

console.log(`\n桌面端截图已生成到 ${path.relative(ROOT, IMAGES_DIR)}/`);
