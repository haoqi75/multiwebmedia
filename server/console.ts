import { networkInterfaces } from 'node:os';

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

function displayWidth(text: string): number {
  let width = 0;
  for (const char of stripAnsi(text)) {
    width += isWideCodePoint(char.codePointAt(0) ?? 0) ? 2 : 1;
  }
  return width;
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

export function printBanner(options: {
  port: number;
  host: string;
  dbPath: string;
  clientReady: boolean;
  adminUsername: string;
  usingDefaultCredentials: boolean;
}): void {
  const { port, host, dbPath, clientReady, adminUsername, usingDefaultCredentials } = options;
  const localUrl = `http://localhost:${port}`;
  const lanAddresses = host === '0.0.0.0' || host === '::' ? getLanAddresses() : [host];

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
      `${paint('▸', YELLOW)} ${paint('SQL 存储', GRAY)}  ${paint(dbPath, WHITE)}`,
      `${paint('▸', YELLOW)} ${paint('前端资源', GRAY)}  ${
        clientReady ? paint('已就绪 (dist/client)', GREEN) : paint('未构建，请运行 bun run build', YELLOW)
      }`,
    ],
  ];

  const allRows = sections.flat();
  const width = Math.max(64, ...allRows.map(displayWidth));
  const border = '─'.repeat(width + 2);
  const row = (content: string) =>
    `${paint('  │ ', BLUE)}${content}${' '.repeat(Math.max(0, width - displayWidth(content)))}${paint(' │', BLUE)}`;

  console.log('');
  console.log(paint(`  ╭${border}╮`, BLUE));
  sections.forEach((rows, index) => {
    if (index > 0) console.log(paint(`  ├${border}┤`, BLUE));
    for (const content of rows) console.log(row(content));
  });
  console.log(paint(`  ╰${border}╯`, BLUE));
  console.log(paint(`  ${DIM}按 Ctrl+C 停止服务${RESET}`, GRAY));
  console.log('');
}
