<p align="center">
  <img src="public/icon.png" width="120" alt="MultiWebMedia icon" />
</p>

<h1 align="center">MultiWebMedia</h1>

<p align="center">Web media player · Video &amp; audio playback, network stream proxy, SQL media library and admin panel</p>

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
  English · <a href="README-zh_CN.md">简体中文</a>
</p>

## Features

- Play network URLs and local video/audio files with progress seeking, volume control, playback speed, fullscreen and a playlist.
- Format compatibility: formats that browsers cannot decode natively (MKV / AVI / MOV / FLV / HEVC, etc.) automatically fall back to server-side ffmpeg transcoding into browser-compatible H.264/AAC MP4. Local files are uploaded to a temporary server directory for transcoding. A static ffmpeg binary is bundled during build, so built artifacts do not require ffmpeg to be installed on the host.
- Frontend: Vue 3 + Vite + TypeScript + PostCSS/SCSS, iOS glass style with Material theme tokens, light/dark theme switching, and FontAwesome icons.
- Internationalization: built-in Chinese and English, switchable in the top-right corner; the preference is stored in browser `localStorage` (key `mwm-lang`).
- Startup loading animation: a themed loading screen based on `Init.png`.
- Backend: TypeScript, built with Gulp into a standalone CommonJS bundle, providing static asset hosting, media stream proxy and session-based login authentication.
- SQL storage: Node built-in SQLite (`node:sqlite`, also compatible with Bun) stores the media library, playback history, sessions and site settings.
- Standalone runtime: both the default `dist/` output and the one-file `dist/multiwebmedia.js` require no `node_modules` and can be run directly with Bun or Node (Node ≥ 22.5).
- Setup and access control: on first use, any page shows the admin initialization screen first. The admin panel can disable "Allow guest access"; when disabled, unauthenticated visitors are redirected to the login page, and media library, playback history, stream proxy, transcoding and related APIs reject unauthenticated requests.
- Admin panel: `/admin` manages the media library, playback stats and history, the admin account, the login page `girl.jpg` illustration toggle, and the guest access toggle.

## Screenshots

| ![home](images/home.png) | ![admin](images/admin.png) |
| :---: | :---: |
| *Home* | *Admin panel* |
| ![login](images/login.png) | ![about](images/about.png) |
| *Login page* | *About page* |

## Development

```bash
bun install
bun run dev        # Start Vite (5173) and the backend (3000) together
```

Installing dependencies downloads a static ffmpeg for the current platform via `ffmpeg-static`; the build copies it into `dist/bin/` (and packs it into `dist/multiwebmedia.js` for one-file builds). If the current platform is unsupported by `ffmpeg-static` or a custom binary is needed, set `FFMPEG_PATH=/path/to/static/ffmpeg` during build.

You can also start them separately:

```bash
bun run dev:client
bun run dev:server
```

## Build & Run

```bash
bun run typecheck
bun run test       # Run API, stream proxy, transcoding and duration probe tests under tests/
bun run screenshots # Build and generate desktop screenshots to images/{home,admin,login,about}.png
bun run build      # Clean dist, build frontend to dist/static and backend to dist/server.js
bun run start      # Start production server, default http://localhost:3000
```

> The screenshot script depends on Playwright Chromium. If it is not installed, run `bunx playwright install chromium`. Rendering Chinese pages also requires CJK fonts installed on the system (e.g. Noto CJK).

Build output layout (standalone folder):

```text
dist/
├── static/          # Frontend build output (Vite build + public static assets)
├── bin/ffmpeg       # Bundled static ffmpeg (bin/ffmpeg.exe on Windows)
├── server.js        # Standalone backend entry (CJS bundle, only Node built-ins)
├── server.js.map
└── package.json     # { "type": "commonjs" } so Node runs it as CJS
```

Standalone runtime (no dependencies needed; the whole `dist/` can be copied anywhere):

```bash
bun dist/server.js
node dist/server.js    # Requires Node >= 22.5 (built-in node:sqlite)
```

Static assets are located relative to `server.js` (`static/`), and `CLIENT_DIR` can override the path. The default data directory is `./data` beside `server.js` (for example `dist/data/storage.db`), independent of the working directory; `DATA_DIR` can override it.

### One-file build (onefile)

```bash
bun run build:onefile   # Same as gulp build:onefile; outputs dist/multiwebmedia.js
bun dist/multiwebmedia.js
node dist/multiwebmedia.js
```

- The one-file build compresses `dist/static/`, `dist/server.js`, `dist/package.json` and `dist/bin/ffmpeg` into a tar.gz embedded in `dist/multiwebmedia.js`. On startup it self-extracts to a temp directory (cached by content hash) and launches the server with the current runtime (Bun or Node).
- `scripts/inject-env.cjs` first injects `.env` loading logic (at startup it searches the one-file directory, executable directory, argv directory and current working directory for `.env`; set `MWM_ENV_DEBUG=1` for debugging), then `scripts/minify-js.js` runs terser as the final minification step so the output has no comments and is a single line.
- The one-file build runs with Bun or Node (Node ≥ 22.5) and requires system `tar` for first-time extraction. Its default data directory is `./data` beside the one-file executable (for example `dist/multiwebmedia.js` uses `dist/data/storage.db`), independent of the working directory; `DATA_DIR` can override it.

Environment variables:
- `PORT` (default `3000`), `HOST` (default `0.0.0.0`)
- `DATA_DIR` (SQLite data directory; default `data/` beside the executable, database file `storage.db`)
- `SESSION_TTL_HOURS` (session lifetime in hours, default `168`)
- `COOKIE_SECURE=1` (adds `Secure` to the session cookie under HTTPS)
- `FFMPEG_PATH` (optional custom ffmpeg path; defaults to the bundled `bin/ffmpeg` in built artifacts, `node_modules/ffmpeg-static` in development, then `ffmpeg` from system `PATH`)
- `TRANSCODE_DIR` (optional temp cache directory for local uploads used by transcoding; default `multiwebmedia-transcode` under the system temp directory, files older than 24 hours are cleaned automatically)

## SQL Storage & Admin Panel

- Uses Node built-in SQLite (`node:sqlite`, supported by both Bun and Node). The database file is `storage.db`, stored by default under `data/` beside the executable (e.g. `dist/data/storage.db`; when running `server/index.ts` directly in development it is `server/data/storage.db`). Set `DATA_DIR` to override the directory.
- Login page: `/login`. On first use of the app, visiting any page shows the "Initialize admin" screen first. The configured admin username and password (salted scrypt hash) are stored directly in the SQLite `admin_account` table, with no environment variables required. Afterward, login issues a random session token persisted in the `sessions` table via an HttpOnly cookie; APIs also accept `Authorization: Bearer <token>`.
- Admin panel: `http://localhost:3000/admin` (requires login). Manage the media library (create / edit / delete), view playback stats and history, change the admin username and password in the "Admin account" panel, and control the login page `girl.jpg` illustration and guest access in settings (persisted in the SQLite `settings` table; once guest access is disabled, only signed-in users can access the player and public media APIs).
- About page: `/about` renders `README.md` / `README-zh_CN.md` according to the current language (injected into the frontend bundle at build time, with no runtime dependency on README files). Reachable from the player and admin top bars.
- The player sidebar "Media library" reads saved media from SQL, and playback records history entries.
- A light/dark theme toggle is available in the top-right corner, with the preference saved in `localStorage` (`mwm-theme`). On mobile, top bar actions collapse into a fixed bottom navigation bar (Player / Admin / About / Theme; Admin also includes Refresh and Sign out).

## Backend API

- `GET /api/health`: health check
- `GET /api/stream?url=<http(s) URL>`: proxies media streams and forwards `Range` for seeking
- `GET /api/transcode?url=<http(s) URL>&start=<seconds>` / `GET /api/transcode?id=<upload ID>&start=<seconds>`: real-time ffmpeg transcoding into browser-compatible fragmented H.264/AAC MP4
- `POST /api/transcode/upload`: uploads a local file to the temporary transcode cache (raw file bytes in the request body; returns `{ id, size }`)
- `GET /api/auth/status`: public query for whether the admin account has been initialized
- `POST /api/auth/setup`: one-time admin account initialization stored in SQLite (returns 409 once initialized)
- `PUT /api/auth/credentials`: update admin username/password (requires login)
- `POST /api/auth/login` / `POST /api/auth/logout` / `GET /api/auth/me`: login, logout and current session
- `GET /api/media`: media library list (default public; requires login when guest access is disabled)
- `GET /api/media/info?url=<http(s) URL>` / `GET /api/media/info?id=<upload ID>`: use ffmpeg to probe total media duration (so streaming/transcoded playback shows the correct total duration)
- `POST /api/media` / `PUT /api/media/:id` / `DELETE /api/media/:id`: media management (requires login)
- `GET /api/history?limit=50` / `DELETE /api/history`: query and clear playback history (requires login)
- `POST /api/history`: report playback history from the player (default public; requires login when guest access is disabled)
- `GET /api/stats`: media and playback statistics (requires login)
- `GET /api/settings/public`: public site settings (login illustration and guest access flags)
- `GET /api/settings` / `PUT /api/settings`: read / update site settings (requires login; partial updates supported)
