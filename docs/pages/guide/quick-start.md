# Quick Start

## Requirements

- [Bun](https://bun.sh/) `>= 1.4.5` (recommended for development and builds).
- Optional runtime: Node.js `>= 22.5` (for `node:sqlite` when running built artifacts).
- System `tar` when using the one-file build for the first time.

You do **not** need to install ffmpeg on the host: `ffmpeg-static` downloads a platform binary during `bun install`, and the build bundles it into `dist/bin/ffmpeg` (or inside `dist/multiwebmedia.js`).

## Install and run for development

```bash
git clone https://github.com/haoqi75/multiwebmedia.git
cd multiwebmedia
bun install
bun run dev
```

`bun run dev` starts Vite on `http://localhost:5173` (proxying `/api` to port `3000`) and the backend on `http://localhost:3000` at the same time.

You can also run them separately:

```bash
bun run dev:client
bun run dev:server
```

## First run

1. Open the app in a browser (for example `http://localhost:5173`).
2. On first use, any page shows the **Initialize admin** screen. Enter a username and password (at least 4 characters). Credentials are salted + hashed with `scrypt` and stored in SQLite (`admin_account`); no environment variables are needed.
3. After initialization you are signed in automatically. You can later change the username/password in the admin panel.
4. By default guest access is enabled. An administrator can disable **Allow guest access** in the admin settings so that every page and media API requires login.

## Build and run production

```bash
bun run typecheck
bun run test
bun run build
bun run start
```

The default production server listens on `http://localhost:3000`. See [Build & Deploy](/guide/build) for standalone and single-file deployment details.

## Next steps

- [Player guide](/guide/player) — playback, formats, playlist and controls.
- [Admin panel guide](/guide/admin) — media library, history, settings and account management.
- [Environment variables](/guide/environment) — ports, data directory, session TTL and more.
