# Build & Deploy

## Standard standalone build

```bash
bun run clean
bun run build
bun run start
```

`bun run build` runs Vite to build the client into `dist/static/`, bundles the backend into `dist/server.js` (CommonJS, Node built-ins only) and copies the static ffmpeg binary into `dist/bin/`:

```text
dist/
├── static/          # Frontend assets (Vite output + public assets)
├── bin/ffmpeg       # Bundled static ffmpeg (ffmpeg.exe on Windows)
├── server.js        # Standalone backend entry (CJS)
├── server.js.map
└── package.json     # { "type": "commonjs" }
```

The whole `dist/` directory is relocatable and needs no `node_modules`:

```bash
bun dist/server.js
node dist/server.js    # Node >= 22.5 (node:sqlite)
```

Static assets are resolved relative to `server.js` (`static/`), or override with `CLIENT_DIR`. The default data directory is `./data` beside `server.js` (for example `dist/data/storage.db`), independently of the working directory; override with `DATA_DIR`.

## One-file build

```bash
bun run build:onefile
bun dist/multiwebmedia.js
node dist/multiwebmedia.js
```

The one-file build:

1. Builds the client and server into `dist/`.
2. Packs `static/`, `server.js`, `package.json` and `bin/ffmpeg` into a gzip-compressed tar archive embedded as base64 in `dist/multiwebmedia.js`.
3. Injects `.env` loading logic via `scripts/inject-env.cjs` (searches the one-file directory, executable directory, argv directory and current working directory for `.env`; set `MWM_ENV_DEBUG=1` to debug).
4. Minifies the result into a single line with terser (`scripts/minify-js.js`).

At runtime the bootstrap extracts the archive into a temporary directory keyed by content hash and starts the server with the current runtime (Bun or Node). The first run requires system `tar`. The default data directory is `./data` beside the single-file executable (for example `dist/data/storage.db`), unless `DATA_DIR` is set.

## Environment configuration

See [Environment Variables](/guide/environment) for the full list. The most common variables are `PORT`, `HOST` and `DATA_DIR`.

## Docker / reverse proxy notes

- The production server binds `0.0.0.0:3000` by default; expose `PORT`/`HOST` as needed.
- If served over HTTPS, set `COOKIE_SECURE=1` so the session cookie gets the `Secure` attribute.
- Make sure `DATA_DIR` and `TRANSCODE_DIR` are writable and persisted if you want media data and transcoding upload cache to survive container restarts.

## Documentation site

The Valaxy-based documentation lives in `docs/` as a workspace package. From the repository root:

```bash
bun run dev:docs     # dev docs server
bun run build:docs   # static docs build into docs/dist
```

(The docs site uses Valaxy's `press` theme and can be deployed independently from the app.)
