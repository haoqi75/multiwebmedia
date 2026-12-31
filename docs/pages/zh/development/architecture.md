# 架构说明

## 仓库结构

```text
multiwebmedia/
├── client/                 # Vue 3 + Vite + TypeScript 前端
│   └── src/
│       ├── views/          # PlayerView、AdminView、LoginView、AboutView
│       ├── components/     # MediaPlayer、MobileNav、ThemeToggle、SplashScreen、LanguageToggle
│       ├── lang/           # zh-CN.ts、en-US.ts、i18n 逻辑
│       ├── api.ts          # 后端接口的类型化封装
│       ├── theme.ts        # 浅色/深色主题持久化
│       └── types.ts        # 媒体类型与 URL 工具
├── server/                 # TypeScript 后端（运行时仅依赖 Node 内置模块）
│   ├── index.ts            # HTTP 路由、静态托管与 API 处理
│   ├── db.ts               # node:sqlite 表结构与查询
│   ├── auth.ts             # scrypt 凭据、会话与 Cookie
│   ├── transcode.ts        # ffmpeg 探测与流式转码
│   └── console.ts          # 启动信息横幅
├── tests/                  # Bun 测试套件与辅助工具
├── scripts/                # 构建脚本、截图脚本等
├── images/                 # README 截图与源图片
├── public/                 # Vite 提供的静态资源
├── docs/                   # Valaxy 文档站点（本文档）
├── gulpfile.js             # 后端构建、ffmpeg 打包与单文件构建
└── vite.config.ts          # 前端构建配置（注入版本与 README）
```

## 前端

- 使用 **Vue 3 `<script setup>` + TypeScript**，`App.vue` 通过 `window.location.pathname` 切换视图（不依赖 vue-router）：
  - `/admin` → `AdminView.vue`
  - `/login` → `LoginView.vue`
  - `/about` → `AboutView.vue`
  - 其他路径 → `PlayerView.vue`
- **访问守卫**：`App.vue` 启动时请求 `GET /api/auth/status`：
  - `initialized === false` 时，非登录路径先显示初始化/登录页面；
  - `guestAccessEnabled === false` 且未登录时，非登录路径显示登录页并记录原目标路径 `next`。
- **播放器（`MediaPlayer.vue`）**：
  - 通过 `pendingPlay` 延迟 `play()`，直到 `loadeddata` / `canplay` / `progress` 且 `readyState >= 2`；
  - 视频项还会等待已解码的视频尺寸/帧数据以及检测到的音轨数据，未就绪时短暂轮询；
  - 原生播放错误或 `videoWidth/videoHeight === 0` 时触发转码回退；
  - 分片 MP4 流的 `duration` 可能是 `Infinity`/`NaN`，通过 `/api/media/info` 探测真实时长，并保留最近一次有效值；
  - 转码流拖动时携带 `start` 重新请求转码。
- **多语言**：`client/src/lang/index.ts` 提供响应式 `locale`、`t(key, vars)` 与 `setLocale`，文案表在 `zh-CN.ts` / `en-US.ts` 中。语言保存在 `localStorage`（`mwm-lang`），首次按 `navigator.language` 检测，并同步 `<html lang>`。
- **关于页面**：使用 `markdown-it` 渲染 `README.md` / `README-zh_CN.md`，通过 Vite `define` 在构建时注入 `__APP_README__` / `__APP_README_ZH__`，并将 README 内图片路径重写到可访问的静态路径；运行时不依赖 README 文件。
- **样式**：`styles/main.scss` 定义 `:root` 与 `:root[data-theme='light']` 的 CSS 自定义属性，SCSS 变量通过 `_variables.scss` 映射到 `var(--mwm-*)`。

## 后端

后端由 `gulpfile.js` 使用 `bun build` 打包为单个 CommonJS 文件，仅引用 Node 内置模块（`node:http`、`node:fs`、`node:sqlite`、`node:crypto`、`node:child_process` 等），可同时运行在 Bun 与 Node ≥ 22.5 上。

### SQLite 表结构（`server/db.ts`）

| 表 | 用途 |
| --- | --- |
| `media` | 媒体库条目（`title`、`url`、`kind`）。 |
| `play_history` | 播放记录（标题、地址、类型、来源、时间）。 |
| `sessions` | 管理员会话令牌与过期时间。 |
| `settings` | 站点设置的键值对（`login_girl_enabled`、`guest_access_enabled`）。 |
| `admin_account` | 单行记录（`id = 1`），保存管理员用户名与加盐 scrypt 密码哈希。 |

### 鉴权（`server/auth.ts`）

- 管理员凭据仅保存在 SQLite，不使用 `ADMIN_USERNAME` / `ADMIN_PASSWORD` 环境变量。
- `POST /api/auth/setup` 仅在未初始化时公开；使用 `scrypt` 哈希保存账号并直接创建会话。
- 登录校验使用常量时间比较，在 `sessions` 中生成 32 字节随机令牌，并签发 `HttpOnly`、`SameSite=Lax` 的 `mwm_session` Cookie（HTTPS 下支持 `Secure`）。
- 接口也支持 `Authorization: Bearer <token>`。

### 转码（`server/transcode.ts`）

- `isFfmpegAvailable()` 只探测一次 ffmpeg 并缓存结果。
- `probeMediaDuration()` 解析 ffmpeg 输入信息中的 `Duration: HH:MM:SS.xx` 并缓存。
- `streamTranscodedMedia()` 启动 ffmpeg：
  - 通过 `-ss` 支持从 `start` 开始；
  - 映射首个视频/音频轨（`-map 0:v:0? -map 0:a:0?`）；
  - H.264（`libx264`、veryfast、CRF 23、关键帧间隔 48）、`yuv420p`、自动缩放为偶数尺寸；
  - AAC 128k 立体声；
  - 输出分片 MP4（`frag_keyframe+empty_moov+default_base_moof`）到标准输出。
- 本地上传以 UUID 文件名保存在 `TRANSCODE_DIR`，超过 24 小时自动清理。

### 流代理

`GET /api/stream?url=...` 代理上游媒体，透传 `Range`/`User-Agent` 以及响应头（`content-type`、`content-length`、`content-range`、`accept-ranges`、`etag`、`last-modified`、`cache-control`），并流式返回内容；仅允许 `http(s)` 地址。

## 构建流程

- `bun run build`：`gulp clean` → `vite build`（输出 `dist/static`）→ `gulp build`（打包 `dist/server.js`、复制 ffmpeg 到 `dist/bin/`、生成 `dist/package.json`）。
- `bun run build:onefile`：清理并构建前端/后端，将 `static/`、`server.js`、`package.json`、`bin/ffmpeg` 打包进带自解压引导的 `dist/multiwebmedia.js`，注入 `.env` 加载器，最后用 terser 压缩。
- `docs/` 是 Valaxy 工作区包（`bun run dev:docs`、`bun run build:docs`），可独立部署。
