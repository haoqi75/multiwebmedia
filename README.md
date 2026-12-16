# multiwebmedia 网络多功能播放器

网页版媒体播放器，支持播放视频与音频（网络地址与本地文件）。

- 前端：Vue 3 + Vite + TypeScript + PostCSS/SCSS，iOS 透明玻璃风格 + Material 主题，支持浅色 / 深色主题切换，图标使用 FontAwesome
- 后端：TypeScript，使用 Gulp 构建（静态资源托管 + 媒体流代理 + 会话登录鉴权）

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
bun run build      # 前端输出 dist/client，后端输出 dist/server
bun run start      # 启动生产服务，默认 http://localhost:3000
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
