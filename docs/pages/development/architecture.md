# Architecture

## Repository layout

```text
multiwebmedia/
├── client/                 # Vue 3 + Vite + TypeScript frontend
│   └── src/
│       ├── views/          # PlayerView, AdminView, LoginView, AboutView
│       ├── components/     # MediaPlayer, MobileNav, ThemeToggle, SplashScreen, LanguageToggle
│       ├── lang/           # zh-CN.ts, en-US.ts, i18n composable
│       ├── api.ts          # typed fetch client for backend APIs
│       ├── theme.ts        # light/dark theme persistence
│       └── types.ts        # media types and URL helpers
├── server/                 # TypeScript backend (Node built-ins only at runtime)
│   ├── index.ts            # HTTP routes, static hosting, API handlers
│   ├── db.ts               # node:sqlite schema and queries
│   ├── auth.ts             # scrypt credentials, sessions, cookies
│   ├── transcode.ts        # ffmpeg probing and streaming transcoder
│   └── console.ts          # startup banner
├── tests/                  # Bun test suites and helpers
├── scripts/                # build helpers, screenshot generator
├── images/                 # README screenshots and source images
├── public/                 # static assets served by Vite
├── docs/                   # Valaxy documentation site (this site)
├── gulpfile.js             # backend build, ffmpeg bundling, one-file build
└── vite.config.ts          # client build config (injects version + README)
```

## Frontend

- **Vue 3 `<script setup>` + TypeScript** with a pathname switch in `App.vue` instead of `vue-router`:
  - `/admin` → `AdminView.vue`
  - `/login` → `LoginView.vue`
  - `/about` → `AboutView.vue`
  - everything else → `PlayerView.vue`
- **Access gate**: `App.vue` calls `GET /api/auth/status` on startup:
  - if `initialized === false`, non-login paths show the initialization/login view first;
  - if `guestAccessEnabled === false` and not authenticated, non-login paths show the login view with a `next` target.
- **Player (`MediaPlayer.vue`)**:
  - `pendingPlay` defers `play()` until media is ready (`loadeddata` / `canplay` / `progress`, `readyState >= 2`).
  - For video, playback also waits for decodable video dimensions/frame bytes and audio when detected; it polls briefly while loading.
  - Native error or `videoWidth/videoHeight === 0` triggers the transcode fallback.
  - Fragmented MP4 streams report `Infinity`/`NaN` duration; `/api/media/info` probes the true duration and the progress bar keeps the last valid value.
  - Seeking transcoded streams reloads with `&start=<seconds>`.
- **i18n**: `client/src/lang/index.ts` exposes reactive `locale`, `t(key, vars)` and `setLocale`. Message tables live in `zh-CN.ts` and `en-US.ts`. Language is stored in `localStorage` (`mwm-lang`), auto-detected from `navigator.language`, and reflected in `<html lang>`.
- **About page**: renders `README.md` / `README-zh_CN.md` with `markdown-it`; the README strings are injected at build time through Vite `define` (`__APP_README__`, `__APP_README_ZH__`). Local README image paths are rewritten to served URLs. No runtime dependency on the README files.
- **Styling**: SCSS variables map to CSS custom properties in `styles/main.scss`; light/dark themes use `:root` / `:root[data-theme='light']`.

## Backend

The backend is bundled into a single CommonJS file by `bun build` (see `gulpfile.js`). It only imports Node built-ins (`node:http`, `node:fs`, `node:sqlite`, `node:crypto`, `node:child_process`, etc.) and runs under both Bun and Node ≥ 22.5.

### SQLite schema (`server/db.ts`)

| Table | Purpose |
| --- | --- |
| `media` | Saved media library entries (`title`, `url`, `kind`). |
| `play_history` | Playback records (title, URL, kind, source, timestamp). |
| `sessions` | Opaque admin session tokens and expiry. |
| `settings` | Key/value site settings (`login_girl_enabled`, `guest_access_enabled`). |
| `admin_account` | Single row (`id = 1`) with admin username and salted scrypt password hash. |

### Authentication (`server/auth.ts`)

- Credentials are stored only in SQLite; no `ADMIN_USERNAME`/`ADMIN_PASSWORD` env vars are used.
- `POST /api/auth/setup` is public only while uninitialized; it hashes the password with `scrypt`, stores the account and starts a session.
- Login verifies credentials in constant time, creates a random 32-byte token in `sessions`, and sets the `HttpOnly`, `SameSite=Lax` cookie `mwm_session` (optionally `Secure`).
- Requests may also use `Authorization: Bearer <token>`.

### Transcoding (`server/transcode.ts`)

- `isFfmpegAvailable()` probes the configured ffmpeg once and caches the result.
- `probeMediaDuration()` runs ffmpeg input inspection and parses `Duration: HH:MM:SS.xx` (cached).
- `streamTranscodedMedia()` spawns ffmpeg with:
  - input seeking (`-ss`) for `start`,
  - first video/audio stream mapping (`-map 0:v:0? -map 0:a:0?`),
  - H.264 (`libx264`, veryfast, CRF 23, keyframe interval 48), `yuv420p`, even-dimension scaling,
  - AAC 128k stereo,
  - fragmented MP4 output (`frag_keyframe+empty_moov+default_base_moof`) to stdout.
- Local uploads are saved under `TRANSCODE_DIR` with UUID IDs and pruned after 24 hours.

### Stream proxy

`GET /api/stream?url=...` fetches upstream media, forwards `Range`/`User-Agent` and response headers (`content-type`, `content-length`, `content-range`, `accept-ranges`, `etag`, `last-modified`, `cache-control`), and streams the body. Only `http(s)` URLs are allowed.

## Build pipeline

- `bun run build`: `gulp clean` → `vite build` (client to `dist/static`) → `gulp build` (server bundle to `dist/server.js`, copies ffmpeg to `dist/bin/`, writes `dist/package.json`).
- `bun run build:onefile`: cleans, builds client/server, packs `static/`, `server.js`, `package.json`, `bin/ffmpeg` into `dist/multiwebmedia.js` with an embedded self-extracting bootstrap, injects `.env` loader, and terser-minifies.
- `docs/` is a Valaxy workspace (`bun run dev:docs`, `bun run build:docs`) published separately.
