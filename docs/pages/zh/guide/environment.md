# 环境变量

以下变量均为可选（另有说明除外）。可在 shell、部署环境中配置；单文件构建版本会自动加载 `.env` 文件。

| 变量 | 默认值 | 说明 |
| --- | --- | --- |
| `PORT` | `3000` | HTTP 监听端口。 |
| `HOST` | `0.0.0.0` | HTTP 监听地址。 |
| `DATA_DIR` | 入口文件同级 `./data` | SQLite 数据目录，数据库文件为 `storage.db`。 |
| `SESSION_TTL_HOURS` | `168` | 会话有效小时数。 |
| `COOKIE_SECURE` | 未设置 | 设为 `1` 时会话 Cookie 添加 `Secure`（HTTPS 下使用）。 |
| `FFMPEG_PATH` | 打包的 `bin/ffmpeg` → `node_modules/ffmpeg-static` → 系统 `ffmpeg` | 自定义 ffmpeg 可执行文件；构建时也会优先使用该路径作为打包源。 |
| `TRANSCODE_DIR` | `<临时目录>/multiwebmedia-transcode` | 本地文件转码上传的临时缓存目录，超过 24 小时自动清理。 |
| `CLIENT_DIR` | 根据 `server.js` 位置自动定位 | 覆盖前端静态资源目录。 |
| `MWM_ENV_DEBUG` | 未设置 | 单文件版本中设为 `1` 可调试 `.env` 加载过程。 |

## 示例

```bash
PORT=8080 \
HOST=127.0.0.1 \
DATA_DIR=/var/lib/multiwebmedia \
COOKIE_SECURE=1 \
bun dist/server.js
```

> 管理员账号与密码**不再通过环境变量配置**，首次启动时在初始化页面设置即可，凭据会加密保存到 SQLite 数据库。
