# 脚本与测试

所有根目录脚本定义在 `package.json` 中，使用 `bun run <script>` 运行。

## 根目录脚本

| 脚本 | 说明 |
| --- | --- |
| `dev` | 通过 gulp 同时启动 Vite 开发服务器（5173）与 `bun --watch server/index.ts`（3000）。 |
| `dev:client` | 仅启动 Vite 前端开发服务器。 |
| `dev:server` | 仅启动后端监听模式。 |
| `typecheck` | 前端/根目录 `bun check` 与后端 `bun check -p server/tsconfig.json`。 |
| `test` | 运行 `tests/` 下全部 Bun 测试。 |
| `screenshots` | 构建并启动临时服务，将桌面端截图生成到 `images/` 与 `public/images/`。 |
| `clean` | `gulp clean`，删除 `dist/`。 |
| `build` | 清理 + 前端构建 + 后端构建。 |
| `build:client` / `build:server` | 单独构建前端 / 后端。 |
| `build:onefile` | 构建独立的 `dist/multiwebmedia.js`。 |
| `start` | 运行 `bun dist/server.js` 生产服务。 |
| `dev:docs` / `build:docs` | 开发 / 构建 `docs/` 下的 Valaxy 文档站点。 |

## 测试

```bash
bun run test
```

测试使用 Bun 内置测试运行器，位于 `tests/`：

- `tests/helpers.ts`：在随机端口启动使用临时 `DATA_DIR` 的测试服务（可复用数据目录）、提供文件服务、使用 `ffmpeg-static` 生成小型媒体样本并清理环境。
- `tests/types.test.ts`：媒体类型识别、URL 规范化、代理地址生成、标题解析。
- `tests/server-api.test.ts`：健康检查、登录、Bearer/Cookie 鉴权、退出、媒体 CRUD、历史、统计、设置和 404。
- `tests/stream-proxy.test.ts`：完整代理、Range/206 转发、HEAD 请求、非法 URL 与方法。
- `tests/transcode-duration.test.ts`：本地上传、AVI/HEVC/FLAC 转码、`start` 定位、远程转码、时长探测与缺少 ffmpeg 时的 503。
- `tests/auth-setup.test.ts`：首次初始化、忽略环境变量、重复初始化拒绝、重启持久化与凭据修改。
- `tests/guest-access.test.ts`：访客开关默认值、媒体/历史/流/转码/时长接口的 401 保护、登录访问与参数校验。

`bun run typecheck` 会同时检查两个 TypeScript 项目（`tsconfig.json` 与 `server/tsconfig.json`）。CI 会执行 `bun install --frozen-lockfile`、`bun run typecheck` 与 `bun run test`。

## 截图脚本

```bash
bun run screenshots
# 若 dist/ 已存在并希望跳过构建：
SKIP_BUILD=1 bun run screenshots
```

`scripts/screenshots.mjs` 会：

1. 构建项目（除非设置 `SKIP_BUILD=1`）。
2. 使用临时 `DATA_DIR` 与随机端口启动 `dist/server.js`。
3. 通过 `POST /api/auth/setup` 初始化管理员账号。
4. 使用 Playwright Chromium，在 1440×900 桌面视口下截图（Linux 容器自动添加 `--no-sandbox` 等参数）。
5. 截取 `home`、`admin`、`login`、`about` 页面到 `images/<name>.png`，并复制到 `public/images/`。

前置条件：已安装 `playwright` 开发依赖及 Chromium 浏览器（缺失时执行 `bunx playwright install chromium`），中文渲染还需要系统安装中文字体（如 Debian/Ubuntu 的 `fonts-noto-cjk`）。

## 文档站点

`docs/` 是独立的 Valaxy 文档站点，并已注册为根目录工作区：

```bash
bun run dev:docs     # 开发服务器（默认端口 4859）
bun run build:docs   # 构建静态站点到 docs/dist
```
