# 构建与部署

## 标准独立目录构建

```bash
bun run clean
bun run build
bun run start
```

`bun run build` 会使用 Vite 将前端构建到 `dist/static/`，通过 Gulp 将后端打包为 `dist/server.js`（CommonJS，仅依赖 Node 内置模块），并将静态 ffmpeg 复制到 `dist/bin/`：

```text
dist/
├── static/          # 前端产物（Vite 构建 + public 静态资源）
├── bin/ffmpeg       # 构建时静态打包的 ffmpeg（Windows 为 ffmpeg.exe）
├── server.js        # 独立后端入口（CJS）
├── server.js.map
└── package.json     # { "type": "commonjs" }
```

整个 `dist/` 可复制到任意目录，无需 `node_modules`：

```bash
bun dist/server.js
node dist/server.js    # 需要 Node >= 22.5（内置 node:sqlite）
```

静态资源默认按 `server.js` 所在位置定位 `static/`，可通过 `CLIENT_DIR` 覆盖。默认数据目录为 `server.js` 同级的 `./data`（如 `dist/data/storage.db`），与工作目录无关，可通过 `DATA_DIR` 覆盖。

## 单文件构建（onefile）

```bash
bun run build:onefile
bun dist/multiwebmedia.js
node dist/multiwebmedia.js
```

单文件构建流程：

1. 构建前端与后端到 `dist/`；
2. 将 `static/`、`server.js`、`package.json` 与 `bin/ffmpeg` 压缩为 tar.gz，以 base64 内嵌到 `dist/multiwebmedia.js`；
3. 通过 `scripts/inject-env.cjs` 注入 `.env` 加载逻辑（启动时依次在单文件所在目录、可执行文件目录、argv 目录与当前工作目录查找 `.env`，支持 `MWM_ENV_DEBUG=1` 调试）；
4. 通过 terser（`scripts/minify-js.js`）压缩为单行，去除注释。

运行时启动脚本会按内容哈希将归档自解压到临时目录，并使用当前运行时（Bun 或 Node）启动服务。首次解压需要系统提供 `tar`。默认数据目录为单文件所在目录下的 `./data`（如 `dist/multiwebmedia.js` 对应 `dist/data/storage.db`），可通过 `DATA_DIR` 覆盖。

## 环境配置

完整列表见[环境变量](/zh/guide/environment)。常用变量为 `PORT`、`HOST`、`DATA_DIR`。

## Docker / 反向代理注意事项

- 生产服务默认监听 `0.0.0.0:3000`，按需设置 `PORT`/`HOST`。
- 在 HTTPS 下建议设置 `COOKIE_SECURE=1`，为会话 Cookie 添加 `Secure` 属性。
- 如需保留数据库与转码上传缓存，请确保 `DATA_DIR` 与 `TRANSCODE_DIR` 可写且已持久化。

## 文档站点

基于 Valaxy 的文档位于 `docs/`，作为独立工作区包存在。在仓库根目录执行：

```bash
bun run dev:docs     # 启动文档开发服务器
bun run build:docs   # 构建静态文档到 docs/dist
```

文档使用 Valaxy 的 `press` 主题，可独立于应用部署。
