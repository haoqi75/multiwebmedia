# Scripts & Testing

All root scripts are defined in `package.json` and can be run with `bun run <script>`.

## Root scripts

| Script | Description |
| --- | --- |
| `dev` | Run Vite dev server (5173) and `bun --watch server/index.ts` (3000) via gulp. |
| `dev:client` | Vite dev server only. |
| `dev:server` | Backend with watch mode only. |
| `typecheck` | `bun check` for the client/root and `bun check -p server/tsconfig.json` for the server. |
| `test` | Run all Bun tests under `tests/`. |
| `screenshots` | Build, start a temp server, capture desktop screenshots to `images/` and `public/images/`. |
| `clean` | `gulp clean` — remove `dist/`. |
| `build` | Clean + client build + server build. |
| `build:client` / `build:server` | Individual client/server builds. |
| `build:onefile` | Build the self-contained `dist/multiwebmedia.js`. |
| `start` | `bun dist/server.js` production server. |
| `dev:docs` / `build:docs` | Run/build this Valaxy documentation site in `docs/`. |

## Tests

```bash
bun run test
```

Tests are written for Bun's built-in test runner and live under `tests/`:

- `tests/helpers.ts` — starts the API server on a free port with a temporary `DATA_DIR` (reusing a data directory when requested), serves test files, generates tiny media samples with `ffmpeg-static`, and cleans up.
- `tests/types.test.ts` — media kind detection, URL normalization, stream proxy URL generation, title parsing.
- `tests/server-api.test.ts` — health, login, bearer/cookie auth, logout, media CRUD, history, stats, settings and 404 handling.
- `tests/stream-proxy.test.ts` — full proxying, Range/206 forwarding, HEAD requests, invalid URLs and methods.
- `tests/transcode-duration.test.ts` — local uploads, AVI/HEVC/FLAC transcoding, `start` seeking, remote transcode, duration probing and missing-ffmpeg 503 responses.
- `tests/auth-setup.test.ts` — first-run setup, ignored env vars, duplicate setup rejection, persistence across restarts and credential updates.
- `tests/guest-access.test.ts` — guest toggle defaults, 401 protection of media/history/stream/transcode/media-info APIs, authenticated access and validation.

`bun run typecheck` checks both TypeScript projects (`tsconfig.json` and `server/tsconfig.json`). CI runs `bun install --frozen-lockfile`, `bun run typecheck` and `bun run test`.

## Screenshot generator

```bash
bun run screenshots
# Skip rebuilding if dist/ already exists:
SKIP_BUILD=1 bun run screenshots
```

`scripts/screenshots.mjs`:

1. Builds the app unless `SKIP_BUILD=1`.
2. Starts `dist/server.js` with a temporary `DATA_DIR` and a free port.
3. Initializes an admin account via `POST /api/auth/setup`.
4. Launches Playwright Chromium at a 1440×900 desktop viewport (with `--no-sandbox` etc. in Linux containers).
5. Captures `home`, `admin`, `login` and `about` pages to `images/<name>.png` and copies them to `public/images/`.

Prerequisites: `playwright` devDependency, Chromium browser (`bunx playwright install chromium` if missing), and CJK fonts for Chinese text (for example `fonts-noto-cjk` on Debian/Ubuntu).

## Docs site

The Valaxy docs site has its own dependencies in `docs/` and is registered as a root workspace:

```bash
bun run dev:docs     # development server (port 4859 by default)
bun run build:docs   # static build to docs/dist
```
