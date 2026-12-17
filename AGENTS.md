# AGENTS.md

## Project

`multiwebmedia` — web media player (README: 网络多功能播放器) supporting video and audio from network URLs and local files.

- `client/` — Vue 3 + Vite + TypeScript + SCSS frontend: `App.vue` routes `/admin` → `views/AdminView.vue`, `/login` → `views/LoginView.vue`, else `views/PlayerView.vue` (pathname switch, no vue-router); `components/MediaPlayer.vue`, `components/ThemeToggle.vue`, `theme.ts`, `api.ts`, `types.ts`. iOS glass style over Material-style tokens, icons via FontAwesome free classes (`fa-solid fa-*`, CSS imported in `main.ts`)
- `server/` — TypeScript backend run by Bun: `index.ts` HTTP routes + static hosting + `/api/stream` proxy, `db.ts` SQLite (Bun built-in `bun:sqlite`, `data/multiwebmedia.db`, `DATA_DIR` override; tables `media`, `play_history`, `sessions`, `settings`), `auth.ts` admin credentials + opaque session tokens, `console.ts` startup banner
- `gulpfile.js` — builds backend via `bun build --target bun --outdir dist --entry-naming server.js` (Bun 1.4 on this platform misplaces `--outfile` with `--target bun`, writing next to the source dir)
- Build output (gitignored, Next.js-style): `dist/static/` (client) and `dist/server.js` (+ `.map`); `bun run build` cleans `dist/` first

## Commands

- Install: `bun install` (lockfile `bun.lock`; do not use npm/yarn/pnpm)
- Typecheck both projects: `bun run typecheck` (`bun check` + `bun check -p server/tsconfig.json`)
- Build: `bun run build` (`bun run clean`, `vite build` to `dist/static`, then `gulp build` to `dist/server.js`)
- Dev both: `bun run dev` (gulp spawns Vite on 5173 and `bun --watch server/index.ts` on 3000; Vite proxies `/api` to 3000)
- Dev separately: `bun run dev:client`, `bun run dev:server`
- Prod: `bun run start` (`bun dist/server.js`, serves `dist/static` + `/admin`; env `PORT` default 3000, `HOST` default 0.0.0.0, `DATA_DIR` default `./data`, optional `CLIENT_DIR`)

## Gotchas

- TypeScript 7's `tsc` bin fails on android-arm64 (`@typescript/typescript-android-arm64` missing). Use `bun check` for typechecking; do not add `tsc` to scripts. Backend is transpiled with `bun build`, not `tsc`/`gulp-typescript`.
- Gulp exports map to task names (`export const build` → `gulp build`); CJS `exports['build:server']` does not work with `"type": "module"`.
- `tsconfig.json` root: `verbatimModuleSyntax` (use `import type`), `allowImportingTsExtensions`, `noUncheckedIndexedAccess`; only covers `client/src` + `vite.config.ts`. Server has separate `server/tsconfig.json` (bundler resolution, `noEmit`, `types: ["bun"]`, `.ts` relative imports); typecheck it with `bun check -p server/tsconfig.json`.
- Remote media is played through `/api/stream` (server-side fetch + Range forwarding); local files use `URL.createObjectURL` blob URLs and must be revoked when removed/cleared (handled in `views/PlayerView.vue`).
- Backend runtime must be Bun (not Node): it uses `bun:sqlite`, so Gulp builds with `--target bun` and `start`/`dev:server` invoke `bun`.
- API routes: `/api/media` CRUD, `/api/history` list/record/clear, `/api/stats`, `/api/stream?url=`, `/api/auth/{login,logout,me}`, `/api/settings` (+ public `/api/settings/public`). Public: `GET /api/media`, `POST /api/history`, `/api/settings/public`, `/api/stream`, health, auth. Everything else (media writes, history read/clear, stats, settings read/write) requires a session; admin UI redirects to `/login` on 401 (`ApiError.status`).
- Login hero toggle: site setting `loginGirlEnabled` (SQLite `settings` key `login_girl_enabled`, default enabled) is switched in AdminView and read by LoginView via `GET /api/settings/public`; when off, `.login-page.no-hero` hides `/girl.jpg` and centers the login card.
- Auth: opaque random token stored in SQLite `sessions` table, sent via HttpOnly cookie `mwm_session` or `Authorization: Bearer`. Credentials from `ADMIN_USERNAME`/`ADMIN_PASSWORD` (default `admin`/`admin123`), TTL `SESSION_TTL_HOURS` (default 168). The player records history when playback starts via `MediaPlayer` `started` event; library items carry `libraryId`.
- Theming: `client/src/styles/main.scss` defines CSS custom properties for dark (`:root`) and light (`:root[data-theme='light']`); `_variables.scss` only maps SCSS variables to `var(--mwm-*)`. `theme.ts` initializes/toggles theme (`localStorage` key `mwm-theme`); use token variables, not hardcoded dark colors, in component styles.
- Vite config sets `root: 'client'`, `publicDir: '../public'` (static logo/favicon assets live in repo-root `public/`, copied to `dist/static` on build), and `build.outDir: '../dist/static'`; SCSS variables live in `client/src/styles/_variables.scss` (imported per-style-block with `@use`, not injected globally).
- Brand assets: `/logo.jpg` for player empty state, `/icon.png` for brand mark/loading card/apple-touch-icon, `/girl.jpg` as the desktop login split-screen hero illustration (compact banner on mobile), `/Init.png` for the first-load animated splash (`components/SplashScreen.vue`, mounted in `App.vue` with `showSplash`, locks body scroll, emits `done` after progress/fade), `/favicon.ico`/`/favicon.png` in `client/index.html`; shared brand mark component is `client/src/components/BrandMark.vue`.
