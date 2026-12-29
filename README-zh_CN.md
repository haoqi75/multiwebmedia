<p align="center">
  <img src="public/icon.png" width="120" alt="MultiWebMedia icon" />
</p>

<h1 align="center">MultiWebMedia</h1>

<p align="center">网络多功能播放器 · 支持视频与音频播放、网络流代理、SQL 媒体库与后台管理</p>

<p align="center">
  <img src="https://img.shields.io/badge/Vue-3-42B883?style=for-the-badge&logo=vuedotjs&logoColor=white" alt="Vue 3" />
  <img src="https://img.shields.io/badge/Vite-8-646CFF?style=for-the-badge&logo=vite&logoColor=white" alt="Vite" />
  <img src="https://img.shields.io/badge/TypeScript-7-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Bun-1.4-F9F1E1?style=for-the-badge&logo=bun&logoColor=black" alt="Bun" />
  <img src="https://img.shields.io/badge/Sass-SCSS-CC6699?style=for-the-badge&logo=sass&logoColor=white" alt="SCSS" />
  <img src="https://img.shields.io/badge/Gulp-5-CF4647?style=for-the-badge&logo=gulp&logoColor=white" alt="Gulp" />
</p>

<p align="center">
  <img src="https://img.shields.io/badge/SQLite-node%3Asqlite-003B57?style=for-the-badge&logo=sqlite&logoColor=white" alt="SQLite" />
  <img src="https://img.shields.io/badge/FontAwesome-7-528DD7?style=for-the-badge&logo=fontawesome&logoColor=white" alt="FontAwesome" />
  <img src="https://img.shields.io/badge/PostCSS-CSS%20Processing-DD3A0A?style=for-the-badge&logo=postcss&logoColor=white" alt="PostCSS" />
  <img src="https://img.shields.io/badge/theme-light%20%2F%20dark-6D8BFF?style=for-the-badge" alt="Light and dark theme" />
  <img src="https://img.shields.io/badge/status-in%20development-FFB300?style=for-the-badge" alt="Status" />
</p>

<p align="center">
  <img src="images/README-logo.jpg" width="720" alt="MultiWebMedia logo" />
</p>

<p align="center">
  <a href="README.md">English</a> · 简体中文
</p>

## 特性

- 播放网络地址与本地视频/音频文件，支持进度拖动、音量、倍速、全屏与播放列表。
- 视频格式兼容：浏览器无法直接解码的格式（如 MKV / AVI / MOV / FLV / HEVC 等）会自动回退到服务端 ffmpeg 转码为 H.264/AAC MP4 播放；本地文件会自动上传到服务端临时目录后转码。构建时会自动打包静态 ffmpeg 二进制，运行产物无需系统预装 ffmpeg。
- 前端：Vue 3 + Vite + TypeScript + PostCSS/SCSS，iOS 透明玻璃风格 + Material 主题，支持浅色 / 深色主题切换，图标使用 FontAwesome。
- 多语言：内置中文与 English，页面右上角可切换语言，偏好保存在浏览器 `localStorage`（键 `mwm-lang`）。
- 启动加载动画：进入网页时展示基于 `Init.png` 的娘化加载动画。
- 后端：TypeScript，使用 Gulp 构建为独立 CommonJS 包，提供静态资源托管、媒体流代理和会话登录鉴权。
- SQL 存储：Node 内置 SQLite（`node:sqlite`，Bun 同样兼容）保存媒体库、播放记录、会话与站点设置。
- 独立运行：默认构建产物 `dist/` 与单文件 `dist/multiwebmedia.js` 均无需 `node_modules`，可用 Bun 或 Node（Node ≥ 22.5）直接运行。
- 初始化与访问控制：首次使用应用访问任意页面都会先显示管理员初始化页面；后台可关闭“允许访客使用”，关闭后未登录访问会自动跳转登录页，媒体库、播放历史、流代理与转码等接口也会拒绝未登录请求。
- 后台管理：`/admin` 管理媒体库、查看播放统计与播放记录、修改管理员账号、控制登录页 `girl.jpg` 插画显示及访客使用开关。

## 截图

| ![home](images/home.png) | ![admin](images/admin.png) |
| :---: | :---: |
| *主页* | *管理页面* |
| ![login](images/login.png) | ![about](images/about.png) |
| *登录页面* | *关于页面* |

## 开发

```bash
bun install
bun run dev        # 同时启动 Vite(5173) 与后端(3000)
```

安装依赖时会通过 `ffmpeg-static` 下载当前平台的静态 ffmpeg；构建时自动复制到 `dist/bin/`（单文件模式打包进 `dist/multiwebmedia.js`）。如当前平台不受 `ffmpeg-static` 支持或需要自定义二进制，可在构建时设置 `FFMPEG_PATH=/path/to/static/ffmpeg`。

也可以分开启动：

```bash
bun run dev:client
bun run dev:server
```

## 构建与运行

```bash
bun run typecheck
bun run test       # 运行 tests/ 下的接口、流代理、转码与时长探测测试
bun run screenshots # 构建并生成桌面端页面截图到 images/{home,admin,login,about}.png
bun run build      # 清理 dist，前端输出 dist/static，后端输出 dist/server.js
bun run start      # 启动生产服务，默认 http://localhost:3000
```

> 截图脚本依赖 Playwright Chromium；如未安装可执行 `bunx playwright install chromium`，中文页面还需要系统安装中文字体（例如 Noto CJK）。

构建输出结构（standalone 目录版本）：

```text
dist/
├── static/          # 前端产物（Vite 构建 + public 静态资源）
├── bin/ffmpeg       # 构建时静态打包的 ffmpeg（Windows 为 bin/ffmpeg.exe）
├── server.js        # 独立后端入口（CJS 单文件打包，仅引用 Node 内置模块）
├── server.js.map
└── package.json     # { "type": "commonjs" }，确保 Node 直接以 CJS 运行
```

standalone 运行方式（无需安装依赖，整个 `dist/` 可复制到任意目录）：

```bash
bun dist/server.js
node dist/server.js    # 需要 Node ≥ 22.5（内置 node:sqlite）
```

静态资源按 `server.js` 所在位置自动定位 `static/`，也支持 `CLIENT_DIR` 覆盖；默认数据目录为 `server.js` 同级的 `./data`（例如 `dist/data/storage.db`），无论从哪个工作目录启动都在执行文件旁边，可通过 `DATA_DIR` 覆盖。

### 单文件构建（onefile）

```bash
bun run build:onefile   # 等价于 gulp build:onefile，输出 dist/multiwebmedia.js
bun dist/multiwebmedia.js
node dist/multiwebmedia.js
```

- 单文件将 `dist/static/`、`dist/server.js`、`dist/package.json` 与 `dist/bin/ffmpeg` 压缩为 tar.gz 并内嵌到 `dist/multiwebmedia.js`，运行时自解压到系统临时目录（按内容哈希缓存）后以当前运行时（Bun 或 Node）启动服务。
- `scripts/inject-env.cjs` 先注入 `.env` 加载逻辑（启动时依次在单文件所在目录、可执行文件目录、argv 目录与当前工作目录查找 `.env`，支持 `MWM_ENV_DEBUG=1` 调试），随后 `scripts/minify-js.js` 使用 terser 作为最后一步压缩，保证最终文件无注释且仅占一行。
- 单文件版本可用 Bun 或 Node（Node ≥ 22.5）运行；需要系统提供 `tar` 用于首次解压；默认数据目录为单文件所在目录下的 `./data`（例如 `dist/multiwebmedia.js` 对应 `dist/data/storage.db`），与启动时的工作目录无关，可通过 `DATA_DIR` 覆盖。

环境变量：
- `PORT`（默认 3000）、`HOST`（默认 0.0.0.0）
- `DATA_DIR`（SQLite 数据目录，默认在执行文件同级的 `data/` 下，数据库文件为 `storage.db`）
- `SESSION_TTL_HOURS`（会话有效小时数，默认 168）
- `COOKIE_SECURE=1`（HTTPS 下为会话 Cookie 添加 `Secure`）
- `FFMPEG_PATH`（可选，指定 ffmpeg 可执行文件路径；默认优先使用随构建产物打包的 `bin/ffmpeg`，开发模式使用 `node_modules/ffmpeg-static`，最后回退系统 `PATH` 中的 `ffmpeg`）
- `TRANSCODE_DIR`（可选，本地文件转码上传的临时缓存目录，默认系统临时目录下的 `multiwebmedia-transcode`，上传文件 24 小时后自动清理）

## SQL 存储与后台管理

- 使用 Node 内置 SQLite（`node:sqlite`，Bun 与 Node 均支持），数据库文件为 `storage.db`，默认保存在执行文件所在目录的 `data/` 下（如 `dist/data/storage.db`；开发时直接运行 `server/index.ts` 则位于 `server/data/storage.db`），可通过 `DATA_DIR` 指定目录。
- 登录页面：`/login`。首次使用应用时访问任意页面都会先显示“初始化管理员”，设置的管理员用户名与密码（scrypt 哈希加盐）直接保存到 SQLite `admin_account` 表，不再需要通过环境变量配置；之后使用该账号登录并签发随机会话密钥（`sessions` 表持久化），通过 HttpOnly Cookie 保存，也可用 `Authorization: Bearer <token>` 调用接口。
- 后台管理页面：`http://localhost:3000/admin`，需登录后访问，可管理媒体库（新增 / 编辑 / 删除）、查看播放统计与播放记录、在“管理员账号”面板修改用户名和密码，并在设置中控制是否显示登录页 `girl.jpg` 插画以及是否允许访客使用（持久化到 SQLite `settings` 表；关闭访客使用后仅登录用户可访问播放器与公开媒体接口）。
- 关于页面：`/about` 根据当前语言渲染根目录 `README-zh_CN.md` / `README.md` 的内容（构建时嵌入前端产物，运行时不依赖 README 文件），可从播放器与后台顶部进入。
- 播放器侧边栏的“媒体库”从 SQL 读取已保存媒体，播放时会记录播放历史。
- 页面右上角提供浅色 / 深色主题切换，偏好保存在 `localStorage`（`mwm-theme`）；移动端顶部操作按钮自动收纳为固定底部导航栏（播放器 / 后台 / 关于 / 主题，后台含刷新与退出）。

## 后端接口

- `GET /api/health`：健康检查
- `GET /api/stream?url=<http(s) 地址>`：转发媒体流，透传 `Range` 以支持拖动进度
- `GET /api/transcode?url=<http(s) 地址>&start=<秒>` / `GET /api/transcode?id=<上传 ID>&start=<秒>`：使用 ffmpeg 将媒体实时转码为浏览器兼容的 H.264/AAC 分片 MP4
- `POST /api/transcode/upload`：上传本地文件到临时转码缓存（请求体为文件原始字节，返回 `{ id, size }`）
- `GET /api/auth/status`：公开查询管理员账号是否已初始化
- `POST /api/auth/setup`：首次初始化管理员账号并保存到 SQLite（已初始化后返回 409）
- `PUT /api/auth/credentials`：修改管理员用户名/密码（需登录）
- `POST /api/auth/login` / `POST /api/auth/logout` / `GET /api/auth/me`：登录、退出、当前会话
- `GET /api/media`：公开媒体库列表（播放器使用）
- `GET /api/media/info?url=<http(s) 地址>` / `GET /api/media/info?id=<上传 ID>`：使用 ffmpeg 探测媒体总时长（用于流式/转码播放时正确显示进度条总时长）
- `POST /api/media` / `PUT /api/media/:id` / `DELETE /api/media/:id`：媒体管理（需登录）
- `GET /api/history?limit=50` / `DELETE /api/history`：播放记录查询与清空（需登录）
- `POST /api/history`：播放器上报播放记录（公开）
- `GET /api/stats`：媒体与播放统计（需登录）
- `GET /api/settings/public`：公开站点设置（登录页插画、访客使用开关）
- `GET /api/settings` / `PUT /api/settings`：站点设置读取 / 更新（需登录，支持部分字段更新）
