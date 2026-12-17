import { homedir, networkInterfaces } from 'node:os';

const RESET = '\x1b[0m';
const BOLD = '\x1b[1m';
const DIM = '\x1b[2m';
const BLUE = '\x1b[38;5;75m';
const CYAN = '\x1b[38;5;117m';
const VIOLET = '\x1b[38;5;141m';
const GREEN = '\x1b[38;5;114m';
const YELLOW = '\x1b[38;5;222m';
const GRAY = '\x1b[38;5;245m';
const WHITE = '\x1b[38;5;255m';

function colorEnabled(): boolean {
  return !('NO_COLOR' in process.env) && process.env.TERM !== 'dumb';
}

function paint(text: string, color: string): string {
  return colorEnabled() ? `${color}${text}${RESET}` : text;
}

function stripAnsi(text: string): string {
  return text.replace(/\x1b\[[0-9;]*m/g, '');
}

function isWideCodePoint(code: number): boolean {
  return (
    code >= 0x1100 &&
    (code <= 0x115f ||
      code === 0x2329 ||
      code === 0x232a ||
      (code >= 0x2e80 && code <= 0xa4cf) ||
      (code >= 0xac00 && code <= 0xd7a3) ||
      (code >= 0xf900 && code <= 0xfaff) ||
      (code >= 0xfe30 && code <= 0xfe4f) ||
      (code >= 0xff00 && code <= 0xff60) ||
      (code >= 0xffe0 && code <= 0xffe6))
  );
}

function charWidth(char: string): number {
  return isWideCodePoint(char.codePointAt(0) ?? 0) ? 2 : 1;
}

function displayWidth(text: string): number {
  let width = 0;
  for (const char of stripAnsi(text)) width += charWidth(char);
  return width;
}

function truncateAnsi(text: string, maxWidth: number): string {
  if (maxWidth <= 0) return '';
  if (displayWidth(text) <= maxWidth) return text;
  const limit = Math.max(1, maxWidth - 1);
  let result = '';
  let width = 0;
  let index = 0;
  while (index < text.length) {
    if (text[index] === '\x1b') {
      const match = /^\x1b\[[0-9;]*m/.exec(text.slice(index));
      if (match) {
        result += match[0];
        index += match[0].length;
        continue;
      }
    }
    const codePoint = text.codePointAt(index) ?? 0;
    const char = String.fromCodePoint(codePoint);
    const charDisplayWidth = isWideCodePoint(codePoint) ? 2 : 1;
    if (width + charDisplayWidth > limit) break;
    result += char;
    width += charDisplayWidth;
    index += char.length;
  }
  return `${result}…${colorEnabled() ? RESET : ''}`;
}

function getLanAddresses(): string[] {
  const addresses: string[] = [];
  for (const interfaces of Object.values(networkInterfaces())) {
    for (const info of interfaces ?? []) {
      if (info.family === 'IPv4' && !info.internal) {
        addresses.push(info.address);
      }
    }
  }
  return addresses;
}

function shortenPath(path: string): string {
  const home = homedir();
  if (home && path.startsWith(home)) return `~${path.slice(home.length)}`;
  return path;
}

export interface BannerOptions {
  port: number;
  host: string;
  dbPath: string;
  clientReady: boolean;
  adminUsername: string;
  usingDefaultCredentials: boolean;
}

function printCompact(options: BannerOptions, columns: number, rows: number, lan: string[]): void {
  const { port, host, dbPath, clientReady, adminUsername, usingDefaultCredentials } = options;
  const localUrl = `http://localhost:${port}`;
  const width = Math.max(12, columns - 1);
  const shortDb = shortenPath(dbPath);
  const out = (content: string) => console.log(truncateAnsi(`  ${content}`, width));
  const addresses =
    host === '0.0.0.0' || host === '::' ? lan.map((address) => `http://${address}:${port}`) : [`http://${host}:${port}`];

  if (rows <= 10) {
    out(`${paint('MultiWebMedia', BOLD + WHITE)} ${paint('·', GRAY)} ${paint(localUrl, CYAN)} ${paint('· 后台', GRAY)} ${paint(`${localUrl}/admin`, CYAN)}`);
    out(`${paint('SQL', GRAY)} ${paint(shortDb, WHITE)} ${paint('· 前端', GRAY)} ${paint(clientReady ? '就绪' : '未构建', clientReady ? GREEN : YELLOW)}`);
    return;
  }

  out(`${paint('MultiWebMedia', BOLD + WHITE)} ${paint('· 网络多功能播放器', CYAN)}`);
  out(`${paint('▸', GREEN)} ${paint('本机', GRAY)} ${paint(localUrl, WHITE)}`);
  for (const address of addresses.slice(0, Math.max(0, rows - 9))) {
    out(`${paint('▸', GREEN)} ${paint('局域网', GRAY)} ${paint(address, WHITE)}`);
  }
  out(
    `${paint('▸', VIOLET)} ${paint('后台', GRAY)} ${paint(`${localUrl}/admin`, CYAN)} ${paint('· 登录', GRAY)} ${paint(`${localUrl}/login`, CYAN)}`,
  );
  out(
    `${paint('▸', VIOLET)} ${paint('接口', GRAY)} ${paint('/api/health', GRAY)} ${paint('·', GRAY)} ${paint('/api/media', GRAY)} ${paint('·', GRAY)} ${paint('/api/stream', GRAY)}`,
  );
  if (usingDefaultCredentials) {
    out(
      `${paint('▸', YELLOW)} ${paint('管理员', GRAY)} ${paint(adminUsername, WHITE)} ${paint('· 默认密码 admin123，请配置环境变量', YELLOW)}`,
    );
  } else {
    out(`${paint('▸', VIOLET)} ${paint('管理员', GRAY)} ${paint(adminUsername, WHITE)}`);
  }
  out(`${paint('▸', YELLOW)} ${paint('SQL', GRAY)} ${paint(shortDb, WHITE)}`);
  out(
    `${paint('▸', YELLOW)} ${paint('前端', GRAY)} ${clientReady ? paint('已就绪 (dist/static)', GREEN) : paint('未构建，请运行 bun run build', YELLOW)}`,
  );
  out(paint('按 Ctrl+C 停止服务', DIM + GRAY));
}

export function printBanner(options: BannerOptions): void {
  const { port, host, dbPath, clientReady, adminUsername, usingDefaultCredentials } = options;
  const columns = process.stdout.columns || 80;
  const rows = process.stdout.rows || 24;
  const localUrl = `http://localhost:${port}`;
  const lanAddresses = host === '0.0.0.0' || host === '::' ? getLanAddresses() : [host];
  const shortDb = shortenPath(dbPath);

  const sections: string[][] = [
    [
      `${paint('MultiWebMedia', BOLD + WHITE)} ${paint('· 网络多功能播放器', CYAN)}`,
      paint('Video / Audio · Vue + Vite · TypeScript + Gulp', GRAY),
    ],
    [
      `${paint('▸', GREEN)} ${paint('本机访问', GRAY)}  ${paint(localUrl, WHITE)}`,
      ...lanAddresses.map(
        (address) =>
          `${paint('▸', GREEN)} ${paint('局域网', GRAY)}    ${paint(`http://${address}:${port}`, WHITE)}`,
      ),
      `${paint('▸', VIOLET)} ${paint('后台管理', GRAY)}  ${paint(`${localUrl}/admin`, CYAN)}`,
      `${paint('▸', VIOLET)} ${paint('登录页面', GRAY)}  ${paint(`${localUrl}/login`, CYAN)}`,
      `${paint('▸', VIOLET)} ${paint('管理员', GRAY)}    ${paint(adminUsername, WHITE)}`,
      ...(usingDefaultCredentials
        ? [
            `${paint('▸', YELLOW)} ${paint('默认密码', GRAY)}  ${paint(
              'admin123（请设置 ADMIN_USERNAME / ADMIN_PASSWORD）',
              YELLOW,
            )}`,
          ]
        : []),
      `${paint('▸', VIOLET)} ${paint('健康检查', GRAY)}  ${paint(`${localUrl}/api/health`, GRAY)}`,
      `${paint('▸', VIOLET)} ${paint('媒体接口', GRAY)}  ${paint(`${localUrl}/api/media`, GRAY)}`,
      `${paint('▸', VIOLET)} ${paint('流代理', GRAY)}    ${paint(`${localUrl}/api/stream?url=...`, GRAY)}`,
    ],
    [
      `${paint('▸', YELLOW)} ${paint('SQL 存储', GRAY)}  ${paint(shortDb, WHITE)}`,
      `${paint('▸', YELLOW)} ${paint('前端资源', GRAY)}  ${
        clientReady ? paint('已就绪 (dist/static)', GREEN) : paint('未构建，请运行 bun run build', YELLOW)
      }`,
    ],
  ];

  const contentRows = sections.flat();
  const fullLineCount = contentRows.length + (sections.length - 1) + 4;
  const compact = columns < 68 || rows < fullLineCount + 1;

  if (compact) {
    printCompact(options, columns, rows, lanAddresses);
    return;
  }

  const widest = Math.max(...contentRows.map(displayWidth));
  const innerWidth = Math.min(Math.max(56, widest), columns - 6, 88);
  const border = '─'.repeat(innerWidth + 2);
  const row = (content: string) => {
    const fitted = truncateAnsi(content, innerWidth);
    const padding = Math.max(0, innerWidth - displayWidth(fitted));
    return `${paint('  │ ', BLUE)}${fitted}${' '.repeat(padding)}${paint(' │', BLUE)}`;
  };

  console.log('');
  console.log(paint(`  ╭${border}╮`, BLUE));
  sections.forEach((sectionRows, index) => {
    if (index > 0) console.log(paint(`  ├${border}┤`, BLUE));
    for (const content of sectionRows) console.log(row(content));
  });
  console.log(paint(`  ╰${border}╯`, BLUE));
  console.log(paint('  按 Ctrl+C 停止服务', DIM + GRAY));
  console.log('');
}
