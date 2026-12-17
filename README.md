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
  <img src="https://img.shields.io/badge/SQLite-bun%3Asqlite-003B57?style=for-the-badge&logo=sqlite&logoColor=white" alt="SQLite" />
  <img src="https://img.shields.io/badge/FontAwesome-7-528DD7?style=for-the-badge&logo=fontawesome&logoColor=white" alt="FontAwesome" />
  <img src="https://img.shields.io/badge/PostCSS-CSS%20Processing-DD3A0A?style=for-the-badge&logo=postcss&logoColor=white" alt="PostCSS" />
  <img src="https://img.shields.io/badge/theme-light%20%2F%20dark-6D8BFF?style=for-the-badge" alt="Light and dark theme" />
  <img src="https://img.shields.io/badge/status-in%20development-FFB300?style=for-the-badge" alt="Status" />
</p>

<p align="center">
  <img src="images/README-logo.jpg" width="720" alt="MultiWebMedia logo" />
</p>

## 特性

- 播放网络地址与本地视频/音频文件，支持进度拖动、音量、倍速、全屏与播放列表。
- 前端：Vue 3 + Vite + TypeScript + PostCSS/SCSS，iOS 透明玻璃风格 + Material 主题，支持浅色 / 深色主题切换，图标使用 FontAwesome。
- 启动加载动画：进入网页时展示基于 `Init.png` 的娘化加载动画。
- 后端：TypeScript，使用 Gulp 构建，提供静态资源托管、媒体流代理和会话登录鉴权。
- SQL 存储：Bun 内置 SQLite 保存媒体库、播放记录、会话与站点设置。
- 后台管理：`/admin` 管理媒体库、查看播放统计与播放记录、控制登录页 `girl.jpg` 插画显示开关。

## 开发

```bash
bun install
bun run dev        # 同时启动 Vite(5173) 与后端(3000)
```

也可以分开启动：

```bash
bun run dev:client
bun run dev:server
```

## 构建与运行

```bash
bun run typecheck
bun run build      # 清理 dist，前端输出 dist/static，后端输出 dist/server.js
bun run start      # 启动生产服务，默认 http://localhost:3000
```

构建输出结构：

```text
dist/
├── static/          # 前端产物（Vite 构建 + public 静态资源）
├── server.js        # 后端入口
└── server.js.map
```

环境变量：
- `PORT`（默认 3000）、`HOST`（默认 0.0.0.0）
- `DATA_DIR`（SQLite 数据目录，默认 `./data`）
- `ADMIN_USERNAME` / `ADMIN_PASSWORD`（管理员账号，默认 `admin` / `admin123`，生产环境请务必修改）
- `SESSION_TTL_HOURS`（会话有效小时数，默认 168）
- `COOKIE_SECURE=1`（HTTPS 下为会话 Cookie 添加 `Secure`）

## SQL 存储与后台管理

- 使用 Bun 内置 SQLite（`bun:sqlite`），数据库默认保存在 `data/multiwebmedia.db`，可通过 `DATA_DIR` 指定目录。
- 登录页面：`/login`，用户名/密码登录后签发随机会话密钥（`sessions` 表持久化），通过 HttpOnly Cookie 保存，也可用 `Authorization: Bearer <token>` 调用接口。
- 后台管理页面：`http://localhost:3000/admin`，需登录后访问，可管理媒体库（新增 / 编辑 / 删除）、查看播放统计与播放记录，并在“登录页设置”中通过开关控制是否显示登录页 `girl.jpg` 插画（持久化到 SQLite `settings` 表）。
- 播放器侧边栏的“媒体库”从 SQL 读取已保存媒体，播放时会记录播放历史。
- 页面右上角提供浅色 / 深色主题切换，偏好保存在 `localStorage`（`mwm-theme`）。

## 后端接口

- `GET /api/health`：健康检查
- `GET /api/stream?url=<http(s) 地址>`：转发媒体流，透传 `Range` 以支持拖动进度
- `POST /api/auth/login` / `POST /api/auth/logout` / `GET /api/auth/me`：登录、退出、当前会话
- `GET /api/media`：公开媒体库列表（播放器使用）
- `POST /api/media` / `PUT /api/media/:id` / `DELETE /api/media/:id`：媒体管理（需登录）
- `GET /api/history?limit=50` / `DELETE /api/history`：播放记录查询与清空（需登录）
- `POST /api/history`：播放器上报播放记录（公开）
- `GET /api/stats`：媒体与播放统计（需登录）
- `GET /api/settings/public`：公开站点设置（登录页插画开关）
- `GET /api/settings` / `PUT /api/settings`：站点设置读取 / 更新（需登录）
