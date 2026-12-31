# 快速开始

## 环境要求

- [Bun](https://bun.sh/) `>= 1.4.5`（推荐用于开发与构建）。
- 可选运行时：Node.js `>= 22.5`（需要内置 `node:sqlite`）。
- 首次运行单文件版本时，系统需要提供 `tar`。

运行产物**不需要**系统预装 ffmpeg：`bun install` 会通过 `ffmpeg-static` 下载当前平台的静态 ffmpeg，构建时自动打包到 `dist/bin/ffmpeg`（单文件模式则内嵌在 `dist/multiwebmedia.js` 中）。

## 安装并启动开发环境

```bash
git clone https://github.com/haoqi75/multiwebmedia.git
cd multiwebmedia
bun install
bun run dev
```

`bun run dev` 会同时启动 Vite（`http://localhost:5173`，将 `/api` 代理到 3000 端口）与后端服务（`http://localhost:3000`）。

也可以分开启动：

```bash
bun run dev:client
bun run dev:server
```

## 首次使用

1. 在浏览器中打开应用（例如 `http://localhost:5173`）。
2. 首次使用时访问任意页面都会先出现**初始化管理员**页面。设置用户名与密码（至少 4 位）；凭据使用随机盐 + `scrypt` 哈希后直接保存到 SQLite 的 `admin_account` 表，无需配置环境变量。
3. 初始化完成后会自动登录；之后可以在后台管理页面修改用户名和密码。
4. 默认允许访客使用；管理员可以在后台设置中关闭**允许访客使用**，关闭后所有页面与媒体接口都需要登录。

## 构建并运行生产版本

```bash
bun run typecheck
bun run test
bun run build
bun run start
```

默认生产服务地址为 `http://localhost:3000`。独立目录与单文件部署方式详见 [构建与部署](/zh/guide/build)。

## 下一步

- [播放器](/zh/guide/player)：媒体播放、格式兼容、播放列表与控制项。
- [后台管理](/zh/guide/admin)：媒体库、播放记录、站点设置与账号管理。
- [环境变量](/zh/guide/environment)：端口、数据目录、会话有效期等配置。
