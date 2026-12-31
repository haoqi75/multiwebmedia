# 后端接口

基础路径：`/api`。除特别说明外响应均为 JSON，错误格式为 `{ "error": "消息" }` 并带对应 HTTP 状态码。

鉴权方式：发送登录接口签发的 `mwm_session` HttpOnly Cookie，或使用 `Authorization: Bearer <token>`。当站点设置 `guestAccessEnabled` 为 `false` 时，媒体/历史/流代理/转码/时长探测接口未登录将返回 `401`。

## 健康检查

### `GET /api/health`

返回服务状态、运行时间与 SQLite 数据库路径。

```json
{ "status": "ok", "uptime": 12.3, "database": "/path/to/storage.db" }
```

## 认证

### `GET /api/auth/status`（公开）

```json
{ "initialized": true, "guestAccessEnabled": true, "authenticated": false }
```

### `POST /api/auth/setup`（仅在未初始化时公开）

请求体：`{ "username": "...", "password": "..." }`（用户名 1–64 字符，密码 4–128 字符）。在 SQLite 创建管理员账号并创建会话。成功返回 `201` 及会话信息与 `Set-Cookie: mwm_session=...`；已初始化后返回 `409`。

### `POST /api/auth/login`

请求体：`{ "username": "...", "password": "..." }`。成功返回 `200` 与 `{ authenticated, initialized, username, token, expiresAt }` 并设置会话 Cookie；未初始化返回 `409`，凭据错误返回 `401`。

### `POST /api/auth/logout`

删除当前会话并清除会话 Cookie。

### `GET /api/auth/me`

有效会话返回 `{ authenticated: true, username }`；否则返回 `401` 及 `{ authenticated: false, initialized }`。

### `PUT /api/auth/credentials`（需登录）

请求体：`{ "username": "...", "newPassword"?: "..." }`（也接受 `password` 字段）。更新管理员账号，提供新密码时重新哈希，并同步更新现有会话中的用户名。

## 媒体库

### `GET /api/media`（取决于访客开关）

返回 `{ items: LibraryMedia[] }`，按最新优先排序。每个条目包含 `id`、`title`、`url`、`kind`、`createdAt`、`updatedAt`。

### `POST /api/media`（需登录）

请求体：`{ "title"?: "...", "url": "http(s)://...", "kind"?: "video" | "audio" }`。返回 `201` 与创建的条目。

### `PUT /api/media/:id`（需登录）

字段与创建相同，更新对应条目；不存在返回 `404`。

### `DELETE /api/media/:id`（需登录）

删除条目，返回 `{ ok: true }` 或 `404`。

### `GET /api/media/info?url=<http(s) 地址>` / `GET /api/media/info?id=<上传 ID>`（取决于访客开关）

使用 ffmpeg 探测总时长，返回 `{ "duration": 秒数 | null }`。

## 播放记录与统计

### `GET /api/history?limit=50`（需登录）

返回 `{ items: HistoryEntry[] }`（`limit` 限制在 1–200）。

### `POST /api/history`（取决于访客开关）

请求体：`{ title, url, kind, source?, mediaId? }`。上报播放记录，返回 `201` 与创建的记录。

### `DELETE /api/history`（需登录）

清空播放记录，返回 `{ "removed": 数量 }`。

### `GET /api/stats`（需登录）

```json
{ "mediaTotal": 0, "videoCount": 0, "audioCount": 0, "historyCount": 0 }
```

## 站点设置

### `GET /api/settings/public`（公开）

```json
{ "loginGirlEnabled": true, "guestAccessEnabled": true }
```

### `GET /api/settings`（需登录）

返回完整站点设置。

### `PUT /api/settings` / `PATCH /api/settings`（需登录）

支持对 `loginGirlEnabled` 和/或 `guestAccessEnabled` 进行部分更新，至少提供一个字段。返回更新后的设置。

## 流代理

### `GET /api/stream?url=<编码后的 http(s) 地址>`（取决于访客开关）

获取远程媒体，透传 `Range` 并返回上游状态码与响应头。非 `http(s)` 地址返回 `400`。

## 转码

### `POST /api/transcode/upload`（取决于访客开关）

请求体为文件原始字节，返回 `201` 与 `{ "id": "uuid", "size": 数量 }`。上传文件保存在 `TRANSCODE_DIR`，24 小时后自动清理。

### `GET /api/transcode?url=<编码后的地址>&start=<秒>` 或 `GET /api/transcode?id=<上传 ID>&start=<秒>`（取决于访客开关）

流式返回 ffmpeg 生成的分片 MP4（H.264/AAC）。`start` 限制在 0–864000 秒。ffmpeg 不可用时返回 `503` 和明确错误信息，上传 ID 不存在返回 `404`，参数错误返回 `400`，开始输出前转码失败返回 `502`。
